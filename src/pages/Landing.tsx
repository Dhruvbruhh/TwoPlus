import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useAuth } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { TwoPlusMark } from "@/components/ui/twoplus-mark";
import { PLATES } from "@/components/landing/plates";
import { DemoRequest } from "./marketing-demo-request";
import "./landing-bar.css";

gsap.registerPlugin(ScrollTrigger);

const APK_URL = "https://github.com/Dhruvbruhh/TwoPlus/releases/download/v1.0.2/twoplus-1.0.2.apk";
const RELEASE_URL = "https://github.com/Dhruvbruhh/TwoPlus/releases/tag/v1.0.2";
const BAR_KG = 20;
const YEAR = new Date().getFullYear();
const EXPO = "expo.out";

// One plate per feature, heaviest first, the way a bar is loaded.
const STEPS = [
  { word: "Check in", line: "Search a name, phone or member code and tap once. The desk knows who is inside." },
  { word: "Renew", line: "Same plan by default, and the new end date is on screen before you tap." },
  { word: "Collect", line: "Record UPI, cash, card or bank. A second tap cannot record the same payment twice." },
  { word: "Classes", line: "Coaches see who booked and mark who came, from the floor." },
  { word: "Close", line: "Count the cash in the drawer and see the difference before you lock the day." },
  { word: "Chat", line: "Announcements, a general channel and a staff room. Members never see the staff room." },
] as const;

const TOTAL_KG = BAR_KG + 2 * PLATES.reduce((s, kg) => s + kg, 0);

const ROLES = [
  {
    who: "Owner",
    sees: "Everything: members, money, plans, classes, close the day, chat and staff.",
    src: "/landing/owner-gym.webp",
    screen: "The Gym tab: today's check-ins and money in",
  },
  {
    who: "Manager",
    sees: "The same as the owner, including money and plans.",
    src: "/landing/owner-close-day.webp",
    screen: "Close the day, with totals by method",
  },
  {
    who: "Front desk",
    sees: "Members, check-in, renewals, classes and chat. No money totals.",
    src: "/landing/owner-members.webp",
    screen: "Members, with Expired, Dues and Ending filters",
  },
  {
    who: "Coach",
    sees: "Their classes and members, attendance and chat. No payments.",
    src: "/landing/coach-classes.webp",
    screen: "Classes, and who came",
  },
  {
    who: "Finance",
    sees: "Money, expenses and the day's close. Not the desk.",
    src: "/landing/owner-money.webp",
    screen: "Money: payments by method",
  },
  {
    who: "Member",
    sees: "Their workouts, meals, classes, dues and gym chat. Never the staff room.",
    src: "/landing/member-chat.webp",
    screen: "Gym chat, #general",
  },
];

const QUESTIONS = [
  {
    q: "Is it one app for staff and members?",
    a: "Yes. Everyone installs the same TwoPlus app and sees what their role allows. The database enforces the role, not the screen, so a coach cannot open a payment by guessing a link.",
  },
  {
    q: "Does it take online payments?",
    a: "Not yet. TwoPlus records the money you actually collect, by cash, UPI, card or bank transfer, and keeps dues visible until they are settled. Nothing pretends to charge a card.",
  },
  {
    q: "Do I have to move my existing records?",
    a: "No. Import your member list from a spreadsheet: name, phone, plan and join date. Past payments can go in as opening balances, so the numbers are right from day one.",
  },
  {
    q: "Is there an iPhone app?",
    a: "Not yet. Android is ready to install today. On an iPhone, members and staff can sign in on the web at twoplus.fit.",
  },
  {
    q: "What happens to my data if I leave?",
    a: "It is yours. Every record exports as a spreadsheet, and deleting the workspace removes the rows from the database rather than hiding them.",
  },
];

function reduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Letters({ text }: { text: string }) {
  return (
    <>
      {[...text].map((ch, j) => (
        <span key={j} className="bb-l" aria-hidden="true">
          {ch === " " ? "\u00a0" : ch}
        </span>
      ))}
    </>
  );
}

export default function Landing() {
  const { session, loading } = useAuth();

  // Weighted scroll for the whole page, driven by GSAP's ticker so ScrollTrigger stays in step.
  useEffect(() => {
    if (loading || reduced()) return;
    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    const onAnchor = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href")!;
      const el = id === "#top" ? 0 : document.querySelector<HTMLElement>(id);
      if (el === null) return;
      e.preventDefault();
      lenis.scrollTo(el, { duration: 1.4 });
    };
    document.addEventListener("click", onAnchor);
    return () => {
      document.removeEventListener("click", onAnchor);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [loading]);

  if (loading) return <div className="bb-splash">TwoPlus</div>;
  // Signed-in owners belong in the product; a demo visitor stays on the pitch.
  if (session && !isDemo()) return <Navigate to="/home" replace />;
  return (
    <div className="bb" id="top">
      <a className="bb-skip" href="#main">
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Load />
        <Roles />
        <Download />
        <Questions />
        <Talk />
      </main>
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className="bb-nav">
      <a href="#top" className="bb-brand" aria-label="TwoPlus, back to top">
        <TwoPlusMark size={26} />
        TwoPlus
      </a>
      <nav aria-label="Main" className="bb-nav-links">
        <a href="#roles">Who sees what</a>
        <a href="#questions">Questions</a>
        <a href="/login">Sign in</a>
        <a className="bb-btn bb-btn--small" href="#download">
          Get the app
        </a>
      </nav>
    </header>
  );
}

/** The pinned barbell: one plate pair per feature, scrubbed by scroll. */
function Load() {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const kg = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = stage.current;
    const el = canvas.current;
    if (!root || !el) return;
    const still = reduced();
    let bar: { setProgress(p: number): void; dispose(): void } | null = null;
    let latest = still ? 1 : 0;
    let cancelled = false;
    // Three.js loads after first paint, so the words are readable at once.
    void import("@/components/landing/barbell")
      .then(({ createBarbell }) => {
        if (cancelled) return;
        bar = createBarbell(el, { reduced: still });
        bar.setProgress(latest);
        root.dataset.gl = "on";
        ScrollTrigger.refresh();
      })
      .catch(() => {
        root.dataset.gl = "off";
      });

    const showKg = (loaded: number) => {
      if (kg.current) kg.current.textContent = String(BAR_KG + 2 * PLATES.slice(0, loaded).reduce((s, n) => s + n, 0));
    };

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      root.dataset.motion = "on";
      // Page load: the headline rises in, word by word, then the rest follows.
      const intro = gsap.timeline({ defaults: { ease: EXPO } });
      intro
        .from(".bb-h1 .bb-wl", { yPercent: 110, duration: 1.3, stagger: 0.09, delay: 0.15 })
        .from(".bb-open .bb-lead, .bb-open .bb-actions, .bb-open .bb-hint", { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08 }, 0.6)
        .from(".bb-nav > *", { y: -16, autoAlpha: 0, duration: 0.9, stagger: 0.06 }, 0.7)
        .from(".bb-meter", { autoAlpha: 0, duration: 0.8 }, 1);

      const words = gsap.utils.toArray<HTMLElement>(".bb-word", root);
      const lines = gsap.utils.toArray<HTMLElement>(".bb-line", root);
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: () => `+=${window.innerHeight * (STEPS.length + 2)}`,
          pin: true,
          scrub: 0.8,
          onUpdate: (st) => {
            // The first stretch clears the opening line; plates load after it.
            latest = gsap.utils.clamp(0, 1, (st.progress - 0.1) / 0.8);
            bar?.setProgress(latest);
            showKg(Math.floor(latest * STEPS.length + 0.02));
          },
        },
      });
      tl.to(".bb-open", { autoAlpha: 0, yPercent: -18, duration: 0.8 }, 0.3);
      const last = words.length - 1;
      words.forEach((word, i) => {
        const at = 1.2 + i * 1.6;
        const letters = word.querySelectorAll(".bb-l");
        tl.set(word, { autoAlpha: 1 }, at);
        tl.fromTo(
          letters,
          { opacity: 0, yPercent: 35, filter: "blur(18px)" },
          { opacity: 1, yPercent: 0, filter: "blur(0px)", stagger: 0.05, duration: 0.5, ease: "power3.out" },
          at,
        );
        tl.fromTo(lines[i], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "power3.out" }, at + 0.25);
        const out = i < last ? at + 1.25 : 1.2 + STEPS.length * 1.6 - 0.35;
        tl.to(letters, { opacity: 0, filter: "blur(18px)", yPercent: -25, stagger: 0.03, duration: 0.3, ease: "power2.in" }, out);
        tl.to(lines[i], { autoAlpha: 0, duration: 0.25 }, out + 0.05);
        tl.set(word, { autoAlpha: 0 }, out + 0.35);
      });
      const end = 1.2 + STEPS.length * 1.6;
      tl.fromTo(".bb-done .bb-wl", { yPercent: 110 }, { yPercent: 0, stagger: 0.08, duration: 0.6, ease: "power3.out" }, end);
      tl.set(".bb-done", { autoAlpha: 1 }, end);
      tl.to({}, { duration: 0.8 });
      return () => {
        delete root.dataset.motion;
      };
    });
    mm.add("(prefers-reduced-motion: reduce)", () => {
      showKg(STEPS.length);
    });

    return () => {
      cancelled = true;
      mm.revert();
      bar?.dispose();
    };
  }, []);

  return (
    <section ref={stage} className="bb-stage" aria-labelledby="bb-title">
      <div className="bb-words" aria-hidden="true">
        {STEPS.map((s) => (
          <p key={s.word} className="bb-word">
            <Letters text={s.word} />
          </p>
        ))}
      </div>
      <canvas ref={canvas} className="bb-canvas" aria-hidden="true" />
      <div className="bb-open">
        <h1 id="bb-title" className="bb-h1">
          <span className="bb-wm">
            <span className="bb-wl">Load the</span>
          </span>{" "}
          <span className="bb-wm">
            <span className="bb-wl">whole gym.</span>
          </span>
        </h1>
        <p className="bb-lead">
          Check-ins, renewals, dues, classes, the day's close and gym chat, in one app for owners, coaches, the front desk
          and members. Built for independent gyms in India.
        </p>
        <div className="bb-actions">
          <a className="bb-btn" href="#download">
            Get the Android app
          </a>
          <a className="bb-btn bb-btn--ghost" href="/demo?role=owner">
            Try the live demo
          </a>
        </div>
        <p className="bb-hint" aria-hidden="true">
          Scroll to load the bar
        </p>
      </div>

      <ol className="bb-lines" aria-label="What TwoPlus does">
        {STEPS.map((s, i) => (
          <li key={s.word} className="bb-line">
            <h2 className="bb-line-title">{s.word}</h2>
            <span className="bb-line-kg">{PLATES[i]} kg plate</span>
            <p>{s.line}</p>
          </li>
        ))}
      </ol>

      <p className="bb-done">
        <span className="bb-wm">
          <span className="bb-wl bb-done-kg">{TOTAL_KG} kg.</span>
        </span>
        <span className="bb-wm">
          <span className="bb-wl">The whole gym,</span>
        </span>
        <span className="bb-wm">
          <span className="bb-wl">on one phone.</span>
        </span>
      </p>

      <div className="bb-meter" aria-hidden="true">
        <span ref={kg}>{BAR_KG}</span> kg on the bar
      </div>
    </section>
  );
}

/** Pick a role and the phone shows that role's real screen. */
function Roles() {
  const [pick, setPick] = useState(0);
  const role = ROLES[pick];
  return (
    <section className="bb-section bb-roles" id="roles" aria-labelledby="bb-roles-title">
      <div className="bb-wrap bb-roles-grid">
        <div className="bb-roles-copy">
          <h2 id="bb-roles-title" className="bb-h2">
            One app. Everyone sees their part.
          </h2>
          <p className="bb-body">
            The database decides who sees what, so hiding a button is never the only lock. Pick a role to see its
            screen.
          </p>
          <div className="bb-role-pick" role="group" aria-label="Roles">
            {ROLES.map((r, i) => (
              <button
                key={r.who}
                type="button"
                className="bb-role"
                aria-pressed={i === pick}
                onClick={() => setPick(i)}
              >
                {r.who}
              </button>
            ))}
          </div>
          <p className="bb-role-sees" aria-live="polite">
            <strong>{role.who}.</strong> {role.sees}
          </p>
        </div>
        <figure className="bb-phone-frame">
          <div className="bb-phone-screen">
            {ROLES.map((r, i) => (
              <img
                key={r.src}
                src={r.src}
                alt={i === pick ? `${r.screen}, in the TwoPlus app` : ""}
                aria-hidden={i !== pick}
                className={i === pick ? "is-on" : undefined}
                width={300}
                height={650}
                loading="lazy"
                decoding="async"
              />
            ))}
          </div>
          <figcaption>{role.screen}</figcaption>
        </figure>
      </div>
    </section>
  );
}

function Download() {
  return (
    <section className="bb-section bb-download" id="download" aria-labelledby="bb-dl-title">
      <div className="bb-wrap bb-dl-grid">
        <h2 id="bb-dl-title" className="bb-giant">
          Get TwoPlus.
        </h2>
        <div className="bb-dl-copy">
          <p className="bb-body">
            Android, version 1.0.2, 118 MB. Install it, sign in, and the app opens on what your role needs. Owners
            without a gym can set one up from the app.
          </p>
          <div className="bb-actions">
            <a className="bb-btn" href={APK_URL}>
              Download for Android
            </a>
            <a className="bb-btn bb-btn--ghost" href={RELEASE_URL}>
              Release notes
            </a>
          </div>
          <p className="bb-fine">
            Android asks once to allow installs from your browser. iPhone app: not yet; sign in on the web at
            twoplus.fit for now.
          </p>
        </div>
        <img
          className="bb-dl-phone"
          src="/landing/owner-member.webp"
          alt="One member's screen in the TwoPlus app: call, WhatsApp, renew and collect"
          width={300}
          height={650}
          loading="lazy"
          decoding="async"
        />
      </div>
    </section>
  );
}

function Questions() {
  return (
    <section className="bb-section" id="questions" aria-labelledby="bb-q-title">
      <div className="bb-wrap bb-split">
        <h2 id="bb-q-title" className="bb-h2">
          Straight answers.
        </h2>
        <div className="bb-faq">
          {QUESTIONS.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Talk() {
  return (
    <section className="bb-section" id="talk" aria-labelledby="bb-talk-title">
      <div className="bb-wrap bb-split">
        <div>
          <h2 id="bb-talk-title" className="bb-h2">
            Want a walkthrough?
          </h2>
          <p className="bb-body">
            Leave a number and we will call to set it up with your own plans and prices. About 20 minutes, and we help
            import your member list.
          </p>
        </div>
        <div className="bb-form">
          <DemoRequest />
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bb-footer">
      <p className="bb-footer-word" aria-hidden="true">
        TwoPlus
      </p>
      <div className="bb-wrap bb-footer-row">
        <span>Gym management for independent gyms in India.</span>
        <nav aria-label="Footer">
          <a href="/login">Sign in</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/delete-account">Delete account</a>
        </nav>
      </div>
      <p className="bb-wrap bb-copy">
        © {YEAR} TwoPlus. Member app 3D model: BodyParts3D, © DBCLS, CC BY 4.0.
      </p>
    </footer>
  );
}
