import { ArrowRight, FileCheck2, FileSignature, FileText, Link2, Smartphone } from 'lucide-react';
import SEOHead from '@/components/SEOHead';

const SIGN_URL = 'https://glyphlock-agreement-signing.cdashlo.chatgpt.site/';

const steps = [
  {
    icon: FileText,
    title: 'Review your agreement',
    description: 'Open your private link and read the details at your own pace.',
  },
  {
    icon: Smartphone,
    title: 'Sign on your phone',
    description: 'Confirm your details and sign when you are ready.',
  },
  {
    icon: FileCheck2,
    title: 'Keep a copy',
    description: 'Download a copy for your records after signing.',
  },
];

export default function GlyphLockSign() {
  return (
    <>
      <SEOHead
        title="GlyphLock Sign | Simple Agreement Signing"
        description="Free digital signing for GlyphLock agreements. Review the details, sign on your phone, and download a copy using the private agreement link you receive."
        url="/GlyphLockSign"
      />

      <section
        aria-labelledby="glyphlock-sign-heading"
        className="relative mx-auto w-full max-w-5xl px-5 py-16 text-white md:py-24"
      >
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/5 px-4 py-2 text-sm font-medium text-cyan-200">
            <FileSignature className="h-4 w-4" aria-hidden="true" />
            GlyphLock Sign
          </div>
          <h1
            id="glyphlock-sign-heading"
            className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl md:text-6xl"
          >
            Review. Sign.
            <br />
            <span className="text-cyan-200">Keep a copy.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
            Free digital signing for GlyphLock agreements. Review the details,
            sign on your phone, and download a copy for your records.
          </p>
          <a
            href={SIGN_URL}
            referrerPolicy="no-referrer"
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-cyan-300 px-6 py-3 font-semibold text-slate-950 transition-colors hover:bg-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200"
          >
            Open GlyphLock Sign
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </a>
        </div>

        <div className="mx-auto mt-10 flex max-w-2xl items-start gap-3 rounded-2xl border border-white/10 bg-slate-950/70 p-5 text-left">
          <Link2 className="mt-0.5 h-5 w-5 shrink-0 text-cyan-200" aria-hidden="true" />
          <div>
            <h2 className="font-semibold text-white">Received a private link?</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">
              Use the link you were sent to open your agreement.
            </p>
          </div>
        </div>

        <ol aria-label="How signing works" className="mt-12 grid gap-4 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, description }, index) => (
            <li key={title} className="rounded-2xl border border-white/10 bg-slate-950/60 p-6">
              <div className="mb-5 flex items-center justify-between">
                <Icon className="h-6 w-6 text-cyan-200" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-widest text-slate-400" aria-hidden="true">
                  0{index + 1}
                </span>
              </div>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{description}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
