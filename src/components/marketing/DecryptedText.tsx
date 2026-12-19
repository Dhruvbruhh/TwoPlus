import { useEffect, useRef } from "react";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&*+=<>/";

function scramble(text: string, revealed: number) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (i < revealed || ch === " ") out += ch;
    else out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  }
  return out;
}

/** Letters churn through mono glyphs, then settle into the real words, once. */
export function DecryptedText({ text, delay = 0 }: { text: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = text;
      return;
    }

    el.textContent = scramble(text, 0);
    let timer = 0;
    let step = 0;
    const wait = window.setTimeout(() => {
      timer = window.setInterval(() => {
        step += 1;
        el.textContent = scramble(text, step);
        if (step > text.length) {
          window.clearInterval(timer);
          el.textContent = text;
        }
      }, 36);
    }, delay);

    return () => {
      window.clearTimeout(wait);
      window.clearInterval(timer);
    };
  }, [text, delay]);

  return (
    <span ref={ref} className="mk-scramble" aria-hidden="true">
      {text}
    </span>
  );
}
