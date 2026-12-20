import React from "react";
import { View } from "react-native";
import Svg, { Circle, Rect } from "react-native-svg";
import { color, space } from "../lib/theme";
import type { MuscleGroup, MuscleVolume } from "../lib/muscles";
import { T } from "./ui";

/**
 * Schematic front/back body. Each block is a muscle group, shaded from the
 * resting surface colour to the accent by how much it was trained. Not an
 * anatomical drawing: a readable map of where the work went.
 */

type Region = { g: MuscleGroup; x: number; y: number; w: number; h: number };

// viewBox 0 0 100 190, centre x = 50.
const FRONT: Region[] = [
  { g: "shoulders", x: 20, y: 26, w: 16, h: 9 },
  { g: "shoulders", x: 64, y: 26, w: 16, h: 9 },
  { g: "chest", x: 34, y: 26, w: 32, h: 16 },
  { g: "biceps", x: 18, y: 36, w: 10, h: 22 },
  { g: "biceps", x: 72, y: 36, w: 10, h: 22 },
  { g: "forearms", x: 15, y: 60, w: 10, h: 22 },
  { g: "forearms", x: 75, y: 60, w: 10, h: 22 },
  { g: "core", x: 37, y: 44, w: 26, h: 26 },
  { g: "legs", x: 33, y: 74, w: 15, h: 42 },
  { g: "legs", x: 52, y: 74, w: 15, h: 42 },
  { g: "calves", x: 34, y: 120, w: 13, h: 36 },
  { g: "calves", x: 53, y: 120, w: 13, h: 36 },
];

const BACK: Region[] = [
  { g: "shoulders", x: 20, y: 26, w: 16, h: 9 },
  { g: "shoulders", x: 64, y: 26, w: 16, h: 9 },
  { g: "back", x: 34, y: 26, w: 32, h: 30 },
  { g: "triceps", x: 18, y: 36, w: 10, h: 24 },
  { g: "triceps", x: 72, y: 36, w: 10, h: 24 },
  { g: "glutes", x: 35, y: 60, w: 30, h: 16 },
  { g: "legs", x: 33, y: 78, w: 15, h: 40 },
  { g: "legs", x: 52, y: 78, w: 15, h: 40 },
  { g: "calves", x: 34, y: 122, w: 13, h: 36 },
  { g: "calves", x: 53, y: 122, w: 13, h: 36 },
];

function Figure({ regions, vol, max, label }: { regions: Region[]; vol: Map<MuscleGroup, number>; max: number; label: string }) {
  // One accent, rising in opacity with the work done: ink, the app's action
  // colour, never a second brand hue.
  const fill = (g: MuscleGroup) => {
    const v = vol.get(g) ?? 0;
    if (v <= 0 || max <= 0) return color.sunken;
    const o = 0.24 + 0.76 * (v / max);
    // Theme text colour (always #RRGGBB) at rising opacity: reads on every canvas.
    const t = color.text;
    return `rgba(${parseInt(t.slice(1, 3), 16)},${parseInt(t.slice(3, 5), 16)},${parseInt(t.slice(5, 7), 16)},${o.toFixed(2)})`;
  };
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <Svg width="100%" height={200} viewBox="0 0 100 190" accessibilityLabel={`${label} body muscle map`}>
        <Circle cx={50} cy={14} r={10} fill={color.sunken} />
        {regions.map((r, i) => (
          <Rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={4} fill={fill(r.g)} />
        ))}
      </Svg>
      <T variant="caption" tone="faint" style={{ marginTop: space.xs }}>
        {label}
      </T>
    </View>
  );
}

export function MuscleBody({ volumes }: { volumes: MuscleVolume[] }) {
  const vol = new Map<MuscleGroup, number>(volumes.map((v) => [v.group, v.volume]));
  const max = volumes.reduce((m, v) => Math.max(m, v.volume), 0);
  return (
    <View style={{ flexDirection: "row", gap: space.md }}>
      <Figure regions={FRONT} vol={vol} max={max} label="Front" />
      <Figure regions={BACK} vol={vol} max={max} label="Back" />
    </View>
  );
}
