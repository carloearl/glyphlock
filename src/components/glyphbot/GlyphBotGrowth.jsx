// What GlyphBot has learned on its own, and the questions only the owner can answer.
// Admin only. The server checks that too (functions/glyphbotLearn).

import React, { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Pause, Play, Sparkles } from 'lucide-react';

const BRAINS = { anthropic: 'Claude', perplexity: 'Claude through Perplexity', openai: 'GPT', gemini: 'Gemini' };
const TROUBLE = {
  no_credit: 'Out of credit', insufficient_quota: 'Out of credit', invalid_api_key: 'Key not accepted', authentication_error: 'Key not accepted',
  permission_error: 'Key not allowed', request_rate_limit_exceeded: 'Too busy to answer', timeout: 'Too slow to answer', network: 'Could not be reached',
};
const QUIET = 'bg-transparent border-white/15 text-slate-200 hover:bg-white/10 hover:text-white min-h-[44px]';
const day = (value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;

function brainStatus(brain) {
  if (!brain.key) return 'No key saved';
  if (!brain.at) return 'Not tested yet';
  if (!brain.ok) return TROUBLE[String(brain.code).split(':')[0]] || 'Did not answer';
  return `${brain.score} of ${brain.answered} right, ${(brain.ms / 1000).toFixed(1)} s each`;
}

function OwnerQuestion({ item, busy, onSave, onSkip }) {
  const [answer, setAnswer] = useState('');
  return (
    <li className="border border-white/10 rounded-lg p-3 bg-white/[0.02] space-y-2">
      <p className="text-sm text-white">{item.q}</p>
      <p className="text-xs text-slate-400">Asked {item.asked === 1 ? 'once' : `${item.asked} times`}. {item.why}</p>
      <Textarea
        value={answer}
        onChange={(event) => setAnswer(event.target.value)}
        maxLength={600}
        aria-label={`Answer: ${item.q}`}
        placeholder="Your answer. GlyphBot will tell visitors this."
        className="bg-black/30 border-white/15 text-base text-white placeholder:text-slate-500 min-h-[72px]"
      />
      <div className="flex gap-2">
        <Button disabled={busy || answer.trim().length < 2} onClick={() => onSave(answer)} className="bg-cyan-600 hover:bg-cyan-500 text-white min-h-[44px]">Save answer</Button>
        <Button variant="outline" disabled={busy} onClick={onSkip} className={QUIET}>Don't ask again</Button>
      </div>
    </li>
  );
}

export default function GlyphBotGrowth() {
  const [book, setBook] = useState(null);
  const [busy, setBusy] = useState('status');
  const [error, setError] = useState('');

  const send = useCallback(async (action, details = {}) => {
    setBusy(action);
    setError('');
    try {
      const { data } = await base44.functions.invoke('glyphbotLearn', { action, ...details });
      setBook(data);
    } catch (problem) {
      setError(problem?.response?.data?.error || 'That did not go through. Try again.');
    } finally {
      setBusy('');
    }
  }, []);
  useEffect(() => { send('status'); }, [send]);

  return (
    <Card className="bg-white/5 border-white/10">
      <CardHeader className="space-y-1">
        <CardTitle className="text-sm text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-cyan-400" /> What GlyphBot is learning</CardTitle>
        <p className="text-xs text-slate-400">
          When GlyphBot can't answer something about GlyphLock, it looks for the answer on this site, tests it, and keeps it if it holds up.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {!book && !error && <p className="text-sm text-slate-400 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Opening the notebook…</p>}
        {book && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={Boolean(busy) || book.paused} onClick={() => send('study')} className="bg-cyan-600 hover:bg-cyan-500 text-white min-h-[44px]">
                {busy === 'study' ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Studying, up to 2 minutes</> : 'Study now'}
              </Button>
              <Button variant="outline" disabled={Boolean(busy)} onClick={() => send(book.paused ? 'resume' : 'pause')} className={QUIET}>
                {book.paused ? <><Play className="w-4 h-4 mr-2" /> Start learning again</> : <><Pause className="w-4 h-4 mr-2" /> Pause learning</>}
              </Button>
              <p className="w-full text-xs text-slate-400">
                {book.paused ? 'Paused. ' : ''}{book.lastStudy ? `Last studied ${day(book.lastStudy)}.` : 'No study session yet.'}
                {book.waiting > 0 && ` ${count(book.waiting, 'question')} waiting for the next one.`}
              </p>
            </div>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Needs your answer ({book.forOwner.length})</h3>
              {book.forOwner.length === 0 && <p className="text-sm text-slate-400">Nothing is waiting on you.</p>}
              <ul className="space-y-3">
                {book.forOwner.map((item) => (
                  <OwnerQuestion
                    key={item.q}
                    item={item}
                    busy={Boolean(busy)}
                    onSave={(answer) => send('teach', { question: item.q, answer })}
                    onSkip={() => send('dismiss', { question: item.q })}
                  />
                ))}
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-white">Learned ({book.lessons.length} of {book.maxNotes})</h3>
              {book.lessons.length === 0 && <p className="text-sm text-slate-400">No notes yet. The first ones come from questions visitors ask.</p>}
              <ul className="divide-y divide-white/5">
                {book.lessons.map((note) => (
                  <li key={note.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-100 break-words">{note.a}</p>
                      <p className="text-xs text-slate-400 break-words">
                        {note.q} {note.by === 'owner' ? 'You answered this' : <>From <a href={note.path} className="text-cyan-300 underline">{note.path}</a></>} on {day(note.at)}.
                      </p>
                    </div>
                    <Button variant="outline" disabled={Boolean(busy)} onClick={() => send('remove', { id: note.id })} aria-label={`Remove: ${note.a}`} className={`${QUIET} shrink-0`}>Remove</Button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-white">Who answers first</h3>
              <ol className="divide-y divide-white/5">
                {book.brains.map((brain, index) => (
                  <li key={brain.provider} className="py-2 flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-slate-100">{index + 1}. {BRAINS[brain.provider]}</span>
                    <span className="text-slate-400 text-right">{brainStatus(brain)}</span>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-slate-400">GlyphBot gives each one the same 12-question test every week and moves weaker ones down. If one is out, the next one answers. Added credit to an account? Press Study now and it gets tested again.</p>
            </section>
          </>
        )}
      </CardContent>
    </Card>
  );
}
