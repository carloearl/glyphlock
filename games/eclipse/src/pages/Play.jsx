import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Maximize, Pause, X } from 'lucide-react';
import {creditFieldJob} from '@/game/story/chapters.mjs';
// Loaded on first use so the shooter starts without the mini-games' code.
const PartyExpedition = lazy(() => import('@/components/game/PartyExpedition'));
import Hub from '@/components/game/Hub';
import GameCanvas from '@/components/game/GameCanvas';
import Hud from '@/components/game/Hud';
import TouchControls from '@/components/game/TouchControls';
import { TitanHangar, TitanPanel } from '@/components/game/TitanHangar';
import { HudEditor, HudStyle } from '@/components/game/HudEditor';
import { clearRoute } from '@/game/story/signals.mjs';
import { getData, setData } from '@/lib/eclipseAccount';
import ReadyOverlay from '@/components/game/ReadyOverlay';
import PauseOverlay from '@/components/game/PauseOverlay';
import GameOverOverlay from '@/components/game/GameOverOverlay';
import UpgradeOverlay from '@/components/game/UpgradeOverlay';
import LevelCompleteOverlay from '@/components/game/LevelCompleteOverlay';
import CutscenePlayer from '@/components/game/CutscenePlayer';
import { cutsceneAfter, cutscenesBefore } from '@/game/cutscenes';
import { worldFor } from '@/game/campaign';
import LootToast from '@/components/game/LootToast';
import LastLightOverlay from '@/components/game/LastLightOverlay';
import PlayerGate from '@/components/game/PlayerGate';
import PlayerMenu, { LookSlider, playerSettings } from '@/components/game/PlayerMenu';
import { savedLoadout } from '@/components/game/ArsenalPicker';
import { PRIMARIES, WRAPS, wrapUnlocked } from '@/game/weapons';
import { clearNotice, flushSave, hubCall, logRun, usePlayer } from '@/lib/eclipseAccount';
import { applyWeeklyResult, weeklyConfig } from '@/game/weekly';
import { applyStrikeResult, strikeConfig } from '@/game/strikes';
const RaceView = lazy(() => import('@/components/game/RaceView'));
const SpaceView = lazy(() => import('@/components/game/SpaceView'));
const DashView = lazy(() => import('@/components/game/DashView'));
import { canFullscreen, enterFullscreen as goFullscreen, exitFullscreen, isFullscreen, isTouchDevice } from '@/lib/fullscreen';
import { loadProfile, recordRun, saveProfile } from '@/lib/playerProfile';
import { awardMatch, campaignOf, equipItem, loadProgress, loadoutFor, opProgress, recordLevelClear, saveProgress, spendPoint } from '@/game/progression';
import {
  loadOperators,
  resetOperatorOverride,
  saveOperatorOverride,
} from '@/game/operatorClasses';

/*
 * The play page. Nobody plays signed out: the player picks their name and PIN first, and
 * everything after that (levels, gear, settings, the run log) is saved to that player.
 * Phones go full screen on the first tap anywhere here, and lock to landscape where allowed.
 */
function ViewLoading() {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 text-sm text-slate-300" role="status">Loading…</div>;
}

export default function Play() {
  const navigate = useNavigate();
  const { status, player } = usePlayer();
  const mobile = useMemo(() => isTouchDevice(), []);
  const autoFullscreen = useRef(false);

  useEffect(
    () => () => {
      flushSave();
      exitFullscreen();
    },
    []
  );

  const leave = () => navigate('/', { replace: Boolean(window.history.state?.eclipseGuard) });

  return (
    <div
      className="relative h-[100dvh] w-full select-none overflow-hidden bg-[#04060b]"
      onPointerDownCapture={() => {
        if (!mobile || autoFullscreen.current) return;
        autoFullscreen.current = true;
        goFullscreen();
      }}
    >
      {status === 'signedIn' && player ? (
        <PlayScreen key={player.id} mobile={mobile} onLeave={leave} />
      ) : (
        <PlayerGate onBack={leave} />
      )}
    </div>
  );
}

function PlayScreen({ mobile, onLeave }) {
  const navigate = useNavigate();
  const { notice } = usePlayer();

  const [operators, setOperators] = useState(() => loadOperators());
  const [selectedId, setSelectedId] = useState(() => loadProfile().operatorId || 'vanguard');
  const [engine, setEngine] = useState(null);
  const [phase, setPhase] = useState(() => {
    const station = new URLSearchParams(window.location.search).get('station');
    if (station === 'hangar' || station === 'skirmish') return 'ready';
    if (station === 'party') return 'party';
    if (station === 'space') return 'space';
    if (station === 'race') return 'race';
    if (station === 'dash') return 'dash';
    return 'hub';
  });
  const pendingField=useRef(0);
  const fromArchive=useRef(false);
  // The online room this match belongs to (see game/online/session.js), if any.
  const onlineRef = useRef(null);
  const endOnline = () => {
    const s = onlineRef.current;
    onlineRef.current = null;
    if (s) s.leave().catch(() => {});
    else engine?.setNet?.(null);
  };
  const [stats, setStats] = useState(null);
  const [result, setResult] = useState(null);
  const [offer, setOffer] = useState(null);
  const [progressData, setProgressData] = useState(() => loadProgress());
  const [reward, setReward] = useState(null);
  const [cutscene, setCutscene] = useState(null);
  const [editingHud, setEditingHud] = useState(false);
  const settings = getData('settings') || {};
  const updateSettings = (patch) => {
    const next = { ...playerSettings(), ...patch }; setData('settings', next); engine?.setSettings(next);
  };
  const saveTitan = config => updateSettings({titanLoadout:config,titanPresets:{...settings.titanPresets,[config.frame]:config}});
  const [mode, setMode] = useState('match');
  const [missionLevel, setMissionLevel] = useState(1);
  // The world a run starts at. Any world already reached can be a starting point.
  const [runLevel, setRunLevel] = useState(1);
  const campaign = useMemo(() => campaignOf(progressData), [progressData]);
  const [loadout, setLoadout] = useState(() => savedLoadout());

  // The operator as the engine sees it: base class plus saved level, powers and loadout.
  const selectedOperator = useMemo(() => {
    const base = operators.find((op) => op.id === selectedId) || operators[0];
    return { ...base, progress: opProgress(progressData, base.id), loadout: loadoutFor(progressData, base.id) };
  }, [operators, selectedId, progressData]);

  useEffect(() => {
    if (engine && selectedOperator && phase === 'ready') {
      engine.setOperator(selectedOperator);
    }
  }, [engine, selectedOperator, phase]);

  const handleSpend = useCallback((power) => setProgressData(spendPoint(selectedId, power)), [selectedId]);
  const handleEquip = useCallback((item) => setProgressData(equipItem(selectedId, item)), [selectedId]);

  const handleSelectOperator = useCallback((id) => {
    setSelectedId(id);
    saveProfile({ operatorId: id });
  }, []);

  const handleSaveOperator = useCallback((id, patch) => {
    setOperators(saveOperatorOverride(id, patch));
  }, []);

  const handleResetOperator = useCallback((id) => {
    setOperators(resetOperatorOverride(id));
  }, []);

  const handleState = useCallback((next) => setStats(next), []);

  // A beaten level unlocks its mission straight away, saved to this player.
  useEffect(() => {
    if (!engine) return undefined;
    return engine.on((type, data) => {
      if (type !== 'levelComplete' || !data || data.mode === 'training') return;
      setProgressData(recordLevelClear(data.level, { mission: data.mode === 'mission' }));
      flushSave();
      // The Warden of this world just fell: its story beat plays once, over the results.
      if ((data.mode === 'match' || data.mode === 'mission') && !onlineRef.current) {
        const after = cutsceneAfter(worldFor(data.level).id);
        if (after.length) setCutscene({ ids: after });
      }
    });
  }, [engine]);

  const enterFullscreen = useCallback(() => {
    if (mobile) goFullscreen();
  }, [mobile]);

  const [fullscreen, setFullscreen] = useState(() => isFullscreen());
  useEffect(() => {
    const onChange = () => setFullscreen(isFullscreen());
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  // Look sensitivity, invert Y, head bob and weapon sway come from the signed-in player.
  useEffect(() => {
    engine?.setSettings(playerSettings());
  }, [engine]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(clearNotice, 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Android back button pauses the run instead of leaving the page mid-fight.
  useEffect(() => {
    if (phase !== 'playing' || !engine) return undefined;
    if (!window.history.state?.eclipseGuard) {
      window.history.pushState({ ...(window.history.state || {}), eclipseGuard: true }, '');
    }
    const onPop = () => {
      engine.pause();
      setPhase('paused');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [phase, engine]);

  const handleGameOver = useCallback((summary) => {
    // An online match is over: close the room (the results still count as usual).
    if (onlineRef.current) {
      const s = onlineRef.current;
      onlineRef.current = null;
      s.leave().catch(() => {});
    }
    if(summary.fieldJob) {
      const progress=getData('progress')||{}, past=progress.partyExpedition;
      if(summary.completed){
        const next=fromArchive.current?clearRoute(progress,summary.fieldJob):
          past?{...progress,partyExpedition:creditFieldJob(past,summary.fieldJob)}:progress;
        if(next!==progress){setData('progress',next);void flushSave();}
      }
      setProgressData(loadProgress());
      setResult(null);setOffer(null);setReward(null);setPhase(fromArchive.current?'hub':'party');
      return;
    }
    if(summary.titanTrial) {
      setResult(null);
      setOffer(null);
      setReward(null);
      setPhase('ready');
      return;
    }
    if (!summary.training && summary.mode !== 'training') recordRun({ score: summary.score, wave: summary.wave });
    // Eclipse Run: keep this week's best and post it to the shared weekly board.
    if (summary.weekly) {
      const weekly = applyWeeklyResult(loadProgress(), { week: summary.weekly, score: summary.score, wave: summary.wave });
      if (weekly.newBest) saveProgress(weekly.data);
      summary = { ...summary, weeklyBest: weekly.best, weeklyNew: weekly.newBest };
      hubCall('weeklySubmit', { score: summary.score, wave: summary.wave, op: summary.operatorId }).catch(() => {});
    }
    // Strike: a clear pays forge parts, and the first clear of each strike drops gear.
    if (summary.strike) {
      const strike = applyStrikeResult(loadProgress(), summary.strike, { cleared: Boolean(summary.missionDone), score: summary.score });
      saveProgress(strike.data);
      summary = { ...summary, strikeReward: { cleared: Boolean(summary.missionDone), parts: strike.parts, item: strike.item, first: strike.first } };
    }
    // Every run, match or training, goes in this player's history.
    logRun({
      // Missions are logged as matches (the run log has no mission type yet); wave tells them apart.
      mode: summary.mode === 'training' ? 'training' : 'match',
      operator_id: summary.operatorId,
      operator_name: summary.operator?.name,
      wave: summary.wave,
      kills: summary.kills,
      score: summary.score,
      accuracy: summary.accuracy,
      duration_seconds: summary.elapsed,
      boss_kills: summary.bossKills,
      mini_kills: summary.miniKills,
      best_combo: summary.bestCombo,
      objectives: summary.objectivesDone || 0,
      completed: Boolean(summary.completed),
    });
    // Training only pays out when it's finished; a live match always pays out.
    const earned = summary.mode === 'training' && !summary.training ? null : awardMatch(summary.operatorId || 'vanguard', summary);
    setReward(earned);
    setProgressData(loadProgress());
    setResult(summary);
    setPhase('over');
    flushSave();
  }, []);

  const handlePause = useCallback(() => setPhase('paused'), []);

  // A fall with a Last Light left: offer the continue before the run is scored.
  const handleDowned = useCallback(() => setPhase('downed'), []);
  useEffect(() => {
    if (!engine) return undefined;
    engine.onDowned = handleDowned;
    return () => {
      engine.onDowned = null;
    };
  }, [engine, handleDowned]);
  const continueRun = useCallback(() => {
    if (engine?.continueRun()) {
      enterFullscreen();
      setPhase('playing');
    } else engine?.endRun();
  }, [engine, enterFullscreen]);
  const endRun = useCallback(() => engine?.endRun(), [engine]);

  const handleUpgradeOffer = useCallback((next) => {
    setOffer(next);
    setPhase('upgrade');
  }, []);

  const travelOn = () => {
    if (!offer) return;
    const continueTravel = () => {
      if (offer.choices?.length) setOffer({ ...offer, levelComplete: null });
      else pickUpgrade(null);
    };
    const destination = offer.levelComplete?.next?.level;
    if (destination && !onlineRef.current && !engine?.weekly && !engine?.strike) {
      const arrival = cutscenesBefore(worldFor(destination).id);
      if (arrival.length) {
        setCutscene({ ids: arrival, then: continueTravel });
        return;
      }
    }
    continueTravel();
  };

  const pickUpgrade = (id) => {
    setOffer(null);
    engine?.chooseUpgrade(id);
    setPhase('playing');
  };

  /** Only deploys with what this player has unlocked, whatever was saved. */
  const applyLoadout = () => {
    const levels = campaign.levelsCleared || 0;
    const rank = selectedOperator?.progress?.level || 1;
    const gun = PRIMARIES[loadout.primary];
    const wrap = WRAPS.find((w) => w.id === loadout.wrap);
    engine?.setLoadout({
      primary: gun && (gun.unlock || 0) <= levels ? gun.id : 'standard',
      wrap: wrap && wrapUnlocked(wrap, { rank, levels }) ? wrap.id : 'factory',
    });
  };

  const engage = (nextMode = 'match', level = 1, weekly = null, strike = null, online = null) => {
    if (!engine) return;
    // Story beats play once before the first deploy and the first visit to each world.
    if ((nextMode === 'match' || nextMode === 'mission') && !online && !strike && !weekly) {
      const before = cutscenesBefore(worldFor(level).id);
      if (before.length) {
        setCutscene({ ids: before, then: () => engageNow(nextMode, level, weekly, strike, online) });
        return;
      }
    }
    engageNow(nextMode, level, weekly, strike, online);
  };

  const engageNow = (nextMode, level, weekly, strike, online) => {
    if (!online) endOnline();
    engine?.setWeekly(weekly);
    engine?.setStrike(strike);
    setMode(nextMode);
    if (nextMode === 'mission') setMissionLevel(level);
    if (nextMode === 'match') setRunLevel(level);
    applyLoadout();
    engine?.setMode(nextMode, { level });
    engine?.setOperator(selectedOperator);
    engine?.begin();
    enterFullscreen();
    setPhase('playing');
  };

  // Wait for the turn-based stage to release its camera before the field assignment begins.
  useEffect(()=>{
    if(phase!=='field-entry'||!engine||!pendingField.current)return;
    const level=pendingField.current;pendingField.current=0;
    engage('field-job',level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[phase,engine]);

  const resume = () => {
    engine?.resume();
    enterFullscreen();
    setPhase('playing');
  };

  const redeploy = (nextMode = mode, level = missionLevel) => {
    endOnline();
    setResult(null);
    setReward(null);
    setOffer(null);
    if (!engine) return;
    engine?.setWeekly(null);
    engine?.setStrike(null);
    setMode(nextMode);
    if (nextMode === 'mission') setMissionLevel(level);
    if (nextMode === 'match') setRunLevel(level);
    applyLoadout();
    engine?.setMode(nextMode, { level });
    engine?.setOperator(selectedOperator);
    engine?.restart();
    enterFullscreen();
    setPhase('playing');
  };

  const setPartyStation = (active) => {
    const query = new URLSearchParams(window.location.search);
    if (active) query.set('station', 'party');
    else query.set('station','skirmish');
    navigate({ pathname: window.location.pathname, search: query.toString() }, { replace: true });
  };

  const openParty = () => {
    fromArchive.current=false;
    engine.pause();
    enterFullscreen();
    setPartyStation(true);
    setPhase('party');
  };

  const setStation = (station) => {
    const query = new URLSearchParams(window.location.search);
    query.set('station', station);
    navigate({ pathname: window.location.pathname, search: query.toString() }, { replace: true });
  };

  const openHub = () => {
    fromArchive.current=false;
    endOnline();
    engine?.pause();
    setResult(null);
    setReward(null);
    setStation('hub');
    setPhase('hub');
  };

  // Eclipse Run: this week's start world and twists, one life (see weekly.js).
  const startWeekly = (cfg) => {
    const week = cfg?.week === weeklyConfig().week ? cfg : weeklyConfig();
    if (phase === 'party' || phase === 'hub') setPartyStation(false);
    setResult(null);
    setReward(null);
    setOffer(null);
    engage('match', week.level, week);
  };

  // Strike: a mission with Rill and Tovan fighting beside you (see strikes.js, allies.js).
  const startStrike = (id) => {
    const strike = strikeConfig(id);
    if (!strike) return;
    if (phase === 'party' || phase === 'hub') setPartyStation(false);
    setResult(null);
    setReward(null);
    setOffer(null);
    engage('mission', strike.level, null, strike);
  };

  const openDash = () => {
    engine?.pause();
    setResult(null);
    setReward(null);
    setPhase('dash');
  };

  const openRace = () => {
    engine?.pause();
    setResult(null);
    setReward(null);
    setPhase('race');
  };

  const openSpace = () => {
    engine?.pause();
    setResult(null);
    setReward(null);
    setPhase('space');
  };

  const openLoadout = () => {
    if (phase === 'party' || phase === 'hub') setPartyStation(false);
    setResult(null);
    setReward(null);
    engine?.pause();
    setPhase('ready');
  };

  const openHangar = () => {
    setStation('hangar');
    setResult(null);
    setReward(null);
    engine?.pause();
    setPhase('ready');
  };

  const openPause = () => {
    engine?.pause();
    setPhase('paused');
  };

  // Online: everyone in the room deploys into the same co-op strike or 3v3.
  const startOnline = (session) => {
    if (!engine || !session) return;
    const plan = session.deployPlan();
    if (!plan) return;
    if (onlineRef.current && onlineRef.current !== session) onlineRef.current.leave().catch(() => {});
    onlineRef.current = session;
    if (phase === 'party' || phase === 'hub') setPartyStation(false);
    setResult(null);
    setReward(null);
    setOffer(null);
    session.attach(engine);
    engage(plan.mode, plan.level, null, plan.strike, session);
  };

  const quit = () => {
    endOnline();
    engine?.pause();
    onLeave();
  };

  return (
    <div className="absolute inset-0" data-sightline={mobile && (settings.hudLayout?.focusMobile ?? !Object.keys(settings.hudLayout?.items || {}).length) && !editingHud ? 'on' : 'off'} onTouchStartCapture={ev => { if (phase === 'playing' && ev.touches.length >= 3) openPause(); }}>
      <HudStyle layout={settings.hudLayout} piloted={stats?.titan?.piloted} />
      <GameCanvas
        onEngine={setEngine}
        onState={handleState}
        onGameOver={handleGameOver}
        onPause={handlePause}
        onUpgradeOffer={handleUpgradeOffer}
        mobile={mobile}
        operator={selectedOperator}
        mode={mode}
      />

      <div data-hud="visor" className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_50%_50%,transparent_56%,rgba(0,0,0,0.38))]" />

      {(phase === 'playing' || phase === 'upgrade' || editingHud) && stats && <Hud stats={stats} engine={engine} mobile={mobile} />}
      {(phase === 'playing' || editingHud) && engine && mobile && <TouchControls engine={engine} stats={stats} />}
      {(phase === 'playing' || phase === 'upgrade') && engine && <LootToast engine={engine} />}

      {phase === 'playing' && stats?.titan && <TitanPanel t={stats.titan} engine={engine} />}
      {phase === 'playing' && (
        <button
          type="button"
          onClick={openPause}
          data-hud="pause" aria-label="Pause"
          className="absolute left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-30 -translate-x-1/2 touch-none rounded-full border border-white/12 bg-black/40 p-2.5 text-white/55 backdrop-blur-md transition hover:text-white"
        >
          <Pause className="h-4 w-4" />
        </button>
      )}

      {mobile && !fullscreen && canFullscreen() && phase === 'playing' && (
        <button
          type="button"
          data-hud="fullscreen" onClick={enterFullscreen}
          className="absolute left-1/2 top-[max(3.75rem,calc(env(safe-area-inset-top)+3rem))] z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#ffb254]/50 bg-black/60 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#ffb254] backdrop-blur-md"
        >
          <Maximize className="h-3.5 w-3.5" /> Tap to go full screen
        </button>
      )}

      {notice && (
        <div className="absolute inset-x-0 top-[max(3.5rem,env(safe-area-inset-top))] z-[55] flex justify-center px-4">
          <div className="flex max-w-sm items-center gap-2 rounded-xl border border-emerald-300/30 bg-black/80 px-4 py-2.5 text-xs text-emerald-200 backdrop-blur-md">
            {notice}
            <button type="button" onClick={clearNotice} aria-label="Dismiss" className="text-white/50">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {cutscene && (
        <CutscenePlayer
          ids={cutscene.ids}
          onDone={() => {
            const then = cutscene.then;
            setCutscene(null);
            then?.();
          }}
        />
      )}

      {phase === 'party' && engine && <Suspense fallback={<ViewLoading />}><PartyExpedition engine={engine} operator={selectedOperator} onLeave={openLoadout} onFieldJob={level=>{fromArchive.current=false;pendingField.current=level;setPhase('field-entry');}} /></Suspense>}
      {phase === 'hub' && engine && (
        <Hub
          titan={settings.titanLoadout} presets={settings.titanPresets} onTitan={saveTitan}
          archiveReturn={fromArchive.current}
          onReplay={level=>{fromArchive.current=true;pendingField.current=level;setPhase('field-entry');}}
          engine={engine}
          operators={operators}
          selectedId={selectedOperator.id}
          onProgress={setProgressData}
          onStory={openParty}
          onSkirmish={openLoadout}
          onHangar={openHangar}
          onRace={openRace}
          onSpace={openSpace}
          onDash={openDash}
          onWeekly={startWeekly}
          onStrike={startStrike}
          onOnline={startOnline}
          onLeave={quit}
        />
      )}
      {phase === 'dash' && engine && (
        <Suspense fallback={<ViewLoading />}><DashView engine={engine} accent={selectedOperator.accent} onProgress={setProgressData} onLeave={openHub} /></Suspense>
      )}
      {phase === 'race' && engine && (
        <Suspense fallback={<ViewLoading />}><RaceView engine={engine} accent={selectedOperator.accent} onProgress={setProgressData} onLeave={openHub} /></Suspense>
      )}
      {phase === 'space' && engine && (
        <Suspense fallback={<ViewLoading />}><SpaceView engine={engine} accent={selectedOperator.accent} onProgress={setProgressData} onLeave={openHub} /></Suspense>
      )}
      {phase === 'ready' && engine && (
        <ReadyOverlay
          onParty={openParty}
          onHub={openHub}
          onTrial={() => engage('titan-trial')}
          hangar={<TitanHangar featured startOpen={new URLSearchParams(window.location.search).get('station') === 'hangar'} value={settings.titanLoadout} presets={settings.titanPresets} onChange={saveTitan} />}
          playerSlot={<PlayerMenu engine={engine} />}
          mobile={mobile}
          operators={operators}
          selectedOperator={selectedOperator}
          onSelectOperator={handleSelectOperator}
          onSaveOperator={handleSaveOperator}
          onResetOperator={handleResetOperator}
          onStart={(level = 1) => engage('match', Math.min(Math.max(1, level), (campaign.levelsCleared || 0) + 1))}
          onTraining={() => engage('training')}
          campaign={campaign}
          onMission={(level) => engage('mission', level)}
          onBack={quit}
          progressData={progressData}
          onSpend={handleSpend}
          onEquip={handleEquip}
          loadout={loadout}
          onLoadout={setLoadout}
        />
      )}
      {phase === 'downed' && <LastLightOverlay stats={stats} onContinue={continueRun} onEnd={endRun} />}
      {phase === 'upgrade' && offer?.levelComplete && (
        <LevelCompleteOverlay summary={offer.levelComplete} accent={stats?.operator?.accent} onContinue={travelOn} />
      )}
      {phase === 'upgrade' && offer && !offer.levelComplete && <UpgradeOverlay offer={offer} stats={stats} onPick={pickUpgrade} />}
      {editingHud && <HudEditor layout={settings.hudLayout} onChange={v=>updateSettings({hudLayout:v})} onDone={()=>{setEditingHud(false);flushSave()}} />}
      {phase === 'paused' && !editingHud && (
        <PauseOverlay
          stats={stats}
          onReturnToHangar={stats?.titanTrial ? openLoadout : null}
          onResume={resume}
          onQuit={quit}
          onQuality={(q) => engine?.setQuality(q)}
          playerSlot={
            <>
              {stats?.fieldJob>0&&<button className="w-full rounded bg-slate-700 p-3 font-bold text-white" onClick={()=>{engine.pause();setPhase(fromArchive.current?'hub':'party');}}>{fromArchive.current?'Return to Tower':'Return to campaign'}</button>}
              <button className="w-full rounded bg-amber-200 p-3 font-bold text-black" onClick={()=>setEditingHud(true)}>Edit HUD</button>
              <TitanHangar value={settings.titanLoadout} presets={settings.titanPresets} onChange={saveTitan} />
              <LookSlider engine={engine} />
              <div className="mt-3">
                <PlayerMenu engine={engine} compact />
              </div>
            </>
          }
        />
      )}
      {phase === 'over' && result && (
        <GameOverOverlay
          result={result}
          reward={reward}
          onRedeploy={() => (result.online ? openHub() : result.weekly ? startWeekly() : result.strike ? startStrike(result.strike) : redeploy(result.mode === 'training' ? 'training' : result.mode === 'mission' ? 'mission' : 'match', result.mode === 'mission' ? result.missionLevel || 1 : runLevel))}
          campaign={campaign}
          onMission={(level) => redeploy('mission', level)}
          onLiveMatch={() => redeploy('match', runLevel)}
          onLoadout={openLoadout}
          onQuit={quit}
        />
      )}
    </div>
  );
}
