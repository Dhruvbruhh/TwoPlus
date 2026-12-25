import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { TwoPlusMark } from "@/components/ui/twoplus-mark";
import { DemoRequest } from "./marketing-demo-request";
import "./open-day.css";

gsap.registerPlugin(ScrollTrigger, SplitText);

/**
 * Landing page, preview at /open-day. The Discobolus throws a bumper plate;
 * the plate flies through the page and comes to rest beside each job a gym has
 * to do. The visitor does those jobs with small versions of the real screens,
 * and the numbers they make carry through to closing time. The 3D is in
 * components/landing/throw.ts; it finds its places by data-act, data-plate and
 * data-statue.
 */

const APK_URL = "https://github.com/Dhruvbruhh/TwoPlus/releases/download/v1.0.2/twoplus-1.0.2.apk";
const RELEASE_URL = "https://github.com/Dhruvbruhh/TwoPlus/releases/tag/v1.0.2";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const dayFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
const YEAR = new Date().getFullYear();
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp01 = gsap.utils.clamp(0, 1);

// The sample gym, same people and prices as the app's own sample mode.
const PEOPLE = [
  { name: "Kabir Nair", code: "IH-0210", phone: "98200 11223", paint: "ink" },
  { name: "Meera Joshi", code: "IH-0211", phone: "98190 44556", paint: "stone" },
  { name: "Aarav Mehta", code: "IH-0212", phone: "98330 77889", paint: "red" },
  { name: "Saanvi Patel", code: "IH-0213", phone: "98670 12121", paint: "ink" },
  { name: "Riya Sharma", code: "IH-0142", phone: "99870 34343", paint: "red" },
];
/** A plate colour, and the lettering that reads on it. */
const paint = (name: string) => ({ "--c": `var(--${name})`, "--on": name === "white" ? "var(--ink)" : "var(--white)" }) as CSSProperties;
const firstName = (name: string) => name.split(" ")[0];
const PLANS = [
  { name: "Monthly floor", days: 30, price: 2500 },
  { name: "Quarterly floor + PT", days: 90, price: 12000 },
  { name: "Annual floor", days: 365, price: 20000 },
];
const METHODS = ["UPI", "Cash", "Card", "Bank"] as const;
type Method = (typeof METHODS)[number];
const TAKEN: Record<Method, number> = { UPI: 4000, Cash: 5000, Card: 0, Bank: 0 };
const spoken = (m: Method) => (m === "UPI" ? m : m === "Bank" ? "bank transfer" : m.toLowerCase());
const KABIR_ENDS = 2;

const ROLES = [
  { who: "Owner", paint: "red", plate: "ink", sees: "Everything: members, money, plans, classes, chat and staff.", src: "gym", screen: "Gym: who is in, and what came in today" },
  { who: "Manager", paint: "ink", plate: "red", sees: "The same as the owner, money and plans included.", src: "close", screen: "Close the day, with totals by method" },
  { who: "Front desk", paint: "white", plate: "red", sees: "Members, check-in, renewals, classes and chat. No money totals.", src: "members", screen: "Members, filtered by expired, dues and ending" },
  { who: "Coach", paint: "red", plate: "ink", sees: "Their classes and members, attendance and chat. No payments.", src: "classes", screen: "Classes, and who came" },
  { who: "Finance", paint: "ink", plate: "red", sees: "Money, expenses and closing the day. Not the desk.", src: "money", screen: "Money: dues and today's payments" },
  { who: "Member", paint: "white", plate: "red", sees: "Workouts, meals, classes, dues and gym chat.", src: "member", screen: "Train: the member's own plan" },
];

const QUESTIONS = [
  { q: "Is it one app for staff and members?", a: "Yes. Everyone installs the same TwoPlus app and sees only what their role allows. A coach cannot open a payment, even with a link to it." },
  { q: "Does it take online payments?", a: "Not yet. TwoPlus records the money you collect by cash, UPI, card or bank transfer, and keeps dues in view until they are settled." },
  { q: "Do I have to type in my existing members?", a: "No. Import your list from a spreadsheet: name, phone, plan and join date. Past payments can go in as opening balances." },
  { q: "Is there an iPhone app?", a: "Not yet. Android is ready to install today. On an iPhone, staff and members sign in on the web at twoplus.fit." },
  { q: "What happens to my data if I leave?", a: "It is yours. Every record exports as a spreadsheet, and deleting the workspace removes your records for good." },
];

/** The nav clock runs through the gym's day as the page scrolls. Minutes after midnight. */
const HOURS: [string, number][] = [
  ["top", 330],
  ["hands", 345],
  ["door", 360],
  ["renew", 660],
  ["roles", 870],
  ["chat", 1200],
  ["close", 1305],
  ["night", 1350],
];
const clockText = (min: number) => {
  const m = Math.round(min / 5) * 5;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

/** What Hercules says while the plate flies through the fight. */
const LINES = ["Hercules here. I did twelve labours.", "A lion. A hydra. One very dirty stable.", "You run a gym.", "That is twelve before lunch. Put some down."];

function useThrow(root: RefObject<HTMLDivElement | null>, canvas: RefObject<HTMLCanvasElement | null>) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const el = root.current!;
    const still = reduced();
    const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;

    let lenis: Lenis | null = null;
    const tick = (t: number) => lenis?.raf(t * 1000);
    if (!still) {
      lenis = new Lenis({ lerp: 0.1, anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      lenisRef.current = lenis;
    }

    // The scene is a separate chunk; the page reads and works before it arrives or without it.
    let scene: { ready: Promise<void>; dispose(): void } | null = null;
    let gone = false;
    void import("@/components/landing/throw")
      .then(({ createThrow }) => {
        if (gone || !canvas.current) return;
        scene = createThrow(canvas.current, el, { reduced: still });
        return scene.ready.then(() => el.classList.add("has-scene"));
      })
      .catch(() => el.classList.add("no-scene"));

    const ctx = gsap.context(() => {
      if (!still) {
        const pitch = $(".od-pitch");
        ScrollTrigger.create({
          trigger: "#top",
          start: "top top",
          end: "bottom bottom",
          onUpdate: ({ progress: p }) => {
            const out = clamp01(p / 0.1);
            pitch.style.opacity = String(1 - out);
            pitch.style.transform = `translate3d(0,${-out * 60}px,0)`;
            pitch.style.visibility = out === 1 ? "hidden" : "visible";
            speak(beat, p, 0.1, 0.38);
            $(".od-beat").style.setProperty("--shade", String(clamp01((p - 0.04) / 0.06) * clamp01((0.38 - p) / 0.06)));
          },
        });
        /** Letters come into focus one after another, then blur away the same way. */
        const speak = (chars: Element[], p: number, from: number, to: number) => {
          const t = (p - from) / (to - from);
          chars.forEach((c, i) => {
            const lag = (i / chars.length) * 0.22;
            const k = clamp01((t - lag) / 0.14) * clamp01((0.78 + lag - t) / 0.14);
            const style = (c as HTMLElement).style;
            // Painted as a shadow: opacity or blur() here gives every letter its own layer, which stalls the 3D for a second.
            style.color = `rgb(233 231 226 / ${(k * k).toFixed(3)})`;
            style.textShadow = k === 0 ? "none" : `0 0 ${((1 - k) * 0.4).toFixed(3)}em rgb(233 231 226 / ${(k * (1 - k) * 3).toFixed(3)}), 0 0 0.5em rgb(20 8 4 / ${(k * 0.6).toFixed(3)})`;
          });
        };
        const letters = (e: Element) => SplitText.create(e, { type: "words,chars" }).chars;
        const beat = letters($(".od-beat"));
        const lines = gsap.utils.toArray<HTMLElement>(".od-line").map(letters);
        ScrollTrigger.create({
          trigger: "#fight",
          toggleClass: "is-on",
          start: "top top",
          end: "bottom bottom",
          onUpdate: ({ progress: p }) => lines.forEach((l, i) => speak(l, p, 0.04 + i * 0.2, 0.26 + i * 0.2)),
        });
        speak(beat, 0, 0.1, 0.38);
        lines.forEach((l) => speak(l, 0, 0.1, 0.38));

        // Headlines arrive like a reflection in water that settles.
        const water = $(".od-water feDisplacementMap");
        gsap.utils.toArray<HTMLElement>(".od-rise").forEach((h) => {
          gsap.set(h, { opacity: 0 });
          ScrollTrigger.create({
            trigger: h,
            start: "top 86%",
            once: true,
            onEnter: () => {
              gsap.to(h, { opacity: 1, duration: 0.35 });
              h.style.filter = "url(#od-water)";
              gsap.fromTo(water, { attr: { scale: 120 } }, { attr: { scale: 0 }, duration: 1.3, ease: "power3.out", overwrite: true, onComplete: () => void (h.style.filter = "") });
            },
          });
        });
      }

      const clock = $(".od-clock");
      let stops: [number, number][] = [];
      const measure = () => {
        stops = HOURS.map(([id, min]) => [id === "top" ? 0 : $(`#${id}`).getBoundingClientRect().top + window.scrollY - innerHeight * 0.4, min]);
      };
      const tell = () => {
        const y = window.scrollY;
        const i = Math.max(1, stops.findIndex(([at]) => at > y));
        const [a, b] = y >= stops[stops.length - 1][0] ? [stops[stops.length - 1], stops[stops.length - 1]] : [stops[i - 1], stops[i]];
        clock.textContent = clockText(gsap.utils.clamp(a[1], b[1], a[1] + ((y - a[0]) / (b[0] - a[0] || 1)) * (b[1] - a[1])));
      };
      ScrollTrigger.create({ start: 0, end: "max", onUpdate: tell, onRefresh: () => { measure(); tell(); } });
    }, el);
    void document.fonts?.ready.then(() => !gone && ScrollTrigger.refresh());

    return () => {
      gone = true;
      ctx.revert();
      scene?.dispose();
      gsap.ticker.remove(tick);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, [root, canvas]);

  return lenisRef;
}

export default function OpenDay() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ending = useRef<HTMLHeadingElement>(null);
  const lenis = useThrow(root, canvas);
  const [paid, setPaid] = useState<{ method: Method; amount: number } | null>(null);
  const [closed, setClosed] = useState<number | null>(null);

  useEffect(() => {
    const was = document.title;
    document.title = "TwoPlus: run your gym's whole day from one app";
    return () => void (document.title = was);
  }, []);

  /** Scroll slowly enough to watch. The visitor can take over at any point. */
  function travel(id: string, past: number, seconds: number, done?: () => void) {
    const to = document.getElementById(id)!.getBoundingClientRect().top + window.scrollY + past;
    if (lenis.current) lenis.current.scrollTo(to, { duration: seconds, easing: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), onComplete: done });
    else {
      window.scrollTo(0, to);
      done?.();
    }
  }

  function closeDay(difference: number) {
    setClosed(difference);
    const stage = document.getElementById("night")!;
    travel("night", stage.offsetHeight - window.innerHeight, 3, () => ending.current?.focus({ preventScroll: true }));
  }

  return (
    <div className="od" ref={root}>
      <a className="od-skip" href="#hands">
        Skip to content
      </a>
      <canvas className="od-scene" ref={canvas} aria-hidden="true" />
      <svg className="od-water" aria-hidden="true">
        <filter id="od-water" x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.035" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <Nav />
      <main>
        <section className="od-stage od-stage--throw" id="top" data-act="throw" aria-labelledby="od-title">
          <div className="od-stick">
            <div className="od-pitch">
              <h1 id="od-title">Run your gym's whole day from one app.</h1>
              <p>Check-ins, renewals, payments, classes and gym chat, for owners, coaches, the front desk and members.</p>
              <div className="od-actions">
                <a className="od-btn" href="#download">
                  Get the app
                </a>
                <button type="button" className="od-btn od-btn--line" onClick={() => travel("fight", 0, 5)}>
                  Throw the plate
                </button>
              </div>
            </div>
            <p className="od-beat">Let go of the heavy part.</p>
          </div>
        </section>

        <section className="od-stage od-stage--fight" id="fight" data-act="fight" aria-label="A word from Hercules">
          <div className="od-stick">
            <div className="od-bust" data-statue="head" data-turn="-0.15" />
            <div className="od-lines">
              {LINES.map((l) => (
                <p className="od-line" key={l}>
                  {l}
                </p>
              ))}
            </div>
            <a className="od-pass" href="#hands">
              Skip
            </a>
          </div>
        </section>

        <ByHand />
        <Door />
        <Renew paid={paid} onPay={setPaid} />
        <Roles />
        <Chat />
        <CloseDay paid={paid} onClose={closeDay} />

        <section className="od-stage od-stage--night" id="night" data-act="night" aria-labelledby="od-night-title">
          <div className="od-stick">
            <div className="od-ending">
              <h2 id="od-night-title" ref={ending} tabIndex={-1}>
                {closed === null ? "That is the day." : "Day closed."}
              </h2>
              <p>
                {closed === null || closed === 0
                  ? "Money counted, members renewed, tomorrow's classes ready."
                  : `The drawer is ${rupees(Math.abs(closed))} ${closed < 0 ? "short" : "over"}, and it is on record tonight.`}
              </p>
            </div>
          </div>
        </section>

        <Download />
        <Questions />
        <Talk />
      </main>
      <Footer />
    </div>
  );
}

/** Goltzius engraved Hercules hiding something behind his back in 1592. It was a plate. */
function ByHand() {
  return (
    <section className="od-section od-hands" id="hands" aria-labelledby="od-hands-title">
      <div className="od-hands-copy">
        <h2 id="od-hands-title" className="od-huge od-rise">
          He did it all by hand.
        </h2>
        <p className="od-body">
          A paper register, a cash box and nine group chats is a labour too. TwoPlus puts the gym in one app, for
          everyone in it. Try it below: this is a sample gym.
        </p>
      </div>
      <figure className="od-engraving">
        <img src="/landing/marble/hercules.webp" alt="Engraving of Hercules from behind, one hand resting on his back" width={1100} height={1761} loading="lazy" decoding="async" />
        <span className="od-spot" data-plate="red" />
      </figure>
    </section>
  );
}

function Nav() {
  return (
    <header className="od-nav">
      <a className="od-pill od-brand" href="#top" aria-label="TwoPlus, back to top">
        <TwoPlusMark size={24} />
        <span className="od-brand-name">TwoPlus</span>
        <span className="od-clock" aria-hidden="true">
          5:30 am
        </span>
      </a>
      <nav className="od-pill" aria-label="Main">
        <a className="od-wide" href="#roles">
          Who sees what
        </a>
        <a className="od-wide" href="#questions">
          Questions
        </a>
        <a href="/login">Sign in</a>
        <a className="od-nav-get" href="#download">
          Get the app
        </a>
      </nav>
    </header>
  );
}

function Door() {
  const [query, setQuery] = useState("");
  const [inside, setInside] = useState(["Riya Sharma"]);
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const found = PEOPLE.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || (digits.length > 2 && p.phone.replace(/\D/g, "").includes(digits)),
  );
  return (
    <section className="od-section od-door" id="door" aria-labelledby="od-door-title">
      <figure className="od-crowd">
        <img src="/landing/marble/crowd.webp" alt="Faces in the crowd at ringside, from a painting by George Bellows" width={2000} height={509} loading="lazy" decoding="async" />
      </figure>
      <div className="od-door-copy">
        <h2 id="od-door-title" className="od-h2 od-rise">
          There is a crowd at the door.
        </h2>
        <p className="od-body">Find a member by name, phone or code. One tap and they are in.</p>
        <label className="od-search">
          <span>Name, phone or member code</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="For example, Kabir" autoComplete="off" maxLength={40} />
        </label>
        <ul className="od-rows">
          {found.map((p) => {
            const isIn = inside.includes(p.name);
            return (
              <li key={p.code}>
                <span>
                  {p.name}
                  <small>{p.code}</small>
                </span>
                <button
                  type="button"
                  className="od-tap"
                  aria-pressed={isIn}
                  aria-label={isIn ? `${p.name} is in. Undo` : `Check in ${p.name}`}
                  onClick={() => setInside(isIn ? inside.filter((n) => n !== p.name) : [...inside, p.name])}
                >
                  {isIn ? "In" : "Check in"}
                </button>
              </li>
            );
          })}
          {!found.length && <li className="od-none">Nobody by that name. Try "Meera" or "0142".</li>}
        </ul>
      </div>
      <div className="od-floor">
        <span className="od-spot" data-plate="red" />
        <p className="od-count" role="status">
          <b key={inside.length}>{inside.length}</b> in the gym now
        </p>
        {/* Everyone who comes in goes on the bar: two plates each. */}
        <div className="od-bar" aria-hidden="true">
          {[0, 1].map((half) => (
            <div key={half}>
              {inside.map((n) => (
                <i key={n} style={paint(PEOPLE.find((p) => p.name === n)!.paint)}>
                  {firstName(n)}
                </i>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Renew({ paid, onPay }: { paid: { method: Method; amount: number } | null; onPay: (p: { method: Method; amount: number }) => void }) {
  const [pick, setPick] = useState(0);
  const [again, setAgain] = useState(false);
  const plan = PLANS[pick];
  return (
    <section className="od-section od-renew" id="renew" aria-labelledby="od-renew-title">
      <h2 id="od-renew-title" className="od-h2 od-rise">
        Hold on to them.
      </h2>
      <div className="od-sentence">
        <p>
          Kabir's plan ends {dayFromNow(KABIR_ENDS)}. Renew on{" "}
          <span className="od-choose">
            <select aria-label="Plan" value={pick} disabled={!!paid} onChange={(e) => setPick(Number(e.target.value))}>
              {PLANS.map((p, i) => (
                <option key={p.name} value={i}>
                  {p.name}
                </option>
              ))}
            </select>
          </span>{" "}
          and it runs to <strong key={pick}>{dayFromNow(KABIR_ENDS + plan.days)}</strong>.
        </p>
      </div>
      <div className="od-wrestlers" data-statue="wrestlers" data-turn="2.95">
        <span className="od-spot" data-plate="red" />
      </div>
      <div className="od-pay">
        <p id="od-pay-label">{paid ? `${rupees(paid.amount)} collected by ${spoken(paid.method)}` : `Collect ${rupees(plan.price)} by`}</p>
        <div className="od-methods" role="group" aria-labelledby="od-pay-label">
          {METHODS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={paid?.method === m}
              aria-disabled={paid ? true : undefined}
              onClick={() => (paid ? setAgain(true) : onPay({ method: m, amount: plan.price }))}
            >
              {m}
            </button>
          ))}
        </div>
        <p className="od-fine" role="status">
          {again
            ? "Already recorded. The same payment cannot go in twice."
            : paid
              ? "It is in today's total. Tap a method again and see what happens."
              : "Pick how Kabir paid. TwoPlus records the payment; it does not charge anyone. Sample prices."}
        </p>
      </div>
    </section>
  );
}

function Roles() {
  const [pick, setPick] = useState(0);
  const role = ROLES[pick];
  return (
    <section className="od-section od-roles" id="roles" aria-labelledby="od-roles-title" style={paint(role.paint)} data-on={role.paint === "white" ? "ink" : undefined}>
      <div>
        <h2 id="od-roles-title" className="od-h2 od-rise">
          One app. Everyone sees their own part.
        </h2>
        <ul className="od-role-list">
          {ROLES.map((r, i) => (
            <li key={r.who}>
              <button type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>
                {r.who}
              </button>
            </li>
          ))}
        </ul>
        <p className="od-body od-role-sees" role="status">
          {role.sees}
        </p>
      </div>
      <figure className="od-phone">
        <span className="od-spot" data-plate={role.plate} />
        <div>
          {ROLES.map((r, i) => (
            <img
              key={r.src}
              src={`/landing/day/${r.src}.webp`}
              alt={i === pick ? `TwoPlus app, ${r.screen}` : ""}
              className={i === pick ? "is-on" : undefined}
              width={640}
              height={1385}
              loading="lazy"
              decoding="async"
            />
          ))}
        </div>
        <figcaption>{role.screen}. Sample data.</figcaption>
      </figure>
    </section>
  );
}

const CHANNELS = {
  announcements: [{ by: "Arjun, coach", text: "Closed on Friday morning. Open from 4 pm." }],
  general: [
    { by: "Kabir", text: "Anyone up for legs at 6:30 tomorrow?" },
    { by: "Meera", text: "In. Saving the squat rack." },
  ],
  staff: [{ by: "Arjun, coach", text: "Treadmill 2 is making a noise again. Calling the technician." }],
} as const;
type Channel = keyof typeof CHANNELS;

function Chat() {
  const [staff, setStaff] = useState(true);
  const [channel, setChannel] = useState<Channel>("general");
  const [sent, setSent] = useState<{ channel: Channel; by: string; text: string }[]>([]);
  const [draft, setDraft] = useState("");
  const open = (staff ? ["announcements", "general", "staff"] : ["announcements", "general"]) as Channel[];
  const canPost = staff || channel !== "announcements";
  const messages = [...CHANNELS[channel], ...sent.filter((m) => m.channel === channel)];

  function send(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setSent([...sent, { channel, by: staff ? "You, staff" : "You", text }]);
    setDraft("");
  }
  function look(asStaff: boolean) {
    setStaff(asStaff);
    if (!asStaff && channel === "staff") setChannel("general");
  }

  return (
    <section className="od-section od-chat" id="chat" aria-labelledby="od-chat-title">
      <img className="od-onlookers" src="/landing/marble/onlookers.webp" alt="" width={637} height={380} loading="lazy" decoding="async" />
      <span className="od-spot" data-plate="red" />
      <div className="od-chat-copy">
        <h2 id="od-chat-title" className="od-h2 od-rise">
          All eyes on one chat.
        </h2>
        <p className="od-body">The gym gets its own chat. News, a channel for everyone, and a room only staff can see. Switch sides and watch it go.</p>
        <div className="od-switch" role="group" aria-label="Look at the chat as">
          <button type="button" aria-pressed={staff} onClick={() => look(true)}>
            Staff
          </button>
          <button type="button" aria-pressed={!staff} onClick={() => look(false)}>
            Member
          </button>
        </div>
      </div>
      <div className="od-server">
        <div className="od-channels" role="group" aria-label="Channels">
          <p>Iron House Gym</p>
          {open.map((c) => (
            <button key={c} type="button" aria-pressed={c === channel} onClick={() => setChannel(c)}>
              # {c}
            </button>
          ))}
        </div>
        <div className="od-room">
          <ul aria-live="polite">
            {messages.map((m, i) => (
              <li key={`${channel}${i}`} style={paint(PEOPLE.find((p) => firstName(p.name) === m.by)?.paint ?? "ink")}>
                <i aria-hidden="true">{m.by[0]}</i>
                <b>{m.by}</b>
                {m.text}
              </li>
            ))}
          </ul>
          {canPost ? (
            <form onSubmit={send}>
              <input aria-label={`Message #${channel}`} placeholder={`Message #${channel}`} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={140} autoComplete="off" />
              <button type="submit">Send</button>
            </form>
          ) : (
            <p className="od-fine">Only staff post here.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function CloseDay({ paid, onClose }: { paid: { method: Method; amount: number } | null; onClose: (difference: number) => void }) {
  const [counted, setCounted] = useState("");
  const [error, setError] = useState(false);
  const total = (m: Method) => TAKEN[m] + (paid?.method === m ? paid.amount : 0);
  const cash = total("Cash");
  const has = counted !== "";
  const diff = Number(counted) - cash;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!has) return setError(true);
    onClose(diff);
  }

  return (
    <section className="od-section od-close" id="close" aria-labelledby="od-close-title">
      <h2 id="od-close-title" className="od-h2 od-rise">
        Count the drawer. Close the day.
      </h2>
      <span className="od-spot" data-plate="red" />
      <form className="od-till" onSubmit={submit} noValidate>
        <dl className="od-receipt">
          {METHODS.map((m) => (
            <div key={m}>
              <dt>
                {m}
                {paid?.method === m && <small>with Kabir's {rupees(paid.amount)}</small>}
              </dt>
              <dd>{rupees(total(m))}</dd>
            </div>
          ))}
          <div className="od-total">
            <dt>Today</dt>
            <dd>{rupees(METHODS.reduce((sum, m) => sum + total(m), 0))}</dd>
          </div>
        </dl>
        <div className="od-till-count">
          <label>
            <span>Cash in the drawer, in rupees</span>
            <input
              inputMode="numeric"
              value={counted}
              placeholder={String(cash)}
              autoComplete="off"
              aria-invalid={error || undefined}
              aria-describedby="od-till-note"
              onChange={(e) => {
                setCounted(e.target.value.replace(/\D/g, "").slice(0, 7));
                setError(false);
              }}
            />
          </label>
          <p id="od-till-note" className="od-diff" role="status">
            {error
              ? `Type what you counted. ${rupees(cash)} would match.`
              : !has
                ? `The day's cash adds up to ${rupees(cash)}.`
                : diff === 0
                  ? "It matches."
                  : `${rupees(Math.abs(diff))} ${diff < 0 ? "short" : "over"}.`}
          </p>
          <button type="submit" className="od-btn od-btn--ink">
            Close the day
          </button>
        </div>
      </form>
    </section>
  );
}

function Download() {
  return (
    <section className="od-section od-download" id="download" aria-labelledby="od-dl-title">
      <h2 id="od-dl-title" className="od-giant od-rise">
        Open with it tomorrow.
      </h2>
      <div>
        <p className="od-body">
          Android, version 1.0.2, 118 MB. Install it, sign in, and the app opens on what your role needs. No gym on
          TwoPlus yet? Set one up from the app.
        </p>
        <div className="od-actions">
          <a className="od-btn" href={APK_URL}>
            Download for Android
          </a>
          <a className="od-btn od-btn--line" href="/demo?role=owner">
            Try the web demo
          </a>
        </div>
        <p className="od-fine">
          Android asks once to allow installs from your browser. On an iPhone, sign in on the web for now.{" "}
          <a href={RELEASE_URL}>Release notes</a>
        </p>
      </div>
      <span className="od-spot" data-plate="ink" data-last />
    </section>
  );
}

function Questions() {
  return (
    <section className="od-section od-split od-ask" id="questions" aria-labelledby="od-q-title">
      <div>
        <h2 id="od-q-title" className="od-h2 od-rise">
          Ask Hercules.
        </h2>
        <div className="od-oracle" data-statue="head" />
      </div>
      <div className="od-faq">
        {QUESTIONS.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Talk() {
  return (
    <section className="od-section od-split" id="talk" aria-labelledby="od-talk-title">
      <div>
        <h2 id="od-talk-title" className="od-h2 od-rise">
          Want us to walk you through it?
        </h2>
        <p className="od-body">
          Leave a number and we will call. About 20 minutes, with your own plans and prices, and we help bring your
          member list in.
        </p>
      </div>
      <div className="od-form">
        <DemoRequest />
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="od-footer">
      <p>
        Statues: SMK, National Gallery of Denmark. Paintings and engraving: Bardellino, Bellows and Goltzius, Cleveland Museum of Art.
      </p>
      <nav aria-label="Footer">
        <a href="/login">Sign in</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href="/delete-account">Delete account</a>
      </nav>
      <p>© {YEAR} TwoPlus</p>
    </footer>
  );
}
