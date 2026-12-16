export default function LeaderboardTable({ rows = [], loading = false, highlight = '', limit }) {
  const visible = limit ? rows.slice(0, limit) : rows;

  if (loading) {
    return (
      <div className="divide-y divide-white/5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-4">
            <div className="h-3 w-5 animate-pulse rounded bg-white/10" />
            <div className="h-3 flex-1 animate-pulse rounded bg-white/10" />
            <div className="h-3 w-14 animate-pulse rounded bg-white/10" />
          </div>
        ))}
      </div>
    );
  }

  if (!visible.length) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="font-heading text-xs uppercase tracking-[0.28em] text-white/40">No runs logged</p>
        <p className="mt-2 text-sm text-white/30">Be the first operator on the board.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-white/[0.05]">
      {visible.map((row, index) => {
        const isYou = highlight && row.player_name === highlight;
        return (
          <div
            key={row.id || `${row.player_name}-${index}`}
            className={`grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-4 py-3.5 transition-colors ${
              isYou ? 'bg-[#ffb254]/[0.07]' : 'hover:bg-white/[0.02]'
            }`}
          >
            <span className={`font-mono text-xs ${index === 0 ? 'text-[#ffb254]' : 'text-white/30'}`}>
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-semibold uppercase tracking-[0.14em] text-white/90">
                {row.player_name}
                {isYou && <span className="ml-2 font-mono text-[9px] tracking-[0.2em] text-[#ffb254]/80">YOU</span>}
              </p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white/30">
                Wave {row.wave ?? 0} · {row.kills ?? 0} kills · {row.accuracy ?? 0}% acc
              </p>
            </div>
            <span className="font-mono text-sm text-[#ffb254]">
              {Number(row.score || 0).toLocaleString()}
            </span>
          </div>
        );
      })}
    </div>
  );
}