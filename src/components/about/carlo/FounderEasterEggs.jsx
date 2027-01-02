import React, { useEffect, useMemo, useRef, useState } from "react";

const KONAMI = [
  "arrowup", "arrowup", "arrowdown", "arrowdown",
  "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a",
];

const RAIN_CHARS = ["\u25C8", "\u2726", "\u25C7", "0", "1", "\u2318", "\u25A3", "\u25C6"];
const RAIN_COLORS = ["#22d3ee", "#818cf8", "#c084fc", "#38bdf8"];

function GlyphRain() {
  const drops = useMemo(
    () =>
      Array.from({ length: 44 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 1.1,
        duration: 1.7 + Math.random() * 1.9,
        char: RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)],
        size: 12 + Math.random() * 24,
        color: RAIN_COLORS[Math.floor(Math.random() * RAIN_COLORS.length)],
      })),
    []
  );

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9998] overflow-hidden">
      {drops.map((d) => (
        <span
          key={d.id}
          className="founder-glyph-rain absolute top-0 font-black"
          style={{
            left: `${d.left}%`,
            fontSize: d.size,
            color: d.color,
            textShadow: `0 0 18px ${d.color}`,
            animationDelay: `${d.delay}s`,
            animationDuration: `${d.duration}s`,
          }}
        >
          {d.char}
        </span>
      ))}
    </div>
  );
}

export default function FounderEasterEggs() {
  const [toast, setToast] = useState(null);
  const [rain, setRain] = useState(false);
  const [burgundy, setBurgundy] = useState(false);
  const seq = useRef([]);
  const typed = useRef("");
  const toastTimer = useRef(null);
  const rainTimer = useRef(null);
  const burgundyTimer = useRef(null);

  useEffect(() => {
    const showToast = (message) => {
      setToast(message);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 4200);
    };

    const onKey = (e) => {
      const t = e.target;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      // Easter egg 1 — Konami sequence: glyph rain.
      seq.current = [...seq.current, key].slice(-KONAMI.length);
      if (seq.current.join(",") === KONAMI.join(",")) {
        seq.current = [];
        setRain(true);
        clearTimeout(rainTimer.current);
        rainTimer.current = setTimeout(() => setRain(false), 3400);
        showToast("Sequence accepted \u2014 publish after verification.");
        return;
      }

      // Easter eggs 2 & 3 — type "burgundy" or "glyph".
      if (key.length === 1) {
        typed.current = (typed.current + key).slice(-12);
        if (typed.current.includes("burgundy")) {
          typed.current = "";
          setBurgundy(true);
          clearTimeout(burgundyTimer.current);
          burgundyTimer.current = setTimeout(() => setBurgundy(false), 4200);
          showToast("BURGUNDY \u2014 the book that became this page.");
        } else if (typed.current.includes("glyph")) {
          typed.current = "";
          showToast("GlyphLock \u2014 the record behind the interface.");
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(toastTimer.current);
      clearTimeout(rainTimer.current);
      clearTimeout(burgundyTimer.current);
    };
  }, []);

  return (
    <>
      {rain && <GlyphRain />}
      {burgundy && (
        <div
          aria-hidden="true"
          className="founder-burgundy-flash pointer-events-none fixed inset-x-0 top-0 z-[9997] h-1 bg-gradient-to-r from-transparent via-[#9B2335] to-transparent"
        />
      )}
      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-6 left-1/2 z-[9999] -translate-x-1/2 rounded-full border border-cyan-400/40 bg-slate-950/90 px-5 py-3 text-center text-sm font-semibold text-cyan-100 shadow-[0_0_40px_rgba(34,211,238,0.35)] backdrop-blur-xl"
        >
          {toast}
        </div>
      )}
    </>
  );
}