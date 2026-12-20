import React, { useEffect, useRef, useState } from "react";
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, font, glass, motion, theme, themed } from "../lib/theme";
import { haptic, useReducedMotion } from "../lib/feedback";

/**
 * Bottom tab bar: five labelled destinations. Solid themes dock it; glass
 * themes float it as a frosted pill. The selected tab's
 * icon sits on a volt pill (ink on volt, 13.8:1) and its label turns ink; the
 * rest are muted. Labels are always on screen: icons alone made members guess.
 * The bar sits in the layout flow, so screens never scroll underneath it.
 */

const PILL_W = 56;

export type TabIcon = keyof typeof Ionicons.glyphMap;
type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** Floating "Ask Plus" button that sits just above the bar, on every tab. */
function AskPlus({ style }: { style: { right: number } }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push("/assistant");
      }}
      accessibilityRole="button"
      accessibilityLabel="Ask Plus, the app assistant"
      style={[s.askPlus, style]}
    >
      <Ionicons name="sparkles" size={22} color={color.onAccent} />
    </Pressable>
  );
}

export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => descriptors[r.key]?.options.tabBarIcon);
  const activeKey = state.routes[state.index]?.key;
  // -1 on hidden routes (Coach, Tools): no tab is selected, so no pill.
  const found = routes.findIndex((r) => r.key === activeKey);
  const activeIndex = Math.max(0, found);
  const floating = theme.style === "glass";
  const padH = floating ? 4 : 6;

  // The volt pill slides to the selected tab (spring) instead of jumping.
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const itemW = width ? (width - padH * 2) / routes.length : 0;
  const target = padH + activeIndex * itemW + (itemW - PILL_W) / 2;
  const x = useSharedValue(target);
  const placed = useRef(false);
  useEffect(() => {
    if (!itemW) return;
    // First measured position: place it, do not slide in from the edge.
    if (!placed.current || reduced) x.value = target;
    else x.value = withSpring(target, { damping: 18, stiffness: 220, mass: 0.7 });
    placed.current = true;
  }, [target, itemW, reduced, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  if (floating) {
    return (
      <View
        style={[s.floating, { bottom: Math.max(insets.bottom, 10) }]}
        accessibilityRole="tablist"
      >
        <AskPlus style={{ right: 0 }} />
        {routes.map((route) => {
          const { options } = descriptors[route.key];
          // found < 0 means the current route is not a tab: draw none active.
          const focused = found >= 0 && route.key === activeKey;
          const label = options.title ?? route.name;
          return (
            <Animated.View
              key={route.key}
              layout={reduced ? undefined : LinearTransition.duration(motion.base)}
              style={s.glassSlot}
            >
              <Pressable
                onPress={() => {
                  const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                  haptic.selection();
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
                onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: focused }}
                style={({ pressed }) => [s.glassItem, pressed && !focused ? { opacity: 0.7 } : null]}
              >
                <View style={[s.glassPill, focused ? s.glassPillOn : s.glassPillOff]}>
                  {focused ? (
                    <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={s.glassLabel}>
                      {label}
                    </Text>
                  ) : null}
                  <View style={[s.glassCircle, focused ? s.glassCircleOn : null]}>
                    {options.tabBarIcon!({ focused, color: focused ? color.accent : color.text, size: 22 })}
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    );
  }

  return (
    <View
      style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <AskPlus style={{ right: 14 }} />
      {itemW && found >= 0 ? <Animated.View pointerEvents="none" style={[s.indicator, pill]} /> : null}
      {routes.map((route) => {
        const { options } = descriptors[route.key];
        const focused = route.key === activeKey;
        const label = options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              haptic.selection();
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
            onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            style={({ pressed }) => [s.item, pressed && !focused ? { opacity: 0.6 } : null]}
          >
            <View style={[s.pill, focused && !itemW ? s.pillOn : null]}>
              {options.tabBarIcon!({ focused, color: focused ? color.onVolt : color.textMuted, size: 22 })}
            </View>
            <Text
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              style={[s.label, { color: focused ? color.text : color.textMuted, fontFamily: focused ? font.semi : font.medium }]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: color.barFill,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.barEdge,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  // Glass themes: a frosted pill floating over the content.
  askPlus: {
    position: "absolute",
    top: -64,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.accent,
    boxShadow: "0 8px 22px rgba(0,0,0,0.28)",
  },
  floating: {
    ...glass.bar,
    position: "absolute",
    left: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 30,
    borderCurve: "continuous",
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  glassSlot: { flexShrink: 1, minWidth: 48, alignItems: "center", justifyContent: "center" },
  glassItem: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  glassPill: {
    height: 48,
    borderRadius: 24,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  glassPillOn: {
    backgroundColor: color.accent,
    borderWidth: 1,
    borderColor: color.accent,
    paddingLeft: 12,
    paddingRight: 4,
    gap: 6,
    boxShadow: "0 6px 18px rgba(0,0,0,0.28)",
  },
  glassPillOff: {
    width: 48,
    backgroundColor: color.controlFill,
    borderWidth: 1,
    borderColor: color.controlEdge,
  },
  glassCircle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  glassCircleOn: { backgroundColor: color.onAccent },
  glassLabel: { color: color.onAccent, fontFamily: font.semi, fontSize: 12.5, lineHeight: 16, flexShrink: 1 },
  item: { flex: 1, alignItems: "center", gap: 3, minHeight: 52 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  pillOn: { backgroundColor: color.volt },
  indicator: { position: "absolute", top: 8, left: 0, width: PILL_W, height: 30, borderRadius: 15, backgroundColor: color.volt },
  label: { fontSize: 11.5, lineHeight: 14 },
}));
