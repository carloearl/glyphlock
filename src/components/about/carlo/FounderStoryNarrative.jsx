import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import FounderReveal from "./FounderReveal";
import FounderEasterEggs from "./FounderEasterEggs";
import ThreeVersions from "./ThreeVersions";

// `where` is the place or date of each part, so the left rail reads as a timeline.
const Section = ({ id, where, title, children }) => (
  <FounderReveal>
    <section id={id} className="scroll-mt-32 border-t border-white/10 py-12 md:py-16">
      <div className="grid gap-4 md:grid-cols-[200px_minmax(0,1fr)] md:gap-14">
        <p className="text-sm font-semibold text-cyan-300 md:pt-3">{where}</p>
        <div className="max-w-2xl">
          <h2 className="text-balance text-3xl font-black tracking-tight text-white md:text-4xl">{title}</h2>
          <div className="mt-6 space-y-5 text-lg leading-8 text-slate-300">{children}</div>
        </div>
      </div>
    </section>
  </FounderReveal>
);

const TEAM = [
  {
    name: "Carlo René Earl",
    role: "Founder, CEO and DACO",
    about:
      "I set the product and the architecture. DACO stands for Directing Architectural Control Officer, the role with the final say on architecture and governance at GlyphLock.",
  },
  {
    name: "Collin Vanderginst",
    role: "Chief Technology Officer",
    about:
      "Collin was there for the camouflage conversation. He knows hardware, networks and surveillance from field work across Arizona.",
  },
  {
    name: "Jacub Lough",
    role: "Chief Security Officer and Chief Financial Officer",
    about:
      "Jacub's experience building and running the IceVault88 jewelry business means he knows inventory, trust and loss prevention firsthand.",
  },
];

const PRIMARY =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3 font-bold text-slate-950 transition hover:from-cyan-300 hover:to-blue-400";
const SECONDARY =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] px-6 py-3 font-bold text-white transition hover:border-cyan-300/60 hover:bg-white/[0.08]";

export default function FounderStoryNarrative() {
  const [taps, setTaps] = useState(0);
  const unlocked = taps >= 5;

  return (
    <article className="relative w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/80 shadow-[0_40px_120px_rgba(8,145,178,0.25)] backdrop-blur-xl">
      <FounderEasterEggs />
      <div aria-hidden="true" className="founder-gradient h-1 w-full bg-gradient-to-r from-cyan-400 via-violet-500 to-blue-500" />

      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 12% 4%, rgba(34,211,238,0.20), transparent 40%), radial-gradient(circle at 88% 0%, rgba(139,92,246,0.22), transparent 42%)",
          }}
        />
        <div aria-hidden="true" className="founder-orb pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl" />
        <div
          aria-hidden="true"
          className="founder-orb pointer-events-none absolute -right-16 top-24 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl"
          style={{ animationDelay: "-5s" }}
        />

        <header className="relative max-w-5xl px-6 pb-14 pt-14 md:px-12 md:pb-16 md:pt-20 lg:px-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTaps((count) => Math.min(count + 1, 5))}
              aria-label="GlyphLock mark. Press five times for a hidden note."
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/5 text-lg text-cyan-300 transition hover:border-cyan-300/70 hover:text-cyan-100 active:scale-95"
            >
              <span aria-hidden="true">{"\u25C8"}</span>
            </button>
            <p className="text-sm font-semibold text-slate-200">
              Carlo René Earl
              <span className="block font-normal text-slate-400">Founder of GlyphLock</span>
            </p>
          </div>

          <h1 className="mt-8 text-[2.35rem] font-black leading-[1.02] tracking-[-0.04em] text-white sm:text-6xl md:text-7xl lg:text-8xl">
            From the DJ booth{" "}
            <span className="block bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text pb-1 text-transparent">
              to the back office
            </span>
          </h1>
          <p className="mt-8 max-w-3xl text-xl font-medium leading-8 text-slate-100 md:text-2xl md:leading-9">
            I’m Carlo René Earl. Behind the decks, I’m C Dash Lo. I started GlyphLock because I kept seeing the same
            night end with three different versions of what happened.
          </p>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-300">
            The receipt said one thing. The agreement lived somewhere else. The person who could explain the difference
            had already gone home.
          </p>

          <div role="status">
            {unlocked && (
              <p className="founder-fade-in mt-8 max-w-3xl rounded-xl border border-cyan-400/30 bg-cyan-400/[0.06] px-5 py-4 font-semibold text-cyan-100">
                Hidden track: before GlyphLock had a name, it was a question about camouflage.
              </p>
            )}
          </div>
        </header>

        <ThreeVersions />
      </div>

      <div className="px-6 md:px-12 lg:px-20">
        <Section where="Vilano Beach, Florida" title="I took the fins off my surfboard.">
          <p>
            I was a kid and I wanted the board to spin, so I unscrewed the fins. Then a big swell came in. I paddled out
            anyway, reached for a leash that wasn’t there, and got in trouble. A local surfer named Rocky got me out of
            the water.
          </p>
          <p>
            You find out what a safeguard was for after you take it off. I think about that day whenever someone asks why
            a sale needs a signature, or why a correction can’t just erase the first number.
          </p>
        </Section>

        <Section where="On shift" title="I learned venues from the floor.">
          <p>
            I’ve worked clubs as a DJ, at the front door, in security and in promotions. I studied recording, turntablism
            and graphic design at Scottsdale Community College. The rest I picked up on the job.
          </p>
          <p>
            From the dance floor, a club looks like music and lights. From the door, it’s one handoff after another.
            Somebody checks an ID. Somebody rings a cover. A driver waits to get paid. A manager says yes to something at
            1 a.m. and nobody writes it down.
          </p>
          <p>
            By closing, the night is spread across a card terminal, a paper contract, a text thread and somebody’s
            memory. When a guest disputes a charge weeks later, the crew can have done everything right and still have
            nothing to show for it.
          </p>
        </Section>

        <Section where="May 2025" title="It started with a question about camouflage.">
          <p>
            Collin Vanderginst and I were talking about camouflage, and how a pattern can hide something in plain sight.
            We wondered if a pattern could carry information, too.
          </p>
          <p>
            So we tried it. We hid small amounts of data inside ordinary pictures and read it back out, and the pictures
            still looked the same. That work grew into our QR and interactive image tools. It also gave me the idea
            behind everything we’ve built since: proof should stay attached to the thing it proves.
          </p>
          <p>I formed GlyphLock LLC in Arizona on May 24, 2025.</p>
        </Section>

        <Section where="The build" title="I built it while I worked.">
          <p>
            We had no venture fund and no engineering department. I had a job, a family and bills that kept coming.
          </p>
          <p>
            I tested ID scanners and cameras, wrote the workflows down, and rebuilt the permissions when they were wrong.
            AI coding tools got me to a first draft faster. They couldn’t tell me how a club closes out a drawer. I
            already knew that part.
          </p>
        </Section>

        <Section where="Tempe, Arizona" title="Dream Palace was our test floor.">
          <p>
            Our first live venue was Dream Palace. A busy club is a hard place to prove software. In one hour it can have
            ID checks, cash and cards, independent contractors, private rooms and a line out the door.
          </p>
          <p>
            <Link to="/NUPSLanding" className="font-semibold text-cyan-200 underline underline-offset-4 hover:text-white">
              NUPS
            </Link>
            , our Nexus Unified Portal System, covers the door, the register, staff, contracts and payouts.{" "}
            <Link to="/DCE" className="font-semibold text-cyan-200 underline underline-offset-4 hover:text-white">
              DCE
            </Link>{" "}
            follows a single sale from the signed agreement to the receipt and the closeout.
          </p>
          <p>
            NUPS has been used there in real venue workflows while we keep building and testing it. Some parts are live
            and some are still being proven, and we say which is which.
          </p>
        </Section>

        <Section where="Try it" title="Check it the way an owner would.">
          <p>
            Open the sample shift and ring a $30 Standard cover on a card. Door sales go up $30 and the cash drawer
            doesn’t move. Then mark Route B paid. The drawer drops $30 and sales stay put.
          </p>
          <p>If anything moves that you didn’t expect, tell me.</p>
          <Link to="/DCE#shift" className={SECONDARY}>
            Run a sample shift <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Section>

        <Section id="beyond-nightlife" where="Beyond nightlife" title="Hotels hand off shifts, too.">
          <p>
            So do arenas and restaurants. The rules change from place to place, and somebody still has to know who
            approved what.
          </p>
          <p>
            In August 2026 GlyphLock joined Oracle PartnerNetwork, and NUPS completed a read-only test in Oracle’s
            hospitality sandbox. We also applied to Oracle’s Simphony integration program. None of that is an endorsement
            or a certification from Oracle. It’s where we are, and I’d rather tell you that than round up.
          </p>
          <p>
            We build for music, commerce and the web on the same idea. A flyer can take a fan straight to the show. A
            receipt can take a manager straight to the agreement.
          </p>
        </Section>

        <Section where="The team" title="The people building it">
          <ul className="space-y-7">
            {TEAM.map(({ name, role, about }) => (
              <li key={name}>
                <h3 className="text-xl font-bold text-white">{name}</h3>
                <p className="text-base text-cyan-200">{role}</p>
                <p className="mt-2">{about}</p>
              </li>
            ))}
          </ul>
        </Section>

        <FounderReveal>
          <section className="border-t border-white/10 py-16 md:py-20">
            <h2 className="text-balance text-4xl font-black tracking-tight text-white md:text-5xl">
              Tell me about your hardest shift.
            </h2>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
              If you run a venue, pick the night that gave you the most trouble. We’ll walk through what happened and what
              the record should have shown.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/Contact" className={PRIMARY}>
                Contact Carlo <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link to="/NUPSLanding" className={SECONDARY}>
                Explore NUPS
              </Link>
              <Link to="/Partners" className={SECONDARY}>
                Partner with us
              </Link>
            </div>
          </section>
        </FounderReveal>
      </div>
    </article>
  );
}
