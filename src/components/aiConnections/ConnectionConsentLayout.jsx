import { Link } from 'react-router-dom';
import { ArrowLeft, LockKeyhole } from 'lucide-react';

/** Presentation only. Native Base44 owns consent context, grants and redirects. */
export default function ConnectionConsentLayout({ icon: Icon, title, subtitle, children }) {
  return (
    <main className="min-h-screen bg-slate-950 px-4 pb-12 pt-24 text-slate-100 sm:px-6">
      <div className="mx-auto w-full max-w-xl">
        <p className="mb-8 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">GlyphLock / Account connection</p>
        <section className="overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 shadow-xl shadow-black/20" aria-labelledby="connection-consent-title">
          <header className="border-b border-slate-700/80 p-6 sm:p-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-200">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 id="connection-consent-title" className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
            {subtitle && <p className="mt-3 break-words text-sm leading-6 text-slate-300">{subtitle}</p>}
          </header>
          <div className="p-6 sm:p-8">{children}</div>
        </section>
        <div className="mt-5 flex items-start gap-2 px-1 text-xs leading-5 text-slate-400">
          <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Your assistant uses your GlyphLock account permissions. Review the requested tools before authorizing access.</p>
        </div>
        <Link to="/AIConnections" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm text-cyan-300 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Connection help
        </Link>
      </div>
    </main>
  );
}
