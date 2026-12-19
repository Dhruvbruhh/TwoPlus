import React, { useCallback } from "react";
import { Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";
import { useReducedMotion } from "../lib/feedback";
import { color, font, radius, space, type } from "../lib/theme";

/**
 * A pressable that answers the finger: it shrinks slightly while held and
 * springs back on release. The whole app's buttons, cards and rows use this
 * through `ui.tsx`, so the physical feel is identical everywhere.
 *
 * The scale never goes below 0.96 (below that it reads as a glitch) and the
 * whole motion is skipped when the system asks for reduced motion, where the
 * pressed state still dims so the tap is confirmed.
 */
export function PressableScale({
  children,
  style,
  pressedScale = 0.97,
  disabled,
  contentStyle,
  ...rest
}: PressableProps & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
  /** Layout for the pressable itself, e.g. so a button's whole capsule is the tap target. */
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const held = useSharedValue(0);

  const onIn = useCallback(() => {
    if (!reduced) held.value = withTiming(1, { duration: 90 });
  }, [held, reduced]);
  const onOut = useCallback(() => {
    held.value = withTiming(0, { duration: 140 });
  }, [held]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - held.value * (1 - pressedScale) }],
  }));

  return (
    <Animated.View style={[anim, style]}>
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={(e) => {
          onIn();
          rest.onPressIn?.(e);
        }}
        onPressOut={(e) => {
          onOut();
          rest.onPressOut?.(e);
        }}
        style={({ pressed }) => [contentStyle, pressed && reduced ? { opacity: 0.7 } : null]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Swipe a row to the right to complete it. Used for the next set in a workout:
 * the thumb stays on the row, and the drag is a bigger, more forgiving target
 * than a small button when hands are shaky mid-set. A tap still works, so the
 * gesture is an accelerator, never the only route.
 *
 * Vertical scrolling wins over a mostly-vertical drag (activeOffsetX), and the
 * gesture is off entirely under Reduce motion, where the row is a plain button.
 */
export function SwipeToComplete({
  children,
  onComplete,
  label = "Complete set",
  disabled,
  style,
}: {
  children: React.ReactNode;
  onComplete: () => void;
  label?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const THRESHOLD = 76;

  const pan = Gesture.Pan()
    .enabled(!reduced && !disabled)
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      x.value = Math.max(0, Math.min(THRESHOLD + 24, e.translationX));
    })
    .onEnd(() => {
      if (x.value >= THRESHOLD) {
        // Snap to the end, hold the completed look briefly, then reset. The
        // whole sequence lives on the UI thread (worklet-safe): no timer, and
        // the caller is told only after the row has visually completed.
        x.value = withSequence(
          withTiming(THRESHOLD + 12, { duration: 90 }),
          withDelay(
            170,
            withTiming(0, { duration: 160 }, (finished) => {
              if (finished) runOnJS(onComplete)();
            }),
          ),
        );
      } else {
        x.value = withSpring(0, { stiffness: 320, damping: 28 });
      }
    });

  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const track = useAnimatedStyle(() => ({ opacity: Math.min(1, x.value / THRESHOLD) }));

  const body = (
    <View style={[{ borderRadius: radius.md, overflow: "hidden" }, style]}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            flexDirection: "row",
            alignItems: "center",
            paddingLeft: space.lg,
            backgroundColor: color.successSoft,
          },
          track,
        ]}
      >
        <Ionicons name="checkmark-circle" size={20} color={color.success} />
        <Text
          maxFontSizeMultiplier={1.8}
          style={[type.smallStrong, { marginLeft: space.sm, color: color.success, fontFamily: font.semi }]}
        >
          {label}
        </Text>
      </Animated.View>
      <Animated.View style={anim}>{children}</Animated.View>
    </View>
  );

  if (reduced || disabled) return body;
  return <GestureDetector gesture={pan}>{body}</GestureDetector>;
}

/**
 * List entry: rows fade and rise 8pt into place, staggered a touch so a stack
 * of cards reads as one movement rather than a pop. Under Reduce motion only
 * the fade remains.
 */
export function Reveal({
  children,
  index = 0,
  style,
}: {
  children: React.ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const delay = Math.min(index, 6) * 40;
  return (
    <Animated.View
      style={style}
      entering={reduced ? undefined : FadeInDown.duration(260).delay(delay)}
    >
      {children}
    </Animated.View>
  );
}


/**
 * Screen section entrance: fades and rises 10pt, staggered, and replays each
 * time `visit` changes (Screen bumps it when the tab comes into focus). It
 * animates in place instead of remounting, so nothing inside reloads.
 */
export function Stagger({
  children,
  index,
  visit,
  style,
}: {
  children: React.ReactNode;
  index: number;
  visit: number;
  /** A fragment child arrives as several sections in one wrapper; pass the screen's gap. */
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  React.useEffect(() => {
    if (reduced) {
      p.value = 1;
      return;
    }
    p.value = 0;
    p.value = withDelay(Math.min(index, 7) * 45, withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) }));
  }, [visit, index, reduced, p]);
  const anim = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 10 }, { scale: 0.985 + p.value * 0.015 }],
  }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}
