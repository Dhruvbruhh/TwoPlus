import { useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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

const SCREENS = [
  { src: "/landing/owner-gym.webp", title: "The day", body: "Check-ins, who is inside and what came in today." },
  { src: "/landing/owner-member.webp", title: "One member", body: "Call, WhatsApp, renew and collect from one screen." },
  { src: "/landing/owner-close-day.webp", title: "Close the day", body: "Totals by method from the database, not a guess." },
  { src: "/landing/coach-classes.webp", title: "Coach", body: "Rosters and attendance for the classes they lead." },
  { src: "/landing/member-chat.webp", title: "Gym chat", body: "Members and staff in one place, per gym." },
];

const ROLES = [
  { who: "Owner", sees: "Everything: members, money, plans, classes, close the day, chat, staff." },
  { who: "Manager", sees: "The same as the owner, including money and plans." },
  { who: "Front desk", sees: "Members, check-in, renewals, classes and chat. No money totals." },
  { who: "Coach", sees: "Their classes and members, attendance and chat. No payments." },
  { who: "Finance", sees: "Money, expenses and the day's close. Not the desk." },
  { who: "Member", sees: "Their workouts, meals, classes, dues and gym chat. Never the staff room." },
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

export default function Landing() {
  const { session, loading } = useAuth();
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
        <Screens />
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
        <a href="#screens">Screens</a>
        <a href="#roles">Who sees what</a>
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
    let bar: { setProgress(p: number): void; dispose(): void } | null = null;
    let cancelled = false;
    // Three.js loads only here, after first paint, so the words are readable at once.
    void import("@/components/landing/barbell")
      .then(({ createBarbell }) => {
        if (cancelled) return;
        bar = createBarbell(el);
        root.dataset.gl = "on";
        bar.setProgress(reduced() ? 1 : 0);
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
      const words = gsap.utils.toArray<HTMLElement>(".bb-step", root);
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: () => `+=${window.innerHeight * (STEPS.length + 1.5)}`,
          pin: true,
          scrub: 0.6,
          onUpdate: (st) => {
            // The first stretch is the opening line; plates load after it.
            const p = gsap.utils.clamp(0, 1, (st.progress - 0.12) / 0.76);
            bar?.setProgress(p);
            showKg(Math.floor(p * STEPS.length + 0.02));
          },
        },
      });
      tl.to(".bb-open", { autoAlpha: 0, y: -40, duration: 1 }, 0.4);
      words.forEach((step, i) => {
        const at = 1.2 + i * 1.6;
        const letters = step.querySelectorAll(".bb-l");
        tl.fromTo(step, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, at);
        tl.fromTo(letters, { opacity: 0, filter: "blur(14px)" }, { opacity: 1, filter: "blur(0px)", stagger: 0.06, duration: 0.5 }, at);
        tl.fromTo(step.querySelector(".bb-step-line"), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.4 }, at + 0.3);
        if (i < words.length - 1) tl.to(step, { autoAlpha: 0, duration: 0.3 }, at + 1.3);
      });
      const end = 1.2 + STEPS.length * 1.6;
      tl.to(words[words.length - 1], { autoAlpha: 0, duration: 0.3 }, end - 0.2);
      tl.fromTo(".bb-done", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.6 }, end);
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
      <canvas ref={canvas} className="bb-canvas" aria-hidden="true" />
      <div className="bb-open">
        <h1 id="bb-title" className="bb-h1">
          Load the whole gym.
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

      <ol className="bb-steps" aria-label="What TwoPlus does">
        {STEPS.map((s, i) => (
          <li key={s.word} className="bb-step">
            <span className="bb-step-kg">{PLATES[i]} kg</span>
            <h2 className="bb-word" aria-label={s.word}>
              {[...s.word].map((ch, j) => (
                <span key={j} className="bb-l" aria-hidden="true">
                  {ch === " " ? "\u00a0" : ch}
                </span>
              ))}
            </h2>
            <p className="bb-step-line">{s.line}</p>
          </li>
        ))}
      </ol>

      <p className="bb-done">
        <strong>{TOTAL_KG} kg.</strong> The whole gym, on one phone.
      </p>

      <div className="bb-meter" aria-hidden="true">
        <span ref={kg}>{BAR_KG}</span> kg on the bar
      </div>
    </section>
  );
}

function Screens() {
  return (
    <section className="bb-section" id="screens" aria-labelledby="bb-screens-title">
      <div className="bb-wrap">
        <h2 id="bb-screens-title" className="bb-h2">
          Real screens, not mockups.
        </h2>
        <p className="bb-body">From version 1.0.2, running the sample gym on a phone.</p>
      </div>
      <ul className="bb-shots" aria-label="App screens">
        {SCREENS.map((s) => (
          <li key={s.src}>
            <img src={s.src} alt={`${s.title} screen in the TwoPlus app`} width={300} height={650} loading="lazy" decoding="async" />
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Roles() {
  return (
    <section className="bb-section" id="roles" aria-labelledby="bb-roles-title">
      <div className="bb-wrap bb-split">
        <div>
          <h2 id="bb-roles-title" className="bb-h2">
            One app. Everyone sees their part.
          </h2>
          <p className="bb-body">
            The database decides who sees what, so hiding a button is never the only lock. Change a role and it applies
            on the next screen.
          </p>
        </div>
        <dl className="bb-roles">
          {ROLES.map((r) => (
            <div key={r.who}>
              <dt>{r.who}</dt>
              <dd>{r.sees}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Download() {
  return (
    <section className="bb-section bb-download" id="download" aria-labelledby="bb-dl-title">
      <div className="bb-wrap bb-split">
        <img
          className="bb-phone"
          src="/landing/owner-members.webp"
          alt="The members list in the TwoPlus app, with Expired, Dues and Ending filters"
          width={300}
          height={650}
          loading="lazy"
          decoding="async"
        />
        <div>
          <h2 id="bb-dl-title" className="bb-h2">
            Get TwoPlus.
          </h2>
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
      <div className="bb-wrap bb-footer-row">
        <a href="#top" className="bb-brand">
          <TwoPlusMark size={22} />
          TwoPlus
        </a>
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

function reduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
