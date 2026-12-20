import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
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
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.sunken} strokeWidth={stroke} fill="none" />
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
  fromMin = false,
  summary,
}: {
  points: VolumePoint[];
  height?: number;
  unit?: string;
  /** Scale bars across the values' own range, for figures like body weight that never start at 0. */
  fromMin?: boolean;
  /** Middle caption; defaults to the best value. */
  summary?: string;
}) {
  const width = 300;
  if (points.length < 2) return null;
  const max = Math.max(...points.map((p) => p.value), 1);
  const min = Math.min(...points.map((p) => p.value));
  const lo = fromMin ? min - Math.max(max - min, 1) * 0.5 : 0;
  // Bars stay slim when there are few points, spread across the full width.
  const barW = Math.min(32, Math.max(6, (width - 6 * (points.length - 1)) / points.length));
  const gap = (width - barW * points.length) / (points.length - 1);

  return (
    <View accessible accessibilityLabel={summary ? `${points.length} entries. ${summary}` : `Volume across ${points.length} sessions, highest ${Math.round(max)} ${unit}`}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Line x1={0} y1={height - 1} x2={width} y2={height - 1} stroke={color.line} strokeWidth={1} />
        {points.map((p, i) => {
          const h = Math.max(3, ((p.value - lo) / (max - lo || 1)) * (height - 8));
          return (
            <GrowBar
              key={`${p.label}-${i}`}
              index={i}
              x={i * (barW + gap)}
              base={height}
              h={h}
              width={barW}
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
          {summary ?? `${Math.round(max).toLocaleString()} ${unit} best`}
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

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** A bar that grows up from the baseline, staggered left to right. */
function GrowBar({ index, x, base, h, width, fill }: { index: number; x: number; base: number; h: number; width: number; fill: string }) {
  const reduced = useReducedMotion();
  const g = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    g.value = reduced ? 1 : withDelay(Math.min(index, 12) * 35, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
  }, [h, index, reduced, g]);
  const props = useAnimatedProps(() => ({ y: base - h * g.value, height: h * g.value }));
  return <AnimatedRect x={x} width={width} rx={3} fill={fill} animatedProps={props} />;
}
