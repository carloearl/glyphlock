import { useState } from 'react';
import { ArrowLeft, Loader2, Lock, UserPlus } from 'lucide-react';
import { createPlayer, signIn, usePlayer } from '@/lib/eclipseAccount';

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,15}$/;

function formatWait(seconds) {
  if (seconds >= 60) return `${Math.ceil(seconds / 60)} min`;
  return `${seconds}s`;
}

/** Create a player (name + PIN) or sign in. Progress is saved only under a signed-in player. */
export default function PlayerGate({ onBack }) {
  const { status, error: storeError } = usePlayer();
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const creating = mode === 'create';
  const cleanName = name.trim().replace(/\s+/g, ' ');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!NAME_RE.test(cleanName)) {
      setError('Use 2 to 16 letters or numbers for your name.');
      return;
    }
    if (!/^\d{4,6}$/.test(pin)) {
      setError('Your PIN is 4 to 6 digits.');
      return;
    }
    if (creating && pin !== pin2) {
      setError('The two PINs do not match.');
      return;
    }
    setBusy(true);
    try {
      if (creating) await createPlayer(cleanName, pin);
      else await signIn(cleanName, pin);
    } catch (err) {
      const data = err.data || {};
      if (err.status === 423) setError(`Too many wrong PINs. Try again in ${formatWait(data.retry_in || 300)}.`);
      else if (err.status === 401 && data.tries_left) setError(`${err.message} ${data.tries_left} tries left.`);
      else setError(err.message);
      setPin('');
      setPin2('');
    } finally {
      setBusy(false);
    }
  };

  const pinInput = (value, setValue, label, auto) => (
    <label className="block">
      <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/45">{label}</span>
      <input
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete={auto}
        maxLength={6}
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="mt-1.5 w-full rounded-xl border border-white/12 bg-black/50 px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] text-white outline-none transition focus:border-[#ffb254]/70"
      />
    </label>
  );

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060b]/95 px-5 py-6 backdrop-blur-md">
      <div className="w-full max-w-xs">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 flex items-center gap-2 font-heading text-[10px] uppercase tracking-[0.24em] text-white/45 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Deck
        </button>
        <p className="font-mono text-[10px] uppercase tracking-[0.32em] text-[#ffb254]/85">Player sign-in</p>
        <h1 className="mt-1 font-heading text-2xl font-bold uppercase leading-tight text-white">
          {creating ? 'Create player' : 'Who is playing?'}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-white/50">
          Your levels, gear and run history are saved to your name and PIN, so they follow you to any phone.
        </p>

        {status === 'loading' ? (
          <div className="mt-8 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking sign-in
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-black/40 p-1">
              {[
                { id: 'signin', label: 'Sign in', Icon: Lock },
                { id: 'create', label: 'New player', Icon: UserPlus },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setMode(id);
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 font-mono text-[9px] uppercase tracking-[0.16em] transition ${
                    mode === id ? 'bg-[#ffb254] text-[#0a0a0a]' : 'text-white/55 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" /> {label}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/45">Player name</span>
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                maxLength={16}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/12 bg-black/50 px-4 py-3 font-heading text-base text-white outline-none transition focus:border-[#ffb254]/70"
              />
            </label>
            {pinInput(pin, setPin, creating ? 'Choose a PIN (4 to 6 digits)' : 'PIN', creating ? 'new-password' : 'current-password')}
            {creating && pinInput(pin2, setPin2, 'Type the PIN again', 'new-password')}

            {(error || storeError) && <p className="text-xs leading-relaxed text-red-300">{error || storeError}</p>}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#ffb254] py-3.5 font-heading text-xs font-bold uppercase tracking-[0.26em] text-[#0a0a0a] transition hover:bg-[#ffc477] active:scale-[0.98] disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {creating ? 'Create and play' : 'Sign in'}
            </button>
            {creating && (
              <p className="text-[11px] leading-relaxed text-white/40">
                Remember your PIN. There is no reset, and five wrong tries locks the name for a few minutes.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
