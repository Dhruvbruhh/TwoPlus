import { useEffect, useRef } from "react";

const RAMP = " .:-=+*#%@";
const FONT_SIZE = 12;
const FRAME_MS = 70;

/**
 * A slow ASCII plasma field, drawn behind the hero. One fillText per row
 * because the grid is monospace, so a 50-row frame costs 50 calls, not 5000.
 * Reduced motion gets a single still frame.
 */
export function AsciiBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cols = 0;
    let rows = 0;
    let cellW = FONT_SIZE * 0.62;
    let cellH = FONT_SIZE * 1.08;
    let dpr = 1;

    const size = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${FONT_SIZE}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = "top";
      cellW = FONT_SIZE * 0.62;
      cellH = FONT_SIZE * 1.08;
      cols = Math.ceil(rect.width / cellW);
      rows = Math.ceil(rect.height / cellH);
    };

    const render = (t: number) => {
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.fillStyle = "rgba(79, 227, 193, 0.26)";
      for (let y = 0; y < rows; y++) {
        let line = "";
        for (let x = 0; x < cols; x++) {
          const v =
            Math.sin(x * 0.18 + t * 0.9) +
            Math.sin(y * 0.26 - t * 0.6) +
            Math.sin((x + y) * 0.11 + t * 0.5) +
            Math.sin(Math.hypot(x - cols / 2, y - rows / 2) * 0.14 - t * 1.1);
          const step = Math.round(((v + 4) / 8) * (RAMP.length - 1));
          line += RAMP[Math.max(0, Math.min(RAMP.length - 1, step))];
        }
        ctx.fillText(line, 0, y * cellH);
      }
    };

    size();

    if (reduce) {
      render(7);
      const ro = new ResizeObserver(() => {
        size();
        render(7);
      });
      ro.observe(canvas);
      return () => ro.disconnect();
    }

    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      render(now / 1000);
    };
    frame = requestAnimationFrame(loop);

    const ro = new ResizeObserver(size);
    ro.observe(canvas);

    // A hidden tab should not keep painting.
    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className="mk-ascii" aria-hidden="true" />;
}
