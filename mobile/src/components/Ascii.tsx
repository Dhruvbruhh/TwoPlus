import React, { useEffect, useState } from "react";
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { color, font } from "../lib/theme";
import { useReducedMotion } from "../lib/feedback";

/**
 * Decorative ASCII art: a cheap animated monospace field for the login hero
 * and empty states, plus a ruled divider. Text only, no canvas, no SVG.
 */

const RAMP = " .:-=+*#%@";
const ACCENT_AT = RAMP.length - 3; // # % @ only

/** Soft plasma in 0..1 at cell (x, y), drifting with time t. */
function field(x: number, y: number, t: number) {
  const v =
    Math.sin(x * 0.45 + t * 1.6) * 0.5 +
    Math.sin(y * 0.62 - t * 1.1) * 0.35 +
    Math.sin((x + y) * 0.3 + t * 0.7) * 0.15;
  return (v + 1) / 2;
}

/** Fixed side-view dumbbell: bar, a plate each end, a cap above and below each plate. */
function dumbbell(width: number, height: number): (string | null)[][] {
  const g: (string | null)[][] = Array.from({ length: height }, () => Array<string | null>(width).fill(null));
  const cx = Math.floor(width / 2);
  const my = Math.floor(height / 2);
  const put = (y: number, x: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      if (y >= 0 && y < height && x + i >= 0 && x + i < width) g[y][x + i] = text[i];
    }
  };
  put(my, cx - 9, "[####]");
  put(my, cx - 3, "======");
  put(my, cx + 3, "[####]");
  put(my - 1, cx - 8, "[##]");
  put(my - 1, cx + 4, "[##]");
  put(my + 1, cx - 8, "[##]");
  put(my + 1, cx + 4, "[##]");
  return g;
}

type Cell = { ch: string; accent: boolean };

function buildGrid(variant: "pulse" | "dumbbell", width: number, height: number, t: number): Cell[][] {
  const solid = variant === "dumbbell" ? dumbbell(width, height) : null;
  const grid: Cell[][] = [];
  for (let y = 0; y < height; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < width; x++) {
      const fixed = solid?.[y]?.[x];
      if (fixed) {
        row.push({ ch: fixed, accent: fixed !== " " });
        continue;
      }
      // Behind the dumbbell the field stays quiet so the drawing reads.
      const v = field(x, y, t) * (variant === "dumbbell" ? 0.3 : 1);
      const i = Math.min(RAMP.length - 1, Math.floor(v * RAMP.length));
      row.push({ ch: RAMP[i], accent: i >= ACCENT_AT });
    }
    grid.push(row);
  }
  return grid;
}

function runs(row: Cell[]) {
  const out: { text: string; accent: boolean }[] = [];
  for (const c of row) {
    const last = out[out.length - 1];
    if (last && last.accent === c.accent) last.text += c.ch;
    else out.push({ text: c.ch, accent: c.accent });
  }
  return out;
}

export function AsciiField({
  variant = "pulse",
  width = 34,
  height = 12,
  color: ink = color.textFaint,
  accent = color.volt,
  label,
  style,
  size = 10,
}: {
  /** Font size in pt; line height follows at 1.15x. */
  size?: number;
  variant?: "pulse" | "dumbbell";
  width?: number;
  height?: number;
  color?: string;
  accent?: string;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setTick((n) => n + 1), 83);
    return () => clearInterval(id);
  }, [reduced]);
  const grid = buildGrid(variant, width, height, reduced ? 0 : tick * 0.083);
  return (
    <View
      style={style}
      accessible={!!label}
      accessibilityLabel={label}
      importantForAccessibility={label ? "yes" : "no-hide-descendants"}
    >
      {grid.map((row, y) => (
        <Text
          key={y}
          accessible={false}
          allowFontScaling={false}
          style={{ fontFamily: font.mono, fontSize: size, lineHeight: size * 1.15, color: ink }}
        >
          {runs(row).map((r, i) => (
            <Text key={i} style={r.accent ? { color: accent, fontFamily: font.monoBold } : undefined}>
              {r.text}
            </Text>
          ))}
        </Text>
      ))}
    </View>
  );
}

export function AsciiRule({ chars = 40, style }: { chars?: number; style?: StyleProp<TextStyle> }) {
  const line = Array.from({ length: chars }, (_, i) => (i % 4 === 3 ? "+" : "─")).join(" ");
  return (
    <Text
      numberOfLines={1}
      ellipsizeMode="clip"
      accessible={false}
      allowFontScaling={false}
      style={[{ fontFamily: font.mono, fontSize: 10, lineHeight: 12, letterSpacing: 1, color: color.lineStrong }, style]}
    >
      {line}
    </Text>
  );
}
