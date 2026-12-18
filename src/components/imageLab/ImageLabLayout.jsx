import '@/components/imageLab/forge.css';

export default function ImageLabLayout({ children }) {
  return (
    <div className="forge-shell forge-background relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="forge-atmosphere pointer-events-none absolute inset-0" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
