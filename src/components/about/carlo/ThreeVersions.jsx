import React, { useState } from "react";

// Sample figures, the same ones the public DCE walkthrough uses. No real transactions.
const RECORD = [
  { time: "11:50 PM", what: "Agreement signed", detail: "Suite 2, 30 minutes" },
  { time: "11:51 PM", what: "Manager approved it", detail: "Name and time saved" },
  { time: "11:52 PM", what: "Card approved", detail: "$240.00" },
  { time: "12:20 AM", what: "Room closed", detail: "On time" },
];

const Slip = ({ name, missing, apart, aligned, className = "", children }) => (
  <li
    className={`rounded-md p-5 text-slate-900 shadow-[0_18px_40px_rgba(2,6,23,0.55)] transition-all duration-500 ease-out motion-reduce:transition-none ${
      aligned ? "ml-0 w-full rotate-0" : apart
    } ${className}`}
  >
    <p className="text-xs font-bold tracking-wide text-slate-600">{name}</p>
    {children}
    <p className="mt-4 border-t border-dashed border-slate-400 pt-3 text-sm font-semibold leading-5 text-slate-700">
      {missing}
    </p>
  </li>
);

export default function ThreeVersions() {
  const [aligned, setAligned] = useState(false);

  return (
    <section aria-labelledby="three-versions" className="relative px-6 pb-16 md:px-12 md:pb-20 lg:px-20">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="three-versions" className="text-2xl font-black tracking-tight text-white md:text-3xl">
          One night, three versions
        </h2>
        <p className="text-sm text-slate-400">Sample data</p>
      </div>

      <ul className="mt-8 grid items-stretch gap-4 md:grid-cols-3 md:gap-6">
        <Slip
          name="The receipt"
          missing="Doesn't say what it was for."
          aligned={aligned}
          apart="w-[88%] -rotate-3 md:w-full"
          className="bg-slate-50 font-mono"
        >
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
            <dt>Card approved</dt>
            <dd className="text-right font-bold">$240.00</dd>
            <dt>Time</dt>
            <dd className="text-right">11:52 PM</dd>
          </dl>
        </Slip>

        <Slip
          name="The agreement"
          missing="Doesn't say if anyone paid."
          aligned={aligned}
          apart="ml-[12%] w-[88%] rotate-2 md:ml-0 md:w-full md:translate-y-5"
          className="bg-white"
        >
          <p className="mt-3 text-sm">Suite 2, 30 minutes</p>
          <div className="mt-1 flex items-end justify-between gap-4">
            <p className="text-sm">Signed 11:50 PM</p>
            <svg viewBox="0 0 120 34" aria-hidden="true" className="h-8 w-28 border-b border-slate-400 text-blue-800">
              <path
                d="M6 25c9-20 15-22 13-9-2 12 9 8 14-3 3-7 7-5 5 3-2 9 8 5 12-3 4-7 8-4 6 3-1 6 7 4 11-2 5-7 9-4 8 1-1 6 12 4 33-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </Slip>

        <Slip
          name="The manager's time card"
          missing="Approved the room, then went home."
          aligned={aligned}
          apart="w-[88%] -rotate-1 md:w-full md:rotate-3"
          className="bg-amber-100"
        >
          <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
            <dt>In</dt>
            <dd className="font-mono">6:02 PM</dd>
            <dt>Out</dt>
            <dd className="w-fit -rotate-2 rounded border-2 border-rose-700 px-2 font-mono font-bold text-rose-700">
              2:04 AM
            </dd>
          </dl>
        </Slip>
      </ul>

      <button
        type="button"
        aria-expanded={aligned}
        aria-controls="one-record"
        onClick={() => setAligned((value) => !value)}
        className="mt-10 inline-flex min-h-12 items-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3 text-base font-bold text-slate-950 transition hover:from-cyan-300 hover:to-blue-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200"
      >
        {aligned ? "Pull them apart" : "Line them up"}
      </button>

      <div id="one-record" aria-live="polite">
        {aligned && (
          <div className="founder-fade-in mt-8 max-w-xl rounded-2xl border border-cyan-300/40 bg-slate-950/70 p-6">
            <h3 className="text-lg font-bold text-white">One record</h3>
            <ol className="mt-5 space-y-5 border-l-2 border-cyan-400 pl-5">
              {RECORD.map(({ time, what, detail }) => (
                <li key={time}>
                  <p className="font-mono text-sm text-cyan-200">{time}</p>
                  <p className="font-semibold text-white">{what}</p>
                  <p className="text-sm text-slate-300">{detail}</p>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-slate-200">Now anyone on the next shift can follow it.</p>
          </div>
        )}
      </div>

      <p className="mt-10 max-w-2xl text-lg leading-8 text-slate-200">
        A DJ lines up two tracks so nobody hears the switch. I want a shift change to work the same way.
      </p>
    </section>
  );
}
