import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SiteHeader from '@/components/SiteHeader';
import LeaderboardTable from '@/components/LeaderboardTable';
import { loadProfile } from '@/lib/playerProfile';
import { usePlayer } from '@/lib/eclipseAccount';

export default function Leaderboard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const { data: playerData } = usePlayer();
  const profile = useMemo(() => loadProfile(), [playerData]);

  useEffect(() => {
    base44.entities.Score.list({ sort: '-score', limit: 30 })
      .then((page) => setRows(page.items || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="grain min-h-screen bg-[#04060b]">
      <SiteHeader />

      <main className="mx-auto max-w-3xl px-5 pb-24 pt-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-heading text-[10px] uppercase tracking-[0.24em] text-white/40 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Deck
        </Link>

        <h1 className="mt-6 font-heading text-4xl font-bold uppercase leading-none tracking-[0.02em] text-white sm:text-5xl">
          Leader<span className="text-[#ffb254]">board</span>
        </h1>
        <p className="mt-3 text-sm text-white/45">
          Top 30 survival runs. Your best is held on this device.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/35">Your best</p>
            <p className="mt-1 font-mono text-xl text-[#ffb254]">{profile.bestScore.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/35">Best wave</p>
            <p className="mt-1 font-mono text-xl text-white">{profile.bestWave}</p>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02]">
          <LeaderboardTable rows={rows} loading={loading} highlight={profile.callsign || ''} />
        </div>

        <Link
          to="/play"
          className="mt-6 flex w-full items-center justify-center rounded-full bg-[#ffb254] py-4 font-heading text-xs font-bold uppercase tracking-[0.26em] text-[#0a0a0a] transition hover:bg-[#ffc477] active:scale-[0.99]"
        >
          Beat it
        </Link>
      </main>
    </div>
  );
}