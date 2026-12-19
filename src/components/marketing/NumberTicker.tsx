import { useEffect, useState } from "react";

const REDUCE = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts a figure up on mount and again whenever the figure changes. */
export function NumberTicker({ text, duration = 900 }: { text: string; duration?: number }) {
  const match = /^(\D*)([\d,]+)(\D*)$/.exec(text);
  const target = match ? Number(match[2].replace(/,/g, "")) : 0;
  const prefix = match?.[1] ?? "";
  const suffix = match?.[3] ?? "";
  const format = (value: number) =>
    `${prefix}${Math.round(value).toLocaleString("en-IN")}${suffix}`;

  const [shown, setShown] = useState(() =>
    match && !REDUCE() ? format(0) : text,
  );

  useEffect(() => {
    if (!match || REDUCE()) {
      setShown(text);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setShown(format(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setShown(text);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, duration]);

  return <span className="mk-ticker">{shown}</span>;
}
