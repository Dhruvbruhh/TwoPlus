import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type TextStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgGradient, Rect, Stop } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "../lib/feedback";
import { color, radius, space } from "../lib/theme";
import { T } from "./ui";

/**
 * Motion effects, written natively for this app after patterns in the free
 * web kits from the resource library (Magic UI's Number Ticker, Shimmer
 * Button, Border Beam and Confetti; Sonner's toasts). Those kits are web React
 * and Tailwind, so none of their code is used: each effect here is a small
 * Reanimated or SVG version. Every effect steps aside under Reduce motion.
 */

// ---------------------------------------------------------------- NumberTicker

/** A number that counts from its last value to the new one (ease-out, 700 ms). */
export function NumberTicker({
  value,
  format = (n) => Math.round(n).toLocaleString(),
  variant,
  tone,
  style,
}: {
  value: number;
  format?: (n: number) => string;
  variant?: React.ComponentProps<typeof T>["variant"];
  tone?: React.ComponentProps<typeof T>["tone"];
  style?: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const from = useRef(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = from.current;
    const t0 = Date.now();
    let frame = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - t0) / 700);
      const eased = 1 - (1 - p) ** 3;
      setShown(start + (value - start) * eased);
      if (p < 1) frame = requestAnimationFrame(step);
      else from.current = value;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <T variant={variant} tone={tone} style={[{ fontVariant: ["tabular-nums"] }, style]}>
      {format(shown)}
    </T>
  );
}

// ----------------------------------------------------------------------- Shine

/**
 * A soft band of light that sweeps across its parent every few seconds. Put it
 * inside an overflow-hidden, rounded surface (Button does this with `shine`).
 */
export function Shine({ every = 3200, strength = 0.55, duration = 900 }: { every?: number; strength?: number; duration?: number }) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(-1);
  useEffect(() => {
    if (reduced || !w) return;
    x.value = withRepeat(
      withSequence(withTiming(-1, { duration: 0 }), withDelay(every, withTiming(1, { duration, easing: Easing.inOut(Easing.quad) }))),
      -1,
    );
  }, [reduced, w, every, duration, x]);
  const band = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * w }, { skewX: "-20deg" }] }));
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, width: "45%", left: "27%" }, band]}>
        <LinearGradient
          colors={["rgba(255,255,255,0)", `rgba(255,255,255,${strength})`, "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

// ------------------------------------------------------------------ BorderBeam

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/**
 * A short beam of light travelling round the edge of its parent, for the one
 * surface that should feel alive (the member pass). Absolute fill; the parent
 * sets the radius.
 */
export function BorderBeam({ rounded = radius.lg, duration = 6000, beam = 90 }: { rounded?: number; duration?: number; beam?: number }) {
  const reduced = useReducedMotion();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const offset = useSharedValue(0);
  const perimeter = size.w && size.h ? 2 * (size.w + size.h - 4 * rounded) + 2 * Math.PI * rounded : 0;

  useEffect(() => {
    if (reduced || !perimeter) return;
    offset.value = 0;
    offset.value = withRepeat(withTiming(-perimeter, { duration, easing: Easing.linear }), -1);
  }, [reduced, perimeter, duration, offset]);

  const props = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={onLayout}>
      {!reduced && perimeter ? (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <SvgGradient id="beam" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={color.volt} stopOpacity={0} />
              <Stop offset="0.5" stopColor={color.volt} stopOpacity={1} />
              <Stop offset="1" stopColor={color.volt} stopOpacity={0.2} />
            </SvgGradient>
          </Defs>
          <AnimatedRect
            x={0.75}
            y={0.75}
            width={size.w - 1.5}
            height={size.h - 1.5}
            rx={rounded}
            fill="none"
            stroke="url(#beam)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeDasharray={[beam, perimeter - beam]}
            animatedProps={props}
          />
        </Svg>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------- Shared

/** A tiny store for app-wide one-shot effects (toasts, confetti). */
function channel<T>() {
  let value: T | null = null;
  const subs = new Set<() => void>();
  return {
    emit(v: T) {
      value = v;
      subs.forEach((s) => s());
    },
    subscribe(s: () => void) {
      subs.add(s);
      return () => {
        subs.delete(s);
      };
    },
    get: () => value,
  };
}

// ----------------------------------------------------------------------- Toast

type ToastMsg = { id: number; text: string; tone: "success" | "info" | "warning" };
const toasts = channel<ToastMsg>();
let toastId = 0;

/** A short confirmation at the bottom of the screen, gone after 2.4 s. For news, not for errors that need a decision. */
export function toast(text: string, tone: ToastMsg["tone"] = "success") {
  toasts.emit({ id: ++toastId, text, tone });
}

/** Mount once at the root. */
export function ToastHost() {
  const msg = useSyncExternalStore(toasts.subscribe, toasts.get);
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState<ToastMsg | null>(null);
  const y = useSharedValue(40);
  const o = useSharedValue(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!msg) return;
    setVisible(msg);
    y.value = reduced ? 0 : 40;
    o.value = withTiming(1, { duration: 160 });
    if (!reduced) y.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) });
    const t = setTimeout(() => {
      o.value = withTiming(0, { duration: 200 });
      if (!reduced) y.value = withTiming(20, { duration: 200 });
    }, 2400);
    const clear = setTimeout(() => setVisible(null), 2700);
    return () => {
      clearTimeout(t);
      clearTimeout(clear);
    };
  }, [msg, o, y, reduced]);

  const anim = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }] }));
  if (!visible) return null;
  const icon = visible.tone === "success" ? "checkmark-circle" : visible.tone === "warning" ? "alert-circle" : "information-circle";
  const tint = visible.tone === "success" ? color.volt : visible.tone === "warning" ? color.warning : color.onInk;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[s.toast, { bottom: Math.max(insets.bottom, 12) + 96 }, anim]}
    >
      <Ionicons name={icon} size={20} color={tint} />
      <T variant="smallStrong" tone="onInk" style={{ flexShrink: 1 }}>
        {visible.text}
      </T>
    </Animated.View>
  );
}

// -------------------------------------------------------------------- Confetti

const bursts = channel<number>();
let burstId = 0;

/** A short confetti burst from the top of the screen, for a real milestone (a finished workout). */
export function celebrate() {
  bursts.emit(++burstId);
}

const PIECES = 36;
const HUES = () => [color.volt, "#7FB2FF", "#FF8FC0", "#FFB547", color.onInk];

/** Mount once at the root. */
export function ConfettiHost() {
  const id = useSyncExternalStore(bursts.subscribe, bursts.get);
  const reduced = useReducedMotion();
  const [live, setLive] = useState<number | null>(null);
  const [w, setW] = useState(0);

  useEffect(() => {
    if (!id || reduced) return;
    setLive(id);
    const t = setTimeout(() => setLive(null), 2600);
    return () => clearTimeout(t);
  }, [id, reduced]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {live && w
        ? Array.from({ length: PIECES }, (_, i) => <Piece key={`${live}-${i}`} i={i} width={w} />)
        : null}
    </View>
  );
}

function Piece({ i, width }: { i: number; width: number }) {
  // Deterministic spread per index so the burst looks scattered without Math.random in render.
  const seed = (i * 9301 + 49297) % 233280;
  const r = seed / 233280;
  const x0 = width * (0.15 + 0.7 * r);
  const drift = (r - 0.5) * 160;
  const fall = useSharedValue(0);
  useEffect(() => {
    fall.value = withDelay(i * 18, withTiming(1, { duration: 1700 + r * 700, easing: Easing.out(Easing.quad) }));
  }, [fall, i, r]);
  const anim = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, fall.value - 0.75) * 4,
    transform: [
      { translateX: x0 + drift * fall.value },
      { translateY: -20 + fall.value * 640 },
      { rotate: `${(r * 2 - 1) * 540 * fall.value}deg` },
    ],
  }));
  const hues = HUES();
  return (
    <Animated.View
      style={[
        { position: "absolute", top: 0, left: 0, width: 7, height: 12, borderRadius: 2, backgroundColor: hues[i % hues.length] },
        anim,
      ]}
    />
  );
}

const s = StyleSheet.create({
  toast: {
    position: "absolute",
    alignSelf: "center",
    maxWidth: "88%",
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: "rgba(19,33,60,0.92)",
    boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
  },
});

