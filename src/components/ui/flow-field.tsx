import { useEffect, useRef } from "react";

// Our own flowing gradient (after feralui's "Flow" study, not its code): a few soft colour
// pools drift on slow, offset sine paths, painted onto a tiny canvas and blurred up by CSS.
// Only animates while on screen and the tab is visible; reduced motion gets one still frame.
type Props = { colors: string[]; base?: string; speed?: number; className?: string };

const W = 96;
const H = 60;

export function FlowField({ colors, base = "transparent", speed = 1, className = "" }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = W;
    canvas.height = H;

    // Each pool gets its own orbit so the field never repeats in an obvious loop.
    const pools = colors.map((c, i) => ({
      c,
      x: 0.2 + ((i * 0.37) % 0.7),
      y: 0.25 + ((i * 0.53) % 0.6),
      ax: 0.18 + (i % 3) * 0.06,
      ay: 0.14 + (i % 2) * 0.08,
      fx: 0.11 + i * 0.023,
      fy: 0.09 + i * 0.031,
      p: i * 1.7,
      r: 0.55 + (i % 3) * 0.12,
    }));

    const paint = (t: number) => {
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H);
      if (base !== "transparent") {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, W, H);
      }
      for (const q of pools) {
        const x = (q.x + q.ax * Math.sin(t * q.fx + q.p)) * W;
        const y = (q.y + q.ay * Math.cos(t * q.fy + q.p * 1.3)) * H;
        const r = q.r * W * (0.9 + 0.1 * Math.sin(t * 0.07 + q.p));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, q.c);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
    };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = false;
    let last = 0;
    let clock = 8;
    const tick = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      // ~24fps is plenty for a slow field and keeps phones cool.
      if (now - last > 40) {
        clock += ((now - last) / 1000) * speed;
        last = now;
        paint(clock);
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!still && visible && !document.hidden && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    paint(clock);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      start();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", start);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", start);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [colors, base, speed]);

  return <canvas ref={ref} className={`flow-field ${className}`} aria-hidden="true" />;
}
