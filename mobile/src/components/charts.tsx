import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import Animated, { useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import { color, space } from "../lib/theme";
import { useReducedMotion } from "../lib/feedback";
import { T } from "./ui";

/**
 * Two charts, both plain SVG: a ring for "how much of this week's goal is
 * done" and bars for "how much I lifted, session by session".
 *
 * Only two series of ink ever appear (the accent and a faint track), the
 * bars are drawn from the member's own sessions, and a chart with fewer than
 * two points is not drawn at all: one bar is not a trend.
 */

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Ring gauge. `progress` 0..1; children sit in the middle. */
export function Ring({
  progress,
  size = 76,
  stroke = 7,
  children,
  accessibilityLabel,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
  accessibilityLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const reduced = useReducedMotion();
  const fill = useSharedValue(reduced ? clamped : 0);

  useEffect(() => {
    fill.value = reduced ? clamped : withTiming(clamped, { duration: 420 });
  }, [clamped, reduced, fill]);

  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - fill.value) }));

  return (
    <View
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.line} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color.accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          animatedProps={props}
          // Start at twelve o'clock instead of three.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export type VolumePoint = { label: string; value: number; muted?: boolean };

/**
 * Volume per session, oldest to newest. Height is scaled to the biggest bar so
 * the shape is readable on a phone; exact numbers live in the caption row
 * rather than on every bar.
 */
export function VolumeBars({
  points,
  height = 96,
  unit = "kg",
}: {
  points: VolumePoint[];
  height?: number;
  unit?: string;
}) {
  const width = 300;
  if (points.length < 2) return null;
  const max = Math.max(...points.map((p) => p.value), 1);
  const gap = 6;
  const barW = Math.max(6, (width - gap * (points.length - 1)) / points.length);

  return (
    <View accessible accessibilityLabel={`Volume across ${points.length} sessions, highest ${Math.round(max)} ${unit}`}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Line x1={0} y1={height - 1} x2={width} y2={height - 1} stroke={color.line} strokeWidth={1} />
        {points.map((p, i) => {
          const h = Math.max(3, (p.value / max) * (height - 8));
          return (
            <Rect
              key={`${p.label}-${i}`}
              x={i * (barW + gap)}
              y={height - h}
              width={barW}
              height={h}
              rx={3}
              fill={p.muted ? color.line : color.accent}
            />
          );
        })}
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: space.xs }}>
        <T variant="caption" tone="faint">
          {points[0].label}
        </T>
        <T variant="caption" tone="faint">
          {Math.round(max).toLocaleString()} {unit} best
        </T>
        <T variant="caption" tone="faint">
          {points[points.length - 1].label}
        </T>
      </View>
    </View>
  );
}

/** Small caption under a chart: percentage change from the first point. */
export function Trend({ from, to, unit }: { from: number; to: number; unit: string }) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from <= 0) return null;
  const pct = Math.round(((to - from) / from) * 100);
  return (
    <T variant="caption" tone={pct >= 0 ? "success" : "muted"}>
      {pct >= 0 ? "+" : ""}
      {pct}% {unit} since your first
    </T>
  );
}
