import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import ShareLink from '@/components/ShareLink';
import LeaderboardTable from '@/components/LeaderboardTable';
import { loadProfile } from '@/lib/playerProfile';
import { usePlayer } from '@/lib/eclipseAccount';
import { base44 } from '@/api/base44Client';
import { enterFullscreen, isTouchDevice } from '@/lib/fullscreen';
import { wavePlan } from '@/game/waves';
import { WORLDS, WAVES_PER_LEVEL } from '@/game/campaign';
import { PRIMARIES, SIDEARM } from '@/game/weapons';

const hex = (n) => `#${(n ?? 0).toString(16).padStart(6, '0')}`;

// Kept here (not imported from the engine) so the landing page never loads the 3D code.
const GRENADES = [
  { name: 'Frag', color: '#ffa040', line: 'Big blast. Throws a pack off its feet.' },
  { name: 'Cryo', color: '#8fe6ff', line: 'Freezes them solid. Frozen takes +50%.' },
  { name: 'Plasma', color: '#5dff8a', line: 'Sticks to what it hits. Cracks armor.' },
  { name: 'Void', color: '#a47bff', line: 'Drags a crowd into one point, then pops.' },
];

const CREDITS = [
  { what: '3D rendering and cascaded shadows', who: 'three.js', license: 'MIT' },
  { what: 'Selective bloom, SMAA and ambient occlusion', who: 'pmndrs/postprocessing', license: 'Zlib' },
  { what: 'Soldiers, mech boss, guns, nature props', who: 'Quaternius', license: 'CC0' },
  { what: 'Energy weapon, blast and armor sounds', who: 'Kenney, Sci-Fi Sounds', license: 'CC0' },
  { what: 'Firearm sounds', who: 'OpenGameArt, "Gunshots"', license: 'CC0' },
  { what: 'Wave pacing ideas: threat budget, spawn warnings, timed groups', who: 'Last Stand by Mr-Salticidae (ideas only)', license: 'MIT' },
  { what: 'Enemy flanking and visual ideas', who: 'Claude of Duty, Yuka (ideas only)', license: 'MIT' },
];

function Deploy({ className = '' }) {
  const {data}=usePlayer();
  const returning=Boolean(data?.progress?.partyExpedition);
  return (
    <Link
      to="/play?station=party"
      onClick={() => {
        if (isTouchDevice()) enterFullscreen();
      }}
      className={`group inline-flex items-center justify-between gap-6 bg-[#ffb254] px-6 py-4 font-heading text-[13px] font-bold uppercase tracking-[0.28em] text-[#0a0a0a] transition hover:bg-white active:scale-[0.99] ${className}`}
    >
      {returning ? 'Continue campaign' : 'Begin campaign'}
      <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Link>
  );
}

function SectionLabel({ n, children }) {
  return (
    <div className="flex items-baseline gap-4 border-t border-white/15 pt-3">
      <span className="font-mono text-[10px] tabular-nums text-[#ffb254]">{n}</span>
      <h2 className="font-mono text-[10px] uppercase tracking-[0.32em] text-white/55">{children}</h2>
    </div>
  );
}

export default function Home() {
  const { data: playerData } = usePlayer();
  // Best score, wave and runs belong to the signed-in player; signed out they read zero.
  const profile = useMemo(() => loadProfile(), [playerData]);
  const [rows, setRows] = useState([]);
  const [boardLoading, setBoardLoading] = useState(true);

  useEffect(() => {
    base44.entities.Score.list({ sort: '-score', limit: 5 })
      .then((page) => setRows(page.items || []))
      .finally(() => setBoardLoading(false));
  }, []);

  const waves = Array.from({length: WAVES_PER_LEVEL},(_,i)=>({n:i+1,plan:wavePlan(i+1,1)}));
  const guns = [SIDEARM, ...Object.values(PRIMARIES)].filter(Boolean);

  return (
    <div className="grain min-h-screen bg-[#07080a] text-white">
      <SiteHeader />

      <section className="relative isolate overflow-hidden bg-[#0c1921]">
        <img className="absolute inset-0 -z-20 h-full w-full object-cover object-center" src="/story/corona-watch.webp" alt="The Corona Array and its last passenger train before the eclipse" fetchPriority="high"/>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/55 to-black/10"/>
        <div className="relative mx-auto max-w-6xl px-5 pb-5 pt-8 sm:pt-16">
          <p className="font-mono text-[10px] uppercase tracking-[.18em] text-[#ffce8c]">{WORLDS.length} worlds · {WAVES_PER_LEVEL} waves per world · 4 playable Titans</p>
          <h1 className="mt-3 font-heading text-[clamp(3.7rem,12vw,9.5rem)] font-bold uppercase leading-[.85] tracking-[-.045em]">Project<br/>Eclipse</h1>
          <p className="mt-3 max-w-sm font-heading text-base leading-tight text-white/90">At 12:04 the sun stops over Corona Watch. You have one live feeder, a runaway train, and a medic calling from a stalled lift.</p>
          <div className="mt-5 flex flex-wrap items-stretch gap-2">
            <Deploy />
            <Link to="/play?station=hub" className="inline-flex items-center border border-white/60 bg-black/50 px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-white">Enter hub</Link>
            <Link to="/play?station=skirmish" className="inline-flex items-center border border-[#bcd6a5]/70 bg-[#182a21]/90 px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-[#e3f6d7]">Quick skirmish</Link>
            <Link to="/play?station=hub&opening=replay" className="inline-flex items-center border border-white/60 bg-black/50 px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-white">Replay opening trailer</Link>
            <Link to="/play?station=hangar" className="inline-flex items-center border border-white/60 bg-black/50 px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-white">Titan hangar</Link>
            <ShareLink className="justify-center bg-black/55" />
          </div>
          <dl className="mt-10 grid grid-cols-3 border-y border-white/10">
            {[
              { label: 'Your best', value: profile.bestScore.toLocaleString() },
              { label: 'Best wave', value: profile.bestWave },
              { label: 'Runs', value: profile.runs },
            ].map((stat, i) => (
              <div key={stat.label} className={`py-4 ${i ? 'border-l border-white/10 pl-4' : ''}`}>
                <dd className="font-mono text-lg tabular-nums text-white sm:text-2xl">{stat.value}</dd>
                <dt className="mt-1 font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-16 px-5 pb-20">
        {/* ── Opening campaign ──────────────────────────────────────────────── */}
        <section>
          <SectionLabel n="01">Eclipse Valley · Campaign encounters</SectionLabel>
          <ol className="mt-4">
            {waves.map(({n, plan}) => {
              const boss = n === WAVES_PER_LEVEL;
              return (
                <li
                  key={n}
                  className={`grid grid-cols-[2.6rem_1fr] items-baseline gap-x-3 border-b border-white/[0.08] py-3.5 sm:grid-cols-[4rem_14rem_1fr] ${boss ? 'text-[#ffb254]' : ''}`}
                >
                  <span className="font-mono text-[11px] tabular-nums text-white/35">{String(n).padStart(2, '0')}</span>
                  <span className="font-heading text-lg font-bold uppercase tracking-[0.02em] sm:text-xl">{plan.name}</span>
                  <span className="col-start-2 mt-1 text-[13px] leading-snug text-white/50 sm:col-start-3 sm:mt-0">{plan.brief}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* ── Arsenal ─────────────────────────────────────────────────────── */}
        <section className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <SectionLabel n="02">Guns</SectionLabel>
            <ul className="mt-4">
              {guns.map((gun) => (
                <li key={gun.name} className="flex items-baseline justify-between gap-4 border-b border-white/[0.08] py-3">
                  <span className="font-heading text-[15px] font-semibold uppercase tracking-[0.04em] text-white/90">{gun.name}</span>
                  <span className="max-w-[22ch] text-right text-[12px] leading-snug text-white/45">{gun.role}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <SectionLabel n="03">Grenades and the wire</SectionLabel>
            <ul className="mt-4">
              {GRENADES.map((g) => (
                <li key={g.name} className="grid grid-cols-[0.9rem_5rem_1fr] items-baseline gap-3 border-b border-white/[0.08] py-3">
                  <span className="h-2.5 w-2.5 translate-y-[1px] rounded-full" style={{ backgroundColor: g.color, boxShadow: `0 0 10px ${g.color}` }} />
                  <span className="font-heading text-[15px] font-semibold uppercase" style={{ color: g.color }}>{g.name}</span>
                  <span className="text-[12px] leading-snug text-white/50">{g.line}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 border border-[#ff3355]/40 p-4">
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[#ff3355] shadow-[0_0_8px_#ff3355]" />
                <span className="font-heading text-[13px] font-bold uppercase tracking-[0.2em] text-[#ff5570]">Tripwire</span>
                <span className="h-px flex-1 bg-[#ff3355] shadow-[0_0_8px_#ff3355]" />
              </div>
              <p className="mt-3 text-[13px] leading-snug text-white/60">
                Drop one post, then another. A laser runs between them, and anything that walks through it is erased.
              </p>
            </div>
          </div>
        </section>

        {/* ── Worlds: each one's real sky, horizon to zenith ─────────────── */}
        <section>
          <SectionLabel n="04">Five worlds</SectionLabel>
          <div className="mt-4 grid grid-cols-5 gap-1.5">
            {WORLDS.map((world, i) => (
              <div key={world.id} className="flex flex-col">
                <div
                  className="aspect-[1/2.2] w-full sm:aspect-[3/4]"
                  style={{ background: `linear-gradient(to top, ${hex(world.sky?.horizon)}, ${hex(world.sky?.mid)} 45%, ${hex(world.sky?.zenith)})` }}
                />
                <span className="mt-2 font-mono text-[9px] tabular-nums text-white/35">L{i + 1}</span>
                <span className="font-heading text-[11px] font-semibold uppercase leading-tight text-white/80 sm:text-sm">{world.name}</span>
                {world.hazard && (
                  <span className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.14em] sm:text-[9px]" style={{ color: hex(world.hazard.color) }}>
                    {world.hazard.name}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* ── Board ───────────────────────────────────────────────────────── */}
        <section>
          <SectionLabel n="05">Top operators</SectionLabel>
          <div className="mt-4 border border-white/10">
            <LeaderboardTable rows={rows} loading={boardLoading} highlight={profile.callsign || ''} />
            <Link
              to="/leaderboard"
              className="flex items-center justify-center gap-2 border-t border-white/10 px-5 py-3.5 font-mono text-[10px] uppercase tracking-[0.26em] text-white/45 transition hover:text-[#ffb254]"
            >
              Full board
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <section className="sm:hidden">
          <Deploy className="w-full" />
          <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.18em] text-white/30">
            iPhone: Share, then Add to Home Screen for a full-screen game
          </p>
        </section>

        {/* ── Credits ─────────────────────────────────────────────────────── */}
        <section id="credits">
          <SectionLabel n="06">Credits</SectionLabel>
          <ul className="mt-4 text-[12px] leading-snug">
            {CREDITS.map((c) => (
              <li key={c.who} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 border-b border-white/[0.06] py-2.5 sm:grid-cols-[1fr_16rem_4rem]">
                <span className="col-start-1 row-start-1 text-white/45">{c.what}</span>
                <span className="col-start-1 row-start-2 text-white/75 sm:col-start-2 sm:row-start-1">{c.who}</span>
                <span className="col-start-2 row-start-1 font-mono text-[10px] text-white/40 sm:col-start-3">{c.license}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-white/30">
            Every model and sound is free to reuse under the license shown. Game design, names, waves and code are original to Project Eclipse.
          </p>
        </section>
      </main>

      <footer className="border-t border-white/10 px-5 py-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between font-mono text-[9px] uppercase tracking-[0.28em] text-white/25">
          <span>Project Eclipse</span>
          <span>Built for touch</span>
        </div>
      </footer>
    </div>
  );
}
