import { SUN } from './eclipseData';

/** The eclipse: corona, rim and black disc. Size it with --d (the disc's width) on the parent. Children sit in the disc. */
export default function EclipseSun({ className = '', eager = false, children = null }) {
  const loading = eager ? 'eager' : 'lazy';
  return (
    <div className={`ep-sun ${className}`}>
      <img className="ep-sun__plumes" src={SUN.plumes} width="900" height="900" alt="" loading={loading} decoding="async" />
      <img className="ep-sun__rays" src={SUN.rays} width="1100" height="1100" alt="" loading={loading} decoding="async" />
      <img className="ep-sun__rim" src={SUN.rim} width="1400" height="1400" alt="" loading={loading} decoding="async" />
      <div className="ep-sun__disc">{children}</div>
    </div>
  );
}
