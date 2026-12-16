import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

/*
 * Sends the game's link to a phone. On an iPhone this opens the iOS share sheet
 * (Messages, AirDrop, WhatsApp), so the link lands straight on the phone that will play it.
 */
export default function ShareLink({ className = '' }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Project Eclipse', text: 'Hold the line in Project Eclipse.', url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      className={`inline-flex items-center gap-2 rounded-full border border-white/12 px-6 py-3.5 font-heading text-xs font-semibold uppercase tracking-[0.24em] text-white/70 transition hover:border-white/25 hover:text-white ${className}`}
    >
      {copied ? <Check className="h-4 w-4 text-[#ffb254]" /> : <Share2 className="h-4 w-4" />}
      {copied ? 'Link copied' : 'Send to phone'}
    </button>
  );
}