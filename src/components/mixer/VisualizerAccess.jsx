import React, {useState} from "react";

export default function VisualizerAccess({children}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function unlock(event) {
    event.preventDefault();
    if (pending) return;
    const input = event.currentTarget.elements.namedItem("pin");
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/apps/697a087fb354faebb72df54b/functions/roomAccess", {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({pin:input.value, room:"visualizer"}), cache:"no-store",
      });
      const result = await response.json();
      if (response.ok && result.unlocked === "visualizer") setOpen(true);
      else setError(result.error || "Unable to unlock the visualizer. Try again.");
    } catch {
      setError("Unable to reach GlyphLock. Check your connection and try again.");
    } finally {
      input.value = "";
      setPending(false);
      input.focus();
    }
  }

  if (open) return children;
  return (
    <main className="grid min-h-dvh place-items-center bg-slate-950 px-5 text-white">
      <form onSubmit={unlock} className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-8 text-center shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">GlyphLock</p>
        <h1 className="my-4 text-3xl font-semibold">DJ visualizer</h1>
        <label className="block text-sm text-slate-300">Enter the four-digit PIN
          <input name="pin" required type="password" inputMode="numeric" autoComplete="off" maxLength={4} pattern="[0-9]{4}" aria-describedby="pin-status"
            className="mt-4 block w-full rounded-xl border border-white/20 bg-slate-950 py-3 text-center text-2xl tracking-[.45em] focus:ring-2 focus:ring-cyan-300" />
        </label>
        <p id="pin-status" role="alert" className="py-2 text-sm text-rose-300">{error}</p>
        <button type="submit" disabled={pending} className="w-full rounded-xl bg-cyan-300 py-3 font-bold text-slate-950 disabled:opacity-60">{pending?"Checking…":"Open visualizer"}</button>
      </form>
    </main>
  );
}

