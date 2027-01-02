import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Code2,
  CreditCard,
  Landmark,
  ShieldCheck,
  Users,
} from "lucide-react";
import FounderReveal from "./FounderReveal";
import FounderEasterEggs from "./FounderEasterEggs";

const Section = ({ eyebrow, title, children }) => (
  <FounderReveal>
    <section className="group relative border-t border-white/10 py-14 md:py-20">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-px w-0 bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 transition-all duration-700 group-hover:w-full"
      />
      <div className="grid gap-8 md:grid-cols-[220px_minmax(0,1fr)] md:gap-14">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]"
            />
            {eyebrow}
          </p>
        </div>
        <div className="max-w-3xl">
          <h2 className="bg-gradient-to-br from-white via-white to-cyan-200 bg-clip-text text-3xl font-black tracking-tight text-transparent md:text-5xl">
            {title}
          </h2>
          <div className="mt-8 space-y-6 text-base leading-8 text-slate-300 md:text-lg md:leading-9">
            {children}
          </div>
        </div>
      </div>
    </section>
  </FounderReveal>
);

const PullQuote = ({ children }) => (
  <blockquote className="my-10 border-l-2 border-cyan-400/70 pl-6 text-2xl font-bold leading-snug text-white drop-shadow-[0_0_24px_rgba(34,211,238,0.25)] md:text-3xl">
    {children}
  </blockquote>
);

const partnerPaths = [
  {
    icon: Building2,
    label: "Venue operators",
    copy: "Evaluate clearly scoped NUPS modules in real workflows and measure the operational result.",
  },
  {
    icon: CreditCard,
    label: "Payment partners",
    copy: "Help build compliant, API-capable payment infrastructure for disclosed, difficult venue categories.",
  },
  {
    icon: Landmark,
    label: "Hospitality integrators",
    copy: "Accelerate enterprise validation without weakening security, accountability, or data ownership.",
  },
  {
    icon: Users,
    label: "Strategic investors",
    copy: "Bring experience in vertical SaaS, payments risk, hospitality, venue technology, or multi-location deployment.",
  },
  {
    icon: Code2,
    label: "Builders",
    copy: "Work on difficult environments with exact claims, measurable progress, and shared accountability.",
  },
];

export default function FounderStoryNarrative() {
  const [markClicks, setMarkClicks] = useState(0);
  const markUnlocked = markClicks >= 5;

  return (
    <article className="relative w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/70 shadow-[0_40px_120px_rgba(8,145,178,0.25)] backdrop-blur-xl">
      <FounderEasterEggs />
      <div
        aria-hidden="true"
        className="gradient-animate h-1 w-full bg-gradient-to-r from-cyan-400 via-violet-500 to-blue-500"
        style={{ backgroundSize: "200% 100%" }}
      />

      <header className="relative overflow-hidden px-6 py-16 md:px-12 md:py-24 lg:px-20">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 12% 8%, rgba(34,211,238,0.20), transparent 40%), radial-gradient(circle at 86% 0%, rgba(139,92,246,0.22), transparent 42%), radial-gradient(circle at 50% 120%, rgba(59,130,246,0.18), transparent 45%), linear-gradient(180deg, rgba(2,6,23,0.55), rgba(2,6,23,0.96))",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.35) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            maskImage: "radial-gradient(ellipse at 50% 0%, black 20%, transparent 72%)",
            WebkitMaskImage: "radial-gradient(ellipse at 50% 0%, black 20%, transparent 72%)",
          }}
        />
        <div
          aria-hidden="true"
          className="founder-orb pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="founder-orb pointer-events-none absolute -right-16 top-24 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl"
          style={{ animationDelay: "-5s" }}
        />
        <div
          aria-hidden="true"
          className="founder-scanline pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-cyan-400/10 to-transparent"
        />

        <div className="relative max-w-4xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMarkClicks((c) => Math.min(c + 1, 5))}
              aria-label="GlyphLock glyph mark"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/5 text-base text-cyan-300 transition hover:border-cyan-300/70 hover:text-cyan-100 active:scale-95"
            >
              <span className={markUnlocked ? "animate-pulse" : ""}>{"\u25C8"}</span>
            </button>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-cyan-300">
              BURGUNDY — The Founder Story
            </p>
          </div>
          <p className="mt-3 text-sm text-slate-400">
            Carlo René Earl — Founder of GlyphLock
          </p>
          <h1 className="mt-8 text-5xl font-black leading-[0.96] tracking-[-0.04em] text-white md:text-7xl lg:text-8xl">
            Carlo René Earl
            <br />
            <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
              Founder of GlyphLock
            </span>
          </h1>
          <p className="mt-8 max-w-3xl text-xl font-medium leading-8 text-slate-100 md:text-2xl md:leading-9">
            BURGUNDY is the title I gave the book of my life. This is the short
            version of it: where I started, the family I come from, the water,
            the music, the work, the choices, and the road that led to GlyphLock.
          </p>
          <p className="mt-8 max-w-3xl text-base leading-8 text-slate-400 md:text-lg">
            The book is built from my own questions, corrections, recollections
            and records. No scene was invented for it. This page follows that
            same rule.
          </p>

          {markUnlocked && (
            <p className="mt-8 max-w-3xl animate-fade-in rounded-xl border border-cyan-400/30 bg-cyan-400/[0.06] px-5 py-4 text-sm font-semibold text-cyan-100">
              Hidden layer: C Dash Lo is the name on the writing. Founder of GlyphLock is the title.
            </p>
          )}

          <nav aria-label="Founder story highlights" className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#beyond-nightlife"
              className="inline-flex min-h-12 items-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.35)] transition hover:from-cyan-300 hover:to-blue-400"
            >
              Why we build across industries
            </a>
            <Link
              to="/DCE#shift"
              className="inline-flex min-h-12 items-center gap-2 px-4 text-sm font-bold text-cyan-300 transition hover:text-cyan-100 hover:underline"
            >
              Try a shift <ArrowRight size={15} />
            </Link>
          </nav>
        </div>
      </header>

      <div className="px-6 md:px-12 lg:px-20">
        <Section eyebrow="Beginnings" title="Mesa, Arizona. December 1, 1985.">
          <p>
            I was born in Mesa, Arizona, and named after my grandfather. Before I
            could have told anyone the story myself, my family was already
            facing an operation for me: a tumor on my left shoulder, surgery at
            two years old.
          </p>
          <p>
            My mother is Gabriela. My father is Kelton Drew Earl. The family I
            ask to be remembered includes Marlo, Erica, Sasha, and my brother
            Dany. I have one brother. When the writing blurred the names, I
            brought it back to the actual people.
          </p>
          <p>
            I remember Dany being there in the clutch — the two of us sitting in
            the garage. I remember my mother&apos;s spirit being strong. In my
            own lyrics I wrote, &ldquo;my pops straight, he keep blessin
            me,&rdquo; and when a family song left my father out, I made sure he
            was put back in.
          </p>
          <PullQuote>
            A family tree is an easy request until the branches have to be right.
          </PullQuote>
        </Section>

        <Section eyebrow="The water" title="The fins.">
          <p>
            My father had the family in a beach house near Vilano Beach,
            Florida. I surfed there, sometimes alone. The board was an old
            funboard with fins that could be unscrewed. I wanted it to spin more
            freely, so I took the fins off.
          </p>
          <p>
            A larger swell came in — the end of fall, weather I remember as a
            nor&apos;easter or hurricane backlash. I went out on the altered
            board, reached for a leash that was not there, and got in trouble in
            the water.
          </p>
          <p>
            Rocky rescued me. Rocky was a local surfer and a friend of my
            brother&apos;s. He was not my brother, and my brother was not out
            there that day. I came out of the water because Rocky was there.
          </p>
          <PullQuote>
            Changing something you think you understand can remove a safeguard
            you have not yet had to rely on.
          </PullQuote>
        </Section>

        <Section eyebrow="From rock to rap" title="Fifth grade, a new city, a new sound.">
          <p>
            We moved from Florida in the fifth grade. My shorthand for that
            whole change is simple: from surfboard to snowboard, from rock to
            rap, from surfer to street.
          </p>
          <p>
            Across those childhood years there was P. T. Coe Elementary, then
            Maryvale, then North Las Vegas and Mojave High School. At P. T. Coe
            I was one of two white boys — Gilbert was the other — and I remember
            being bullied, chased, jumped, and fighting back. In North Las Vegas
            I was conspicuous again, among predominantly Black peers. There was
            ditching classes and there was juvenile detention, more than once.
          </p>
          <p>
            Rock gave way to rap. Music entered a life that was already moving.
          </p>
        </Section>

        <Section eyebrow="Sixteen, then nineteen" title="A shooting, a move, and a return.">
          <p>
            At sixteen, in North Las Vegas, I was shot in the face. I connected
            it to an affiliation I later called a fake version of the Gangster
            Disciples — I had been jumped into that group, and someone I
            identified as an actual Gangster Disciple shot me. The affiliation
            and motive are my understanding of the attack. What I have stated
            plainly is the injury, my age, and where it happened.
          </p>
          <p>
            My parents separated during those years. My mother wanted me sent to
            Florida to live with my brother, and around sixteen I went to St.
            Augustine. That move changed me. I returned to Las Vegas at nineteen
            and found that people who had once bullied me treated me with
            respect.
          </p>
          <p>
            My brother belongs to that part of the story. The family decision
            sent me to live with him, and in my own lyrics I gave him credit:
            &ldquo;from u I learned the most.&rdquo;
          </p>
        </Section>

        <Section eyebrow="C Dash Lo" title="The music is part of my history.">
          <p>
            C Dash Lo is the name on the writing. So are C-Low, Skinny Lo Jones,
            and later Big Glyphard. Those names belong to the music. They are
            part of who I have been, not the title I carry at GlyphLock.
          </p>
          <p>
            The notebook was called skinnylojones&apos;s notebook. My verses ran
            long and carried into the middle of the next thought. I wrote,
            &ldquo;I don&apos;t count 16s so my verses tend to drag a lil.&rdquo;
            I wrote, &ldquo;Don&apos;t ever ever ever render emotions
            obsolete.&rdquo; I thanked my parents, recalled leaving school at
            sixteen, and gave my brother credit in the same song.
          </p>
          <PullQuote>
            &ldquo;I&apos;m in love with this music.&rdquo; That shit vibrates my
            soul.
          </PullQuote>
          <p>
            I studied the practical parts of making things at Scottsdale
            Community College: recording and audio engineering, turntablism, and
            graphic design. My wider work included editing, printing, web work,
            and technical support. The tools changed. The demand for a
            recognizable voice stayed.
          </p>
        </Section>

        <Section eyebrow="The work" title="Venues, stations, and everything in between.">
          <p>
            Across the years I worked around Dream Palace, Skin Cabaret, Bones
            Cabaret, Eves Tease, Jaguars, Candy Store, Dirty&apos;s,
            Christie&apos;s, and Monarch. The work crossed DJing, promotions,
            security, and the door. I knew more than one station in the same
            kind of business.
          </p>
          <p>
            At Dream Palace the work expanded through lighting, web development,
            cameras, software, and recruiting entertainers. A person looking at
            the booth might see the DJ. A person calling about the register
            might see technical support. An owner might ask about the website.
            I increasingly wanted the whole set of responsibilities counted when
            people discussed what I was being paid.
          </p>
          <p>
            Before the venue system had its full shape, my mother Gabriela and
            my Uncle David designed a Sound Energy Therapy Table. I made beats
            and worked on an application and bilateral instrumentals, and David
            and SEP paid me a thousand dollars for that work. Family, music,
            software, and paid work met there at a small, specific scale.
          </p>
          <p>
            The work of explaining what I did became another task on top of the
            work I wanted paid: hours worked, software development, purchases,
            and showing up were different things and needed different words.
          </p>
          <PullQuote>
            All right, I told you to make something that could generate revenue
            by today. Where are we at?
          </PullQuote>
        </Section>

        <Section eyebrow="My family" title="Stanley, Lily, Abigail — and the people around them.">
          <p>
            I met Angel Rose Sticka in Las Vegas. She became my wife. I am the
            father of three children: Stanley, Lily, and Abigail.
          </p>
          <p>
            Stanley is my &ldquo;unbiological son,&rdquo; in my own phrase. I
            made a pact never to abandon him and never to take my anger toward
            Angel out on him. The disagreement between the adults belonged to
            the adults. I followed his football through changing positions and
            missing players, and in November I got to say the simplest thing
            there was: &ldquo;Stanley won the Turkey trot.&rdquo;
          </p>
          <p>
            Abigail is also called Abby. In a photograph I sent on December 5 I
            wrote, &ldquo;My girls remember this,&rdquo; and gave the names:
            Abigail, Lily, KK, Coco, and Mila. Lily and Coco could fight, but
            they needed each other. Mila looked out for Abby.
          </p>
          <p>
            In the summer of 2026 I helped Angel move into a new apartment —
            nine hours, two flights of stairs, hired help out of my pocket. I
            put the labor beside the complaint that I never received a
            thank-you. Later that same month I said that Angel and I were on
            good terms. Each message had its own date.
          </p>
        </Section>

        <Section eyebrow="Choices" title="July 2016, and what I said after.">
          <p>
            My account of 2016 begins inside my family: Angel left for three
            days and I remained with Stanley. What followed involved police and
            a domestic-violence case. I believed Angel, my mother Gabriela, and
            my sister Sasha had set me up. That is my account and my belief
            about their involvement.
          </p>
          <p>
            I reported five years of felony probation and two years of TASC
            supervision with drug testing. In July of that year I spent ten days
            in Tent City with no work assignment, outside. Horrible.
          </p>
          <p>
            In an exchange preserved in March 2026, while describing myself as a
            creator, inventor, problem solver, and hard worker, I also said I
            could not function that well without meth or Xanax. I said I was
            working on it, and that I was being honest. Both statements belong
            in the account.
          </p>
          <p>
            On December 1, 2026, I turned forty-one. That day I wrote that I
            have to make a change, and that it means not repeating the same dumb
            things I&apos;ve done all these past years. The book does not
            pretend that change is finished. It records the decision.
          </p>
          <PullQuote>I have to make a change.</PullQuote>
        </Section>

        <Section eyebrow="GlyphLock" title="The path into building GlyphLock.">
          <p>
            GlyphLock began in May 2025 with a conversation in Arizona about
            camouflage — how a pattern can hide something in plain sight. Collin
            Vanderginst and I were talking, and the conversation turned toward
            what an image could contain: identity, links, or a record of where
            the image came from.
          </p>
          <p>
            The early work looked like image technology. The deeper idea was
            continuity: context should remain bound to the thing it describes.
            GlyphLock&apos;s image experiments and its operational software grew
            around related concerns — identity, intent, action, and evidence,
            connected through time.
          </p>
          <p>
            The venue gave those concerns ordinary physical objects. An
            identification card at the door. A contract on paper or a tablet. A
            payment with a terminal reference. Someone working a shift, someone
            approving an action, someone needing a report at the end of the
            night that could explain the money. NUPS — the Nexus Unified Portal
            System — was built to connect them, and Dream Palace in Tempe became
            the first live venue use case and the most demanding classroom the
            product could have chosen.
          </p>
          <p>
            Much of that work lived inside small unfinished jobs: get this
            device to respond, get this page to load, get this person through
            this task. Door staff needed a simpler view. Managers needed
            different permissions. Tips had to remain separate from cash and
            card sales. A night that started before midnight still needed to
            stay together after the calendar changed.
          </p>
          <PullQuote>Publish after verification.</PullQuote>
          <p>
            That is how I expect the work to be handled, and how I try to
            describe it: by the gate actually passed, not the gate we hope comes
            next.
          </p>
        </Section>

        <div id="beyond-nightlife" className="scroll-mt-32">
          <Section eyebrow="Why more than one vertical" title="AI changed the price of a first draft.">
            <p>
              I can describe an idea to an AI coding assistant and try a rough version while the problem is still fresh in my head. People call that vibe coding. I use it because I want the person who asked for a change to put their hands on it and tell me where I missed.
            </p>
            <p>
              That speed is available to the next developer, too. If my whole business depended on one screen for one industry, someone could build a lookalike before I finished my next shift. That’s why I believe GlyphLock needs more than one vertical.
            </p>
            <p>
              Take the door register. A $30 cover paid by card changes sales. It leaves the cash drawer alone. A driver payout changes the cash in the drawer. It leaves cover sales alone. The quickest way to tell whether the software understands the business is to try both and count the cash.
            </p>
            <div className="my-8 border-l-2 border-cyan-400/70 bg-cyan-400/[0.06] p-5 md:p-7">
              <p className="text-sm font-semibold uppercase tracking-[.16em] text-cyan-300">Try the owner’s test</p>
              <p className="mt-3 text-base leading-7 text-white">Ring a $30 card cover in the sample shift. Mark Route B paid. Door sales should rise by $30 and expected cash should fall by $30. Then open Review.</p>
              <Link to="/DCE#shift" className="mt-4 inline-flex items-center gap-2 font-bold text-cyan-300 transition hover:text-cyan-100 hover:underline">
                Run the example <ArrowRight size={16} />
              </Link>
            </div>
            <p>
              As C Dash Lo, I know what a bad handoff sounds like. A DJ cues the next track while the one on the floor is still playing. If a tab change cuts the sound, everybody notices. At the door, a lost agreement might take weeks to surface. Both jobs made me care about what survives the switch from one task to another.
            </p>
            <p>
              So we take the parts that hold up and use them again. An interactive flyer can connect a fan to a show. A receipt can connect a manager to an agreement. The link is the easy part. Deciding who can open it, what they should see and how they can fix a mistake takes time with the people who will actually use it.
            </p>
            <p>
              That’s the work I want GlyphLock to keep doing across venue operations, commerce, interactive media, music and web development. AI helps us get to the first test faster. The person working the shift gets the final say on whether we solved their problem.
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-base font-semibold text-cyan-300">
              <Link to="/About#industries" className="inline-flex min-h-11 items-center gap-2 transition hover:text-cyan-100 hover:underline">
                Explore our work <ArrowRight size={16} />
              </Link>
              <Link to="/Roadmap" className="inline-flex min-h-11 items-center gap-2 transition hover:text-cyan-100 hover:underline">
                Follow the roadmap <ArrowRight size={16} />
              </Link>
            </div>
          </Section>
        </div>

        <Section eyebrow="The people" title="The team was built around the work.">
          <p>GlyphLock is founder-led, but it is not a one-person mythology.</p>
          <div className="grid gap-4 pt-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition duration-500 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-white/[0.06] hover:shadow-[0_0_40px_rgba(34,211,238,0.15)]">
              <h3 className="text-lg font-bold text-white">
                Carlo René Earl — Founder of GlyphLock
              </h3>
              <p className="mt-3">
                I direct the product vision, system architecture,
                intellectual-property strategy, partner development, and
                commercialization. My advantage is not a conventional résumé.
                It is the combination of venue operations, music, security,
                design, hardware, software, and firsthand exposure to the cost
                of fragmented evidence.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition duration-500 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-white/[0.06] hover:shadow-[0_0_40px_rgba(34,211,238,0.15)]">
              <h3 className="text-lg font-bold text-white">
                Collin Vanderginst — Chief Technology Officer
              </h3>
              <p className="mt-3">
                Collin was present at the camouflage conversation that helped
                trigger the original carrier question. He brings practical
                experience across hardware, networking, surveillance, and
                distributed security operations, including field work
                supporting accounts across Arizona. He helps keep the
                architecture connected to the physical environments where it
                must function.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition duration-500 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-white/[0.06] hover:shadow-[0_0_40px_rgba(34,211,238,0.15)]">
              <h3 className="text-lg font-bold text-white">
                Jacub Lough — Chief Security Officer and Chief Financial Officer
              </h3>
              <p className="mt-3">
                Jacub brings the operator's discipline of finance, security,
                risk, and commercialization. His experience building and running
                the IceVault88 jewelry business gives him a direct understanding
                of inventory value, trust, customer relationships, loss
                prevention, and the difference between an impressive idea and a
                business that must account for every dollar.
              </p>
            </div>
          </div>
          <p>
            We do not need to have identical backgrounds. We need to cover the
            distance between invention and dependable operation.
          </p>
        </Section>

        <Section eyebrow="The enterprise path" title="What it takes to go beyond one venue.">
          <p>
            On August 19, 2026, GlyphLock's Oracle PartnerNetwork membership was
            approved and activated. On August 25, Oracle separately approved and
            activated GlyphLock's Cloud Services / Oracle Cloud Marketplace program
            enrollment. NUPS has also reached response-validated status in the OHIP
            Partner Sandbox, and GlyphLock submitted its formal Simphony Integration
            Partner Program request for Oracle review.
          </p>
          <div className="my-8 flex gap-4 rounded-2xl border border-amber-300/25 bg-amber-400/[0.06] p-6 text-amber-50">
            <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-amber-300" />
            <p className="leading-7">
              These are meaningful, documented milestones. They are not an Oracle
              endorsement, a published NUPS Marketplace listing, production OPERA
              access, completed Simphony Solution Validation, or certification.
            </p>
          </div>
          <p>
            The next gates are clear: confirm Marketplace publisher status, prepare
            the NUPS listing, complete Oracle-controlled Simphony onboarding and
            Solution Validation if the request is approved, secure the right OPERA
            Cloud customer environment, and prove the authorized production path
            safely at enterprise scale.
          </p>
          <p>
            That is how GlyphLock will describe progress: by the gate actually
            passed, not the gate we hope comes next.
          </p>
          <PullQuote>
            Credibility is not created by making the biggest possible claim. It
            is created when each claim survives inspection.
          </PullQuote>
        </Section>

        <Section eyebrow="The covenant" title="The system must hold us accountable first.">
          <p>
            The Master Covenant is not a substitute for product execution, legal
            review, or commercial proof. It is the operating discipline beneath
            the company.
          </p>
          <PullQuote>
            No claim should outrun its evidence. No action should be separated
            from its authority. No creator, operator, customer, or partner
            should have to surrender the truth in order to participate.
          </PullQuote>
          <p>That rule applies to the technology and to us.</p>
          <p>
            It means disclosing the real merchant category instead of disguising
            risk. It means separating the software provider from the merchant of
            record. It means distinguishing a roadmap from a release, a partner
            membership from a validated integration, and a live use case from
            repeatable scale.
          </p>
        </Section>

        <Section eyebrow="Why join now" title="The work is ready to be examined, tested, and shaped.">
          <p>
            GlyphLock is at the stage where the right partners can still shape
            the deployment model, integration priorities, and path to
            market—but the work is far enough along to be tested against
            reality.
          </p>
          <div className="grid gap-4 pt-3 md:grid-cols-2">
            {partnerPaths.map(({ icon: Icon, label, copy }) => (
              <div
                key={label}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition duration-500 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-white/[0.06] hover:shadow-[0_0_40px_rgba(34,211,238,0.15)]"
              >
                <Icon className="h-5 w-5 text-cyan-300" />
                <h3 className="mt-4 text-base font-bold text-white">{label}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{copy}</p>
              </div>
            ))}
          </div>
          <p>
            We are not asking anyone to invest in pain, personality, or a
            dramatic founder story.
          </p>
          <p>We are asking them to examine the advantage the story produced:</p>
          <PullQuote>
            a founder with uncommon access to the problem, a working platform
            born inside the market, an unforgiving first use case, an enterprise
            integration path, and a system designed around a need that does not
            disappear when the industry changes.
          </PullQuote>
        </Section>

        <FounderReveal>
          <section className="border-t border-white/10 py-16 md:py-24">
            <div className="max-w-4xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]"
                />
                The next chapter
              </p>
              <h2 className="mt-5 bg-gradient-to-br from-white via-white to-cyan-200 bg-clip-text text-4xl font-black tracking-tight text-transparent md:text-6xl">
                The next chapter is scale.
              </h2>
              <div className="mt-8 max-w-3xl space-y-6 text-base leading-8 text-slate-300 md:text-lg md:leading-9">
                <p>
                  For most of my life, I measured progress by what I could survive.
                </p>
                <p className="text-2xl font-black text-white drop-shadow-[0_0_24px_rgba(34,211,238,0.25)]">
                  Survival is not the standard anymore.
                </p>
                <p>
                  The standard is whether GlyphLock can make a venue safer to
                  operate, easier to reconcile, harder to dispute, and more
                  valuable over time. Whether NUPS can move from one live
                  environment to a repeatable deployment. Whether our integrations
                  can pass external validation. Whether our partners can earn
                  money because the system creates trust instead of merely
                  promising it.
                </p>
                <p>
                  I do not need the world to believe every future version of
                  GlyphLock today. I need the right people to look closely at what
                  has already been built, understand why this team could see it,
                  and help prove what comes next.
                </p>
                <p className="pt-4 text-2xl font-black leading-snug text-white md:text-3xl">
                  This is not a résumé.
                  <br />
                  It is the record of how experience became architecture.
                </p>
                <p>And this is the invitation to build the next chapter with us.</p>
              </div>

              <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  to="/NUPSReport"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3.5 font-bold text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.35)] transition hover:from-cyan-300 hover:to-blue-400"
                >
                  Review the NUPS evidence
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/partners"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3.5 font-bold text-white transition hover:border-cyan-400/50 hover:bg-white/[0.08]"
                >
                  Explore a founding partnership
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-bold text-cyan-300 transition hover:bg-cyan-400/10 hover:text-cyan-100"
                >
                  Contact Carlo
                </Link>
              </div>
            </div>
          </section>
        </FounderReveal>
      </div>
    </article>
  );
}