import { Link, useLocation } from 'react-router-dom';
import EclipseMark from '@/components/EclipseMark';

const NAV = [
  { to: '/play?station=hub', label: 'Tower' },
  { to: '/leaderboard', label: 'Ranks' },
];

export default function SiteHeader() {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#04060b]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <Link to="/" className="group flex min-w-0 items-center gap-3">
          <EclipseMark className="h-6 w-6 transition-transform duration-700 group-hover:rotate-90" />
          <span className="truncate font-heading text-[11px] font-bold uppercase tracking-[0.3em] text-white/90 sm:text-sm sm:tracking-[0.34em]">
            Project Eclipse
          </span>
        </Link>

        <nav className="flex items-center gap-1">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-full px-3 py-2 font-heading text-[10px] font-semibold uppercase tracking-[0.22em] transition-colors sm:text-[11px] ${
                pathname === item.to ? 'text-[#ffb254]' : 'text-white/45 hover:text-white/80'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            to="/play?station=party"
            className="ml-1 rounded-full bg-[#ffb254] px-4 py-2 font-heading text-[10px] font-bold uppercase tracking-[0.2em] text-[#0a0a0a] transition hover:bg-[#ffc477] active:scale-[0.97] sm:text-[11px]"
          >
            Campaign
          </Link>
        </nav>
      </div>
    </header>
  );
}