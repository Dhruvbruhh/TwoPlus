import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Navigate } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import {
  ArrowRight,
  BadgeIndianRupee,
  Banknote,
  CalendarDays,
  Check,
  CreditCard,
  Dumbbell,
  FileSpreadsheet,
  LayoutDashboard,
  LogIn,
  Lock,
  MessageCircle,
  Monitor,
  Plus,
  Search,
  ReceiptIndianRupee,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCog,
  Users,
} from "lucide-react";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { BlurFade } from "@/components/ui/blur-fade";
import { BorderBeam } from "@/components/ui/border-beam";
import { FlickeringGrid } from "@/components/ui/flickering-grid";
import { MagicCard } from "@/components/ui/magic-card";
import { OrbitingCircles } from "@/components/ui/orbiting-circles";
import { Particles } from "@/components/ui/particles";
import { Ripple } from "@/components/ui/ripple";
import { ScrollProgress } from "@/components/ui/scroll-progress";
import { useAuth } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { DemoRequest } from "./marketing-demo-request";
import "./landing.css";

/*
 * Public landing page. Every screen shown is a real TwoPlus screen (desk demo
 * and the member app's sample membership), captured into /public/marketing.
 * Claims stay inside what the product does today: no customer logos, no
 * invented numbers, no online-payments promise.
 */

const STRIP: { icon: ReactNode; label: string }[] = [
  { icon: <Search size={17} />, label: "Front desk check-in" },
  { icon: <BadgeIndianRupee size={17} />, label: "UPI, cash and card dues" },
  { icon: <CalendarDays size={17} />, label: "Class bookings" },
  { icon: <Smartphone size={17} />, label: "Member app" },
  { icon: <Dumbbell size={17} />, label: "3D muscle map" },
  { icon: <Sparkles size={17} />, label: "Plus assistant" },
  { icon: <ReceiptIndianRupee size={17} />, label: "GST invoices" },
  { icon: <ShieldCheck size={17} />, label: "Staff roles" },
  { icon: <FileSpreadsheet size={17} />, label: "Spreadsheet import" },
];

const QUESTIONS = [
  {
    q: "Do I have to move my existing records?",
    a: "No. Import your member list from a spreadsheet and TwoPlus takes name, phone, plan and join date. Memberships and payments that already happened can be entered as opening balances, so your reports start correct on day one.",
  },
  {
    q: "Does it take online payments?",
    a: "Not yet. TwoPlus records the money you have actually collected, by cash, UPI, card or bank transfer, and keeps dues visible until they are settled. When a payment gateway is connected it will be labelled as connected; until then nothing pretends to charge a card.",
  },
  {
    q: "What do members get?",
    a: "Their own app: today's workout, a log for sets and meals, class booking, a 3D map of the muscles they have trained, and Plus, an assistant for app help and general exercise and diet tips. Plus gives general guidance, not medical advice.",
  },
  {
    q: "Can staff see the money?",
    a: "Only if you let them. Roles are enforced by the database, not the screen: a trainer can run sessions without being able to see a single payment, and an owner can change a role at any time.",
  },
  {
    q: "What happens to my data if I leave?",
    a: "It is yours. Every record can be exported as a spreadsheet, and deleting the workspace removes the rows from the database rather than hiding them.",
  },
  {
    q: "Does it work on a phone at the front desk?",
    a: "Yes. Checking in, member search and dues all work at phone width with touch targets sized for a thumb, which is where most visits actually happen.",
  },
];

export default function Marketing() {
  const { session, loading } = useAuth();
  // Owners who are already signed in belong in the product, not on the pitch.
  if (loading) return <div className="lp-splash">TwoPlus</div>;
  // A demo visitor coming back to the pitch stays on it; the demo session is not a sign-in.
  if (session && !isDemo()) return <Navigate to="/home" replace />;
  return (
    <MotionConfig reducedMotion="user">
      <div className="lp" id="top">
        <ScrollProgress className="h-[2px] from-[#4fe0c0] via-[#7c78ff] to-[#4fe0c0]" />
        <Nav />
        <main id="main">
          <Hero />
          <Strip />
          <Features />
          <Connect />
          <Floor />
          <MemberApp />
          <Fits />
          <Switch />
          <Faq />
          <Talk />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}

/* ---------------------------------------------------------------- Nav */

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="lp-nav" data-scrolled={scrolled}>
      <a href="#main" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <div className="lp-wrap flex h-16 items-center gap-8">
        <a href="#top" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight" aria-label="TwoPlus home">
          <span className="lp-logo-mark" aria-hidden="true">
            2+
          </span>
          TwoPlus
        </a>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Sections">
          <a className="lp-navlink" href="#product">
            Product
          </a>
          <a className="lp-navlink" href="#members">
            Member app
          </a>
          <a className="lp-navlink" href="#questions">
            Questions
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <a className="lp-navlink mr-2 hidden sm:inline" href="/login">
            Sign in
          </a>
          <a className="lp-btn lp-btn--primary lp-btn--sm" href="#talk">
            Request a demo
          </a>
        </div>
      </div>
    </header>
  );
}

/* --------------------------------------------------------------- Hero */

const EVENTS: { icon: ReactNode; title: string; detail: string; tone: "mint" | "indigo" | "warn" }[] = [
  { icon: <LogIn size={16} />, title: "Aarav Mehta checked in", detail: "07:12 · Monthly, active", tone: "mint" },
  { icon: <BadgeIndianRupee size={16} />, title: "₹1,500 received", detail: "UPI · Saanvi Patel", tone: "mint" },
  { icon: <MessageCircle size={16} />, title: "Reminder ready", detail: "Meera Joshi · plan ended 3 days ago", tone: "warn" },
  { icon: <CalendarDays size={16} />, title: "Morning HIIT booked", detail: "Ishita Rao · 10 of 16 seats left", tone: "indigo" },
  { icon: <Sparkles size={16} />, title: "Plus answered a member", detail: "“High-protein veg breakfast?”", tone: "indigo" },
];

/** Live-feeling feed beside the desk: one new event every few seconds, newest on top. */
function EventFeed() {
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(2);
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 2600);
    return () => window.clearInterval(id);
  }, [reduce]);
  const shown = [0, 1, 2].map((k) => ({ key: tick - k, ev: EVENTS[(((tick - k) % EVENTS.length) + EVENTS.length) % EVENTS.length] }));
  return (
    <div className="lp-feed" aria-hidden="true">
      <AnimatePresence initial={false} mode="popLayout">
        {shown.map(({ key, ev }, i) => (
          <motion.div
            key={key}
            layout
            className="lp-toast"
            data-tone={ev.tone}
            initial={{ opacity: 0, y: -24, scale: 0.92, filter: "blur(6px)" }}
            animate={{ opacity: 1 - i * 0.12, y: 0, scale: 1 - i * 0.03, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.25 } }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
          >
            <span className="lp-toast-icon">{ev.icon}</span>
            <span className="grid min-w-0">
              <b className="truncate text-[13.5px] font-semibold">{ev.title}</b>
              <span className="truncate text-[12px] text-[var(--faint)]">{ev.detail}</span>
            </span>
            <span className="lp-toast-time">now</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function Words({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <motion.span
          key={i}
          className={`inline-block ${className}`}
          initial={{ opacity: 0, y: "0.35em", filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.7, delay: delay + i * 0.07, ease: [0.22, 1, 0.36, 1] }}
        >
          {w}
          {"\u00a0"}
        </motion.span>
      ))}
    </>
  );
}

function Hero() {
  const stage = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  // The desk tips back as it enters and lies flat by the time it is centred.
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "center center"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 20, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0.92, 1]);
  const phoneY = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 90, 0]);

  return (
    <section className="lp-hero">
      <div className="lp-rays" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="lp-grid-bg" aria-hidden="true" />
      <div className="lp-wrap grid justify-items-center text-center">
        <BlurFade delay={0.05} inView>
          <a href="#members" className="lp-pill">
            <span className="lp-pill-tag">New</span>
            <AnimatedShinyText className="mx-0 max-w-none text-[13px] text-[var(--muted)]">
              Plus assistant and a 3D muscle map
            </AnimatedShinyText>
            <ArrowRight size={14} className="mr-2" aria-hidden="true" />
          </a>
        </BlurFade>
        <h1 className="lp-h1 lp-h1--hero mt-8 max-w-[14ch]">
          <span className="sr-only">Your whole gym, one calm screen.</span>
          <span aria-hidden="true">
            <Words text="Your whole gym," delay={0.1} />
            <br />
            <Words text="one calm screen." className="lp-serif lp-grad" delay={0.35} />
          </span>
        </h1>
        <BlurFade delay={0.55} inView className="mt-7">
          <p className="lp-lead max-w-[54ch]">
            Check-ins, renewals, dues, classes and staff on one desk, and an app your members actually open. Built for
            independent gyms in India.
          </p>
        </BlurFade>
        <BlurFade delay={0.65} inView className="mt-9">
          <div className="flex flex-wrap justify-center gap-3">
            {/* A full page load: demo mode is read from the URL at start-up. */}
            <a className="lp-btn lp-btn--primary lp-btn--lg lp-btn--glow" href="/demo?role=owner">
              Try the live demo
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="lp-btn lp-btn--ghost lp-btn--lg" href="#talk">
              Book a walkthrough
            </a>
          </div>
        </BlurFade>
        <BlurFade delay={0.75} inView className="mt-7">
          <ul className="lp-trust">
            {["No sign-up to try", "₹, UPI and GST built in", "Your data exports anytime"].map((t) => (
              <li key={t}>
                <Check size={15} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </BlurFade>
      </div>

      <div className="lp-wrap">
        <div ref={stage} className="lp-stage">
          <div className="lp-stage-glow" aria-hidden="true" />
          <motion.div
            className="lp-window"
            style={{ rotateX, scale }}
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="lp-window-bar" aria-hidden="true">
              <i />
              <i />
              <i />
              <span className="lp-window-url">
                <Lock size={11} /> twoplus.fit/app
              </span>
            </div>
            <img
              className="lp-only-dark"
              src="/marketing/desk-dark.jpg"
              alt="The TwoPlus desk Overview: a Needs attention list of renewals and overdue dues, each with Renew, Record payment and WhatsApp buttons."
              width={2160}
              height={1224}
              fetchPriority="high"
            />
            <img
              className="lp-only-light"
              src="/marketing/desk-light.jpg"
              alt="The TwoPlus desk Overview: a Needs attention list of renewals and overdue dues, each with Renew, Record payment and WhatsApp buttons."
              width={2160}
              height={1224}
            />
            <BorderBeam size={260} duration={8} colorFrom="#4fe0c0" colorTo="#7c78ff" borderWidth={1.5} />
          </motion.div>

          <motion.div className="lp-hero-phone" style={{ y: phoneY }}>
            <motion.div
              initial={{ opacity: 0, x: -40, rotate: -8 }}
              animate={{ opacity: 1, x: 0, rotate: -4 }}
              transition={{ duration: 1, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="lp-phone-img"
            >
              <img
                src="/marketing/app-body.jpg"
                alt="The member app's 3D muscle map, shaded by how much each muscle was trained."
                width={780}
                height={1688}
              />
            </motion.div>
          </motion.div>

          <motion.div
            className="lp-feed-wrap"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.9, delay: 1.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <EventFeed />
          </motion.div>
          <div className="lp-stage-fade" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- Strip */

function Strip() {
  const items = [...STRIP, ...STRIP];
  return (
    <div className="lp-strip mt-24" aria-label="What TwoPlus covers">
      <div className="lp-strip-track">
        {items.map((s, i) => (
          <span key={i} className="lp-strip-item" aria-hidden={i >= STRIP.length || undefined}>
            {s.icon}
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- Features */

function Card({ className = "", children, delay = 0 }: { className?: string; children: ReactNode; delay?: number }) {
  return (
    <BlurFade inView delay={delay} className={className}>
      <MagicCard
        className="h-full rounded-[20px]"
        gradientSize={320}
        gradientFrom="#4fe0c0"
        gradientTo="#7c78ff"
        gradientColor="rgba(79, 224, 192, 0.09)"
      >
        <article className="lp-card lp-card--magic h-full">{children}</article>
      </MagicCard>
    </BlurFade>
  );
}

function Features() {
  return (
    <section className="lp-section" id="product">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <span className="lp-eyebrow">The desk</span>
          <h2 className="lp-h2">
            Everything the front desk does <span className="lp-serif">all day.</span>
          </h2>
          <p className="lp-lead">
            Open it in the morning and it already knows who expires this week, who owes money and who has not been in.
          </p>
        </div>

        <div className="lp-bento">
          <Card className="span-4">
            <h3 className="lp-h3">Needs attention, sorted for you</h3>
            <p className="lp-body max-w-[46ch]">
              Renewals, overdue dues, new enquiries and members who stopped coming, built from your own records. One tap
              to renew, record a payment or send a WhatsApp reminder.
            </p>
            <div className="lp-card-visual">
              <div className="lp-row">
                <span className="lp-tag lp-tag--renew">RENEWAL</span>
                <span className="min-w-0 truncate">
                  <b className="font-semibold">Meera Joshi</b>
                  <span className="text-[var(--faint)]"> · expired 3 days ago</span>
                </span>
                <span className="lp-mini-btn">Renew</span>
              </div>
              <div className="lp-row">
                <span className="lp-tag lp-tag--due">DUES</span>
                <span className="min-w-0 truncate">
                  <b className="font-semibold">Kabir Nair</b>
                  <span className="text-[var(--faint)]"> · Annual · ₹12,000</span>
                </span>
                <span className="lp-mini-btn">Record payment</span>
              </div>
              <div className="lp-row opacity-60">
                <span className="lp-tag lp-tag--renew">RENEWAL</span>
                <span className="min-w-0 truncate">
                  <b className="font-semibold">Aarav Mehta</b>
                  <span className="text-[var(--faint)]"> · ends tomorrow</span>
                </span>
                <span className="lp-mini-btn">WhatsApp</span>
              </div>
            </div>
          </Card>

          <Card className="span-2" delay={0.06}>
            <h3 className="lp-h3">Check-in at the door</h3>
            <p className="lp-body">Search a name or phone number. Plan and dues show before they reach the floor.</p>
            <div className="lp-card-visual grid gap-2">
              <div className="lp-row">
                <Search size={15} className="text-[var(--faint)]" aria-hidden="true" />
                <span>
                  Ish<span className="lp-caret" aria-hidden="true" />
                </span>
                <span className="lp-kbd ml-auto">Enter</span>
              </div>
              <div className="lp-row" style={{ borderColor: "var(--mint)" }}>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--card-hi)] text-[11px] font-semibold">IR</span>
                <span className="min-w-0 truncate">
                  <b className="font-semibold">Ishita Rao</b>
                  <span className="text-[var(--faint)]"> · Monthly</span>
                </span>
                <span className="lp-tag lp-tag--renew ml-auto">IN</span>
              </div>
            </div>
          </Card>

          <Card className="span-2" delay={0.04}>
            <h3 className="lp-h3">Every rupee, accounted for</h3>
            <p className="lp-body">Cash, UPI, card or bank transfer. Dues stay visible until they are settled.</p>
            <div className="lp-card-visual">
              <div className="lp-big-num">
                ₹4.86<span className="text-[var(--faint)]">L</span>
              </div>
              <div className="mt-2 text-[13px] text-[var(--faint)]">collected this month in the sample gym</div>
              <div className="lp-bar mt-4">
                <span style={{ width: "78%" }} />
              </div>
            </div>
          </Card>

          <Card className="span-2" delay={0.08}>
            <h3 className="lp-h3">Roles the database enforces</h3>
            <p className="lp-body">A trainer can run sessions without ever seeing a payment.</p>
            <div className="lp-card-visual grid gap-2 text-[14px]">
              {[
                ["See payments", false],
                ["Run sessions", true],
                ["Check members in", true],
              ].map(([label, on]) => (
                <div key={String(label)} className="flex items-center gap-3">
                  <UserCog size={15} className="text-[var(--faint)]" aria-hidden="true" />
                  {label}
                  <span className="lp-toggle" data-on={on} aria-hidden="true" />
                </div>
              ))}
            </div>
          </Card>

          <Card className="span-2" delay={0.12}>
            <h3 className="lp-h3">GST invoices and day close</h3>
            <p className="lp-body">Invoices with GST worked out, and a day-close summary to match the cash drawer.</p>
            <div className="lp-card-visual">
              <div className="rounded-xl border border-[var(--line)] p-4 font-mono text-[12.5px] leading-7 text-[var(--muted)]">
                <div className="flex justify-between">
                  <span>Quarterly plan</span>
                  <span>₹4,000.00</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST + SGST</span>
                  <span>incl.</span>
                </div>
                <div className="mt-1 flex justify-between border-t border-[var(--line)] pt-1 text-[var(--text)]">
                  <span>Total</span>
                  <span>₹4,000.00</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="span-3" delay={0.04}>
            <h3 className="lp-h3">Classes that fill themselves</h3>
            <p className="lp-body max-w-[44ch]">
              Put the timetable up once. Members book from the app, you see seats left, and a waitlist takes the next
              person when someone drops out.
            </p>
            <div className="lp-card-visual grid gap-3">
              {[
                ["07:00", "Morning HIIT", 6, 16],
                ["18:30", "Yoga flow", 6, 20],
                ["19:00", "Strength club", 6, 10],
              ].map(([t, name, booked, cap]) => (
                <div key={String(name)} className="grid grid-cols-[52px_1fr_auto] items-center gap-3 text-[14px]">
                  <span className="font-mono text-[var(--faint)]">{t}</span>
                  <div>
                    <div className="font-medium">{name}</div>
                    <div className="lp-bar mt-1.5">
                      <span style={{ width: `${(Number(booked) / Number(cap)) * 100}%` }} />
                    </div>
                  </div>
                  <span className="text-[12.5px] text-[var(--faint)]">
                    {Number(cap) - Number(booked)} left
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="span-3" delay={0.08}>
            <h3 className="lp-h3">Bring your spreadsheet</h3>
            <p className="lp-body max-w-[44ch]">
              Import members from a sheet: name, phone, plan and join date. Opening balances keep your reports right from
              day one, and everything exports back out.
            </p>
            <div className="lp-card-visual">
              <div className="overflow-hidden rounded-xl border border-[var(--line)] text-[13px]">
                <div className="grid grid-cols-[1.3fr_1fr_0.9fr] bg-[var(--card-hi)] px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-[var(--faint)]">
                  <span>Name</span>
                  <span>Plan</span>
                  <span>Joined</span>
                </div>
                {[
                  ["Ishita Rao", "Monthly", "12 Oct"],
                  ["Kabir Shah", "Annual", "02 Jan"],
                  ["Meera Nair", "Quarterly", "19 Aug"],
                ].map((r) => (
                  <div key={r[0]} className="grid grid-cols-[1.3fr_1fr_0.9fr] border-t border-[var(--line)] px-4 py-2.5">
                    {r.map((c) => (
                      <span key={c} className="truncate">
                        {c}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Connect */

function Node({ nodeRef, icon, label, sub }: { nodeRef: RefObject<HTMLDivElement | null>; icon: ReactNode; label: string; sub: string }) {
  return (
    <div className="lp-node">
      <div ref={nodeRef} className="lp-node-icon">
        {icon}
      </div>
      <div className="lp-node-label">{label}</div>
      <div className="lp-node-sub">{sub}</div>
    </div>
  );
}

function Connect() {
  const box = useRef<HTMLDivElement>(null);
  const core = useRef<HTMLDivElement>(null);
  const owner = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const trainer = useRef<HTMLDivElement>(null);
  const member = useRef<HTMLDivElement>(null);
  const remind = useRef<HTMLDivElement>(null);
  const plus = useRef<HTMLDivElement>(null);

  return (
    <section className="lp-section">
      <div className="lp-wrap">
        <div className="lp-section-head lp-section-head--center">
          <span className="lp-eyebrow">One system</span>
          <h2 className="lp-h2">
            Every seat in the gym, <span className="lp-serif">on the same page.</span>
          </h2>
          <p className="lp-lead max-w-[54ch]">
            The owner, the front desk, trainers and members all work from one live record, so nobody is chasing a
            different version of the truth.
          </p>
        </div>

        <div ref={box} className="lp-connect">
          <Ripple mainCircleSize={130} numCircles={6} mainCircleOpacity={0.14} />
          <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-y-12 gap-x-4">
            <div className="grid gap-12 justify-items-start">
              <Node nodeRef={owner} icon={<LayoutDashboard size={24} />} label="Owner" sub="Money, renewals, reports" />
              <Node nodeRef={desk} icon={<Monitor size={24} />} label="Front desk" sub="Check-in, dues, enquiries" />
              <Node nodeRef={trainer} icon={<Dumbbell size={24} />} label="Trainers" sub="Plans, sessions, notes" />
            </div>
            <div className="lp-node">
              <div ref={core} className="lp-node-icon lp-node-core">
                2+
              </div>
              <div className="lp-node-label">TwoPlus</div>
            </div>
            <div className="grid gap-12 justify-items-end">
              <Node nodeRef={member} icon={<Smartphone size={24} />} label="Members" sub="Workouts, food, bookings" />
              <Node nodeRef={remind} icon={<MessageCircle size={24} />} label="Reminders" sub="WhatsApp, one tap" />
              <Node nodeRef={plus} icon={<Sparkles size={24} />} label="Plus" sub="App, exercise and diet help" />
            </div>
          </div>
          {[owner, desk, trainer].map((r, i) => (
            <AnimatedBeam
              key={`l${i}`}
              containerRef={box}
              fromRef={r}
              toRef={core}
              curvature={(i - 1) * -40}
              gradientStartColor="#7c78ff"
              gradientStopColor="#4fe0c0"
              pathColor="currentColor"
              pathOpacity={0.12}
              duration={4}
              delay={i * 0.6}
            />
          ))}
          {[member, remind, plus].map((r, i) => (
            <AnimatedBeam
              key={`r${i}`}
              containerRef={box}
              fromRef={r}
              toRef={core}
              reverse
              curvature={(i - 1) * -40}
              gradientStartColor="#4fe0c0"
              gradientStopColor="#7c78ff"
              pathColor="currentColor"
              pathOpacity={0.12}
              duration={4}
              delay={0.3 + i * 0.6}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- Member app */

const TOUR = [
  {
    src: "/marketing/app-today.jpg",
    alt: "Today screen: today's workout, a weekly streak, membership days left and dues.",
    title: "Today, at a glance",
    body: "Their workout for the day, the week's streak, days left on the plan and anything they owe.",
  },
  {
    src: "/marketing/app-workout.jpg",
    alt: "Workout screen: an elapsed timer, the plan's exercises with sets and reps, rest timer buttons and Finish workout.",
    title: "Log every set",
    body: "The coach's plan, set by set, with a rest timer. Records and history build up on their own.",
  },
  {
    src: "/marketing/app-body.jpg",
    alt: "Train tab: a 3D body shaded by training volume and a list of muscle groups with set counts.",
    title: "See what they trained, in 3D",
    body: "Brighter means more work. Tap a muscle for their exercises and what else works it.",
  },
  {
    src: "/marketing/app-food.jpg",
    alt: "Food screen: a calorie ring, protein, carbs and fat, Scan meal and Add manually buttons, and a water tracker.",
    title: "Food and water, simply",
    body: "Calories and macros against a daily target, a meal photo or a quick manual entry, and water.",
  },
  {
    src: "/marketing/app-classes.jpg",
    alt: "Classes tab: upcoming classes with seats left and Book a spot buttons.",
    title: "Book a class in one tap",
    body: "Seats left at a glance, a waitlist when it is full, and notices from your gym.",
  },
  {
    src: "/marketing/app-plus.jpg",
    alt: "Plus chat: the member asks for a 3-day beginner plan and Plus answers with a full-body plan.",
    title: "Plus, a coach in their pocket",
    body: "App help and general exercise and diet tips, in English, Hindi or Hinglish. Not medical advice.",
  },
];

function MemberApp() {
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const el of steps.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section className="lp-section" id="members">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <span className="lp-eyebrow">The member app</span>
          <h2 className="lp-h2">
            An app your members <span className="lp-serif lp-grad">actually open.</span>
          </h2>
          <p className="lp-lead max-w-[58ch]">
            Four themes, each in light and dark, built for the Android phones your members already carry.
          </p>
        </div>

        <div className="lp-tour">
          <div className="lp-tour-steps">
            {TOUR.map((t, i) => (
              <div
                key={t.src}
                ref={(el) => {
                  steps.current[i] = el;
                }}
                data-i={i}
                className="lp-tour-step"
                data-active={i === active}
              >
                <span className="lp-step-num">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="lp-h3 lp-tour-title">{t.title}</h3>
                <p className="lp-body">{t.body}</p>
                <div className="lp-phone-img lp-tour-inline">
                  <img src={t.src} alt={t.alt} width={780} height={1688} loading="lazy" />
                </div>
              </div>
            ))}
          </div>
          <div className="lp-tour-stage" aria-hidden="true">
            <div className="lp-tour-sticky">
              <div className="lp-tour-glow" />
              <div className="lp-phone-img lp-tour-phone">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.img
                    key={TOUR[active].src}
                    src={TOUR[active].src}
                    alt=""
                    width={780}
                    height={1688}
                    initial={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                </AnimatePresence>
              </div>
              <div className="lp-tour-dots">
                {TOUR.map((t, i) => (
                  <span key={t.src} data-on={i === active} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- Floor */

// Unsplash photos (Unsplash License), served from their CDN.
function photo(id: string, w: number) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
}
const FLOOR = [
  { id: "photo-1534438327276-14e5300c3a48", label: "The floor" },
  { id: "photo-1599058917212-d750089bc07e", label: "Classes" },
  { id: "photo-1571019613454-1cb2f99b2d8b", label: "Personal training" },
  { id: "photo-1583454110551-21f2fa2afe61", label: "The front desk rush" },
];

function Floor() {
  return (
    <section className="lp-section">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <span className="lp-eyebrow">Made for the floor</span>
          <h2 className="lp-h2">
            Built for a gym at 7 a.m., <span className="lp-serif">not an office.</span>
          </h2>
          <p className="lp-lead max-w-[56ch]">
            Big touch targets, phone-first screens and short flows, because most check-ins happen at the door with a
            queue behind them.
          </p>
        </div>
        <div className="lp-floor">
          {FLOOR.map((f, i) => (
            <BlurFade key={f.id} inView delay={i * 0.08} className="lp-floor-item">
              <figure>
                <img
                  src={photo(f.id, 700)}
                  srcSet={`${photo(f.id, 500)} 500w, ${photo(f.id, 900)} 900w`}
                  sizes="(max-width: 760px) 50vw, 25vw"
                  alt=""
                  loading="lazy"
                  width={700}
                  height={900}
                />
                <figcaption>{f.label}</figcaption>
              </figure>
            </BlurFade>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- Fits */

function Fits() {
  const orbit = (icon: ReactNode, label: string) => (
    <span className="lp-orbit-chip" title={label}>
      {icon}
    </span>
  );
  return (
    <section className="lp-section">
      <div className="lp-wrap lp-fits">
        <div className="lp-section-head content-center">
          <span className="lp-eyebrow">Fits how you already work</span>
          <h2 className="lp-h2">
            Rupees, UPI, WhatsApp <span className="lp-serif">and spreadsheets.</span>
          </h2>
          <ul className="lp-fits-list">
            {[
              [<BadgeIndianRupee key="a" size={17} />, "Record cash, UPI, card and bank transfers"],
              [<MessageCircle key="b" size={17} />, "Renewal and dues reminders on WhatsApp, one tap each"],
              [<ReceiptIndianRupee key="c" size={17} />, "GST invoices with your GSTIN and SAC code"],
              [<FileSpreadsheet key="d" size={17} />, "Import from a sheet, export everything back out"],
              [<Smartphone key="e" size={17} />, "Desk in any browser, member app built for Android"],
            ].map(([icon, text], i) => (
              <li key={i}>
                <span className="lp-fits-icon">{icon}</span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="lp-orbit" aria-hidden="true">
          <div className="lp-node-icon lp-node-core">2+</div>
          <OrbitingCircles radius={175} iconSize={48} duration={28}>
            {orbit(<MessageCircle size={20} />, "WhatsApp")}
            {orbit(<BadgeIndianRupee size={20} />, "UPI")}
            {orbit(<ReceiptIndianRupee size={20} />, "GST")}
            {orbit(<FileSpreadsheet size={20} />, "Spreadsheet")}
            {orbit(<Smartphone size={20} />, "Android")}
          </OrbitingCircles>
          <OrbitingCircles radius={95} iconSize={40} duration={20} reverse>
            {orbit(<Banknote size={18} />, "Cash")}
            {orbit(<CreditCard size={18} />, "Card")}
            {orbit(<CalendarDays size={18} />, "Classes")}
          </OrbitingCircles>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- Switch */

function Switch() {
  const steps = [
    ["01", "Import your members", "Upload the sheet you use today. Plans, phone numbers and join dates come across."],
    ["02", "Add your team", "Invite the front desk and trainers. Each role sees only what it needs."],
    ["03", "Open the doors", "Check people in, collect dues and hand members the app the same day."],
  ];
  return (
    <section className="lp-section">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <span className="lp-eyebrow">Switching</span>
          <h2 className="lp-h2">
            Three steps <span className="lp-serif">to switch over.</span>
          </h2>
        </div>
        <div className="lp-steps">
          {steps.map(([n, t, b], i) => (
            <BlurFade key={n} inView delay={i * 0.08}>
              <div className="lp-step">
                <span className="lp-step-num">{n}</span>
                <h3 className="lp-h3">{t}</h3>
                <p className="lp-body">{b}</p>
              </div>
            </BlurFade>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- FAQ */

function Faq() {
  return (
    <section className="lp-section" id="questions">
      <div className="lp-wrap grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="lp-section-head content-start">
          <span className="lp-eyebrow">Questions</span>
          <h2 className="lp-h2">
            Straight <span className="lp-serif">answers.</span>
          </h2>
          <p className="lp-body">
            Something else on your mind? Ask in the demo request and we will answer it on the call.
          </p>
        </div>
        <div className="lp-faq lg:mt-0">
          {QUESTIONS.map((item) => (
            <details key={item.q}>
              <summary>
                {item.q}
                <Plus size={20} aria-hidden="true" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- Talk */

function Talk() {
  return (
    <section className="lp-wrap" id="talk" aria-labelledby="lp-talk-title">
      <div className="lp-cta">
        <FlickeringGrid
          className="lp-cta-grid"
          squareSize={3}
          gridGap={7}
          color="#4fe0c0"
          maxOpacity={0.18}
          flickerChance={0.08}
        />
        <Particles className="lp-cta-particles" quantity={60} ease={70} size={0.5} color="#9dfbe6" />
        <div className="relative grid content-start gap-5">
          <span className="lp-eyebrow">Request a demo</span>
          <h2 id="lp-talk-title" className="lp-h2">
            Want us to <span className="lp-serif lp-grad">show you?</span>
          </h2>
          <p className="lp-lead">
            Leave a number and we will call to set up a short walkthrough with your own plans and prices.
          </p>
          <ul className="grid gap-3 p-0 text-[15px] text-[var(--muted)]" style={{ listStyle: "none" }}>
            {["About 20 minutes, on a call or in person", "We help import your member list", "No card, no commitment"].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <Users size={16} className="text-[var(--mint-text)]" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
          <a className="lp-btn lp-btn--ghost mt-3 justify-self-start" href="/demo?role=owner">
            Or try the live demo now
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <div className="lp-form-card">
          <DemoRequest />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- Footer */

function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap flex flex-wrap items-center gap-x-8 gap-y-4">
        <a href="#top" className="flex items-center gap-2.5 font-semibold text-[var(--text)]">
          <span className="lp-logo-mark" aria-hidden="true">
            2+
          </span>
          TwoPlus
        </a>
        <span>Gym management for independent gyms in India.</span>
        <nav className="ml-auto flex flex-wrap gap-6" aria-label="Footer">
          <a href="/login">Sign in</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/delete-account">Delete account</a>
        </nav>
      </div>
      <div className="lp-wrap mt-6 text-[12.5px]">
        © {new Date().getFullYear()} TwoPlus. 3D model: BodyParts3D, © DBCLS, CC BY 4.0.
      </div>
    </footer>
  );
}
