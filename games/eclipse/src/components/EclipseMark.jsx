export default function EclipseMark({ className = 'h-7 w-7' }) {
  return (
    <span className={`relative inline-flex ${className} shrink-0 items-center justify-center`} aria-hidden="true">
      <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,178,84,0.85)_52%,rgba(255,110,30,0.45)_62%,transparent_74%)] opacity-90 blur-[1px]" />
      <span className="absolute inset-[4%] rounded-full bg-black shadow-[inset_0_0_10px_rgba(0,0,0,0.9)]" />
      <span className="absolute inset-[4%] rounded-full ring-1 ring-[#ffb254]/70" />
    </span>
  );
}