import { ExternalLink, X } from 'lucide-react';

export default function ForgeActionNotice({ action, onDismiss }) {
  if (!action) return null;
  return <div role={action.error ? 'alert' : 'status'} className={`flex items-start justify-between gap-4 rounded-xl p-4 text-sm ${action.error ? 'forge-error' : 'forge-notice'}`}><div>{action.message}{action.url && <a href={action.url} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center gap-2 underline">Open original image <ExternalLink size={13} /></a>}</div><button type="button" onClick={onDismiss} aria-label="Dismiss message" className="p-1"><X size={16} /></button></div>;
}
