import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function ConnectionCopyButton({ value, label = 'Copy', className = '', onCopied }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => setCopied(false), [value]);

  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Copy is unavailable. Select and copy the displayed text.');
    }
  }

  return (
    <Button type="button" variant="outline" disabled={!value} onClick={copy}
      className={`min-h-11 gap-2 border-slate-600 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:text-white ${className}`}
      aria-label={copied ? `${label} copied` : label}>
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </Button>
  );
}

export function ConnectionCode({ title, value, copyLabel, unavailableText }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 px-3 py-2">
        <span className="text-xs font-medium text-slate-400">{title}</span>
        <ConnectionCopyButton value={value} label={copyLabel} className="text-xs" />
      </div>
      {value
        ? <pre tabIndex={0} aria-label={title} className="max-h-60 overflow-auto whitespace-pre-wrap break-all p-4 font-mono text-xs leading-6 text-cyan-100"><code>{value}</code></pre>
        : <p className="p-4 text-sm leading-6 text-slate-400">{unavailableText}</p>}
    </div>
  );
}
