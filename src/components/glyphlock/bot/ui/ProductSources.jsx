import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { resolveSources, retrieve } from '@/lib/glyphbot/brain/retrieval';

export default function ProductSources({ ids, question, history, preview = false }) {
  const sources = resolveSources(preview ? retrieve(question, history) : ids);
  if (!sources.length) return null;
  return (
    <details className="my-2 min-w-0 rounded-lg border border-cyan-400/25 bg-[#081429] px-3 py-2 text-sm text-blue-50">
      <summary className="cursor-pointer select-none text-left text-xs font-semibold leading-5 text-cyan-200">
        <BookOpen aria-hidden="true" className="mr-2 inline" size={15}/>
        {preview ? 'Matching references' : 'Retrieved references'} ({sources.length}) · {sources[0].title}
      </summary>
      <div className="max-h-[min(32vh,16rem)] space-y-3 overflow-y-auto overscroll-contain pt-3">
        {sources.map(({ id, title, path, body }) => (
          <div key={id} className="border-t border-white/10 pt-2">
            <a href={path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-cyan-200 underline underline-offset-4">
              {title}<ExternalLink size={13} aria-hidden="true"/>
            </a>
            <p className="mt-1 whitespace-normal break-words text-xs leading-5 text-slate-200">{body}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
