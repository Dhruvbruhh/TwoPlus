import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { useRouter } from "expo-router";
import { color, font, glass, gutter, HIT, inkCard, motion, radius, space, theme, themed, type } from "../lib/theme";
import { haptic, useReducedMotion } from "../lib/feedback";
import { whatsappUrl } from "../lib/desk-rules";
import { PressableScale, Stagger } from "./Motion";
import { useIsFocused } from "expo-router";
import { Shine } from "./effects";
import { AsciiField } from "./Ascii";

/**
 * Shared primitives. Every screen composes these rather than styling raw
 * Text/View, which is what keeps spacing and type consistent across tabs.
 *
 * Type is applied here and nowhere else: one `fontFamily` per weight, never
 * `fontWeight` alongside it, because Android resolves that pair inconsistently.
 */

const family = font;

const weightFamily: Record<string, string> = {
  "400": family.regular,
  "500": family.medium,
  "600": family.semi,
  "650": family.semi,
  "700": family.bold,
};

export type Variant = keyof typeof type;

/**
 * Text follows the system font size, bounded per role so a 200% setting
 * grows body copy generously but cannot push a stat row or title off the
 * screen.
 */
const maxScale: Record<Variant, number> = {
  display: 1.2,
  h1: 1.3,
  h2: 1.4,
  h3: 1.6,
  body: 1.8,
  bodyStrong: 1.8,
  small: 1.8,
  smallStrong: 1.8,
  caption: 1.6,
  mono: 1.6,
  timer: 1.2,
};
const headings = new Set<Variant>(["display", "h1", "h2", "h3", "timer"]);

// Headings and the hero number: Space Grotesk. Everything else, numbers and
// captions included, is weight-matched Inter: monospace read as code, not as
// a gym app. Numbers stay aligned with tabular figures instead.
const variantFamily: Partial<Record<Variant, string>> = {
  display: family.display,
  h1: family.display,
  h2: family.display,
  h3: family.displaySemi,
  mono: family.semi,
  timer: family.display,
  caption: family.medium,
};

export function T({
  variant = "body",
  tone = "text",
  style,
  children,
  numberOfLines,
  align,
  accessibilityLiveRegion,
}: {
  variant?: Variant;
  tone?: "text" | "muted" | "faint" | "accent" | "success" | "danger" | "warning" | "onInk" | "onInkMuted" | "volt";
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
  numberOfLines?: number;
  align?: "left" | "center" | "right";
  /** Announce changes to this text (errors, save confirmations) on Android and web. */
  accessibilityLiveRegion?: "none" | "polite" | "assertive";
}) {
  const base = type[variant];
  const toneColor =
    tone === "onInk"
      ? color.onInk
      : tone === "onInkMuted"
        ? color.onInkMuted
        : tone === "volt"
          ? color.volt
          : tone === "text"
      ? color.text
      : tone === "muted"
        ? color.textMuted
        : tone === "faint"
          ? color.textFaint
          : tone === "accent"
            ? color.accentText
            : tone === "success"
              ? color.success
              : tone === "danger"
                ? color.danger
                : color.warning;

  const face = variantFamily[variant];

  return (
    <Text
      numberOfLines={numberOfLines}
      maxFontSizeMultiplier={maxScale[variant]}
      accessibilityLiveRegion={accessibilityLiveRegion}
      accessibilityRole={headings.has(variant) ? "header" : undefined}
      style={[
        base,
        { fontFamily: face ?? weightFamily[String(base.fontWeight)] ?? family.regular, color: toneColor },
        // The named families are single-weight: drop the ramp's fontWeight.
        face ? { fontWeight: undefined } : null,
        variant === "mono" || variant === "timer" ? { fontVariant: ["tabular-nums"] } : null,
        align ? { textAlign: align } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/**
 * Screen background. Solid themes: the plain canvas. Glass themes: three soft
 * colour blobs that stay fixed while content scrolls over them, which is what
 * gives the frosted panes something to frost.
 */
const BLOBS = [
  { key: "blobA", cx: 8, cy: 22, r: 62 },
  { key: "blobB", cx: 96, cy: 92, r: 58 },
  { key: "blobC", cx: 14, cy: 176, r: 64 },
] as const;

export function Backdrop() {
  const field = color.blobA !== "transparent";
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: color.canvas }]} pointerEvents="none">
      {field ? (
        <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="xMidYMid slice">
          <Defs>
            {BLOBS.map((b) => (
              <RadialGradient key={b.key} id={b.key} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={color[b.key]} stopOpacity={1} />
                <Stop offset="1" stopColor={color[b.key]} stopOpacity={0} />
              </RadialGradient>
            ))}
          </Defs>
          {BLOBS.map((b) => (
            <Circle key={b.key} cx={b.cx} cy={b.cy} r={b.r} fill={`url(#${b.key})`} />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/**
 * Real frosted-glass fill: blurs whatever sits behind it. Lives as an
 * absolute-fill layer inside an overflow-hidden, rounded surface, with the
 * content drawn after it. Used on the floating nav and the login card, the two
 * surfaces with scrolling content behind them.
 */
export function Frost({ intensity = 36, tint = "light", style }: { intensity?: number; tint?: "dark" | "light" | "default"; style?: StyleProp<ViewStyle> }) {
  return <BlurView intensity={intensity} tint={tint} style={[StyleSheet.absoluteFill, style]} pointerEvents="none" />;
}

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const inner = <View style={[s.card, style]}>{children}</View>;
  if (!onPress) return inner;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: color.line }}
      pressedScale={0.985}
    >
      {inner}
    </PressableScale>
  );
}

export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  contentStyle,
  edges = ["top"],
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  edges?: ("top" | "bottom")[];
}) {
  // Every screen's sections rise in, staggered, each time the screen comes into focus.
  const focused = useIsFocused();
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    if (focused) setVisit((v) => v + 1);
  }, [focused]);
  const body = (
    <View style={[{ padding: gutter, gap: space.lg }, contentStyle]}>
      {React.Children.toArray(children).map((child, i) => (
        <Stagger key={(child as { key?: React.Key }).key ?? i} index={i} visit={visit} style={{ gap: space.lg }}>
          {child}
        </Stagger>
      ))}
    </View>
  );
  const Container = Platform.OS === "web" ? View : SafeAreaView;
  return (
    <Container style={s.screen} edges={edges}>
      <Backdrop />
      {scroll ? (
        // iOS needs padding so focused inputs clear the keyboard; Android
        // resizes the window itself (adjustResize).
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: space.huge }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          // Must be a RefreshControl element itself, not a wrapper: on Android
          // ScrollView clones it with the scroll view as its children, so a
          // wrapper that drops children blanks the whole screen.
          {...(onRefresh && Platform.OS !== "web"
            ? {
                refreshControl: (
                  <RefreshControl
                    refreshing={!!refreshing}
                    onRefresh={onRefresh}
                    tintColor={color.textMuted}
                    colors={[color.accent]}
                    progressBackgroundColor={color.surfaceSolid}
                  />
                ),
              }
            : {})}
        >
          {body}
        </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={{ flex: 1 }}>{body}</View>
      )}
    </Container>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading,
  disabled,
  icon,
  style,
  compact,
  shine,
}: {
  label: string;
  onPress: () => void;
  /** A light sweep every few seconds: only for the one main action on a screen. */
  shine?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "volt" | "onInk";
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const inert = disabled || loading;
  // Capsules: primary is solid ink; volt is the one bright action on an ink card;
  // onInk is a quiet outline on an ink card.
  const look: ViewStyle =
    variant === "primary"
      ? { ...s.buttonPrimary, ...(theme.style === "glass" ? s.buttonPrimaryGlass : glass.glow) }
      : variant === "volt"
        ? { backgroundColor: color.volt }
        : variant === "onInk"
          ? { backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" }
          : variant === "secondary"
            ? glass.control
            : variant === "danger"
              ? { backgroundColor: color.dangerSoft, borderWidth: 1, borderColor: color.dangerSoft }
              : { backgroundColor: "transparent" };
  const fg =
    variant === "primary"
      ? color.onAccent
      : variant === "volt"
        ? color.onVolt
        : variant === "onInk"
          ? color.onInk
          : variant === "danger"
            ? color.danger
            : color.text;

  return (
    <PressableScale
      onPress={
        inert
          ? undefined
          : () => {
              if (variant === "primary" || variant === "volt" || variant === "danger") haptic.tap();
              onPress();
            }
      }
      disabled={inert}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inert, busy: !!loading }}
      android_ripple={{ color: color.lineStrong }}
      style={[s.button, look, { minHeight: compact ? HIT : 52, opacity: inert ? 0.5 : 1 }, shine ? { overflow: "hidden" } : null, style]}
      // The whole capsule is the tap target, with icon and label on one line.
      contentStyle={{ flexGrow: 1, alignSelf: "stretch", flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: space.lg }}
    >
      {shine && !inert ? <Shine /> : null}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={17} color={fg} style={{ marginRight: space.sm }} /> : null}
          <Text
            maxFontSizeMultiplier={1.5}
            numberOfLines={1}
            style={{
              ...type.bodyStrong,
              fontFamily: family.semi,
              color: fg,
              flexShrink: 1,
            }}
          >
            {label}
          </Text>
        </>
      )}
    </PressableScale>
  );
}

export function Field({
  label,
  hint,
  error,
  icon,
  style,
  ...props
}: TextInputProps & {
  label: string;
  /** Sits inside the box, before the text: a search field reads as one at a glance. */
  icon?: keyof typeof Ionicons.glyphMap;
  hint?: string;
  error?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ gap: space.sm }, style]}>
      <T variant="smallStrong" tone="muted">
        {label}
      </T>
      <View style={{ justifyContent: "center" }}>
      <TextInput
        accessibilityLabel={error ? `${label}. ${error}` : label}
        placeholderTextColor={color.textFaint}
        selectionColor={color.accentBright}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          s.input,
          icon ? { paddingLeft: 44 } : null,
          // Focus: the rim lights up, plus a soft white halo.
          focused ? { borderColor: color.text, backgroundColor: color.surface, boxShadow: `0 0 0 3px ${color.ring}` } : null,
          error ? { borderColor: color.danger } : null,
        ]}
      />
      {icon ? (
        <View pointerEvents="none" style={{ position: "absolute", left: space.lg }}>
          <Ionicons name={icon} size={18} color={color.textMuted} />
        </View>
      ) : null}
      </View>
      {error ? (
        <T variant="small" tone="danger">
          {error}
        </T>
      ) : hint ? (
        <T variant="small" tone="faint">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={s.sectionHeader}>
      <T variant="h3">{title}</T>
      {action && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={action}
          style={{ minHeight: HIT, justifyContent: "center" }}
        >
          <T variant="smallStrong" tone="accent">
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  tone = "surface",
  icon,
}: {
  label: string;
  tone?: "surface" | "accent" | "success" | "warning" | "danger" | "info";
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const map = {
    surface: { bg: color.surfaceRaised, fg: color.textMuted },
    accent: { bg: color.accentSoft, fg: color.accentText },
    success: { bg: color.successSoft, fg: color.success },
    warning: { bg: color.warningSoft, fg: color.warning },
    danger: { bg: color.dangerSoft, fg: color.danger },
    info: { bg: color.infoSoft, fg: color.info },
  }[tone];

  // A status label: tinted fill and coloured text carry the state; no dot or outline.
  return (
    <View style={[s.chip, { backgroundColor: map.bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={map.fg} style={{ marginRight: 5 }} /> : null}
      <Text maxFontSizeMultiplier={1.4} style={{ ...type.caption, fontFamily: family.semi, color: map.fg }}>
        {label}
      </Text>
    </View>
  );
}

/** One option in a set (plan, payment method, filter). The chosen one is solid ink. */
export function ChoiceChip({
  label,
  note,
  on,
  onPress,
  disabled,
  a11yLabel,
  multi,
}: {
  label: string;
  /** A second, quieter line: a plan's price and length. */
  note?: string;
  on: boolean;
  onPress: () => void;
  disabled?: boolean;
  a11yLabel?: string;
  /** Several can be on at once: announced as a checkbox. */
  multi?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        haptic.selection();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole={multi ? "checkbox" : "button"}
      accessibilityLabel={a11yLabel ?? (note ? `${label}, ${note}` : label)}
      accessibilityState={multi ? { checked: on, disabled: !!disabled } : { selected: on, disabled: !!disabled }}
      hitSlop={4}
      style={({ pressed }) => [s.choice, on ? s.choiceOn : null, disabled ? { opacity: 0.5 } : pressed ? { opacity: 0.7 } : null]}
    >
      <T variant="smallStrong" style={{ color: on ? color.onAccent : color.text }}>
        {label}
      </T>
      {note ? (
        <T variant="caption" style={{ color: on ? color.onAccent : color.textMuted }}>
          {note}
        </T>
      ) : null}
    </Pressable>
  );
}

/** Call and WhatsApp for one person, small enough to sit at the end of a list row. */
export function ContactButtons({ name, phone }: { name: string; phone: string }) {
  const items = [
    { icon: "call-outline", label: `Call ${name}`, url: `tel:${phone}` },
    { icon: "logo-whatsapp", label: `WhatsApp ${name}`, url: whatsappUrl(phone) },
  ] as const;
  return (
    <Row>
      {items.map((it) => (
        <Pressable
          key={it.icon}
          onPress={() => void Linking.openURL(it.url)}
          accessibilityRole="button"
          accessibilityLabel={it.label}
          style={({ pressed }) => [s.contact, pressed ? { opacity: 0.6 } : null]}
        >
          <Ionicons name={it.icon} size={19} color={color.text} />
        </Pressable>
      ))}
    </Row>
  );
}

export function Stat({
  label,
  value,
  unit,
  tone = "text",
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: "text" | "accent" | "success" | "warning";
}) {
  return (
    <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
      <T variant="caption" tone="faint" numberOfLines={1}>
        {label}
      </T>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 3 }}>
        <T variant="h2" tone={tone} numberOfLines={1}>
          {value}
        </T>
        {unit ? (
          <T variant="caption" tone="faint">
            {unit}
          </T>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The CRM's figures band: solid ink, figures split by rules instead of
 * separate floating cards. Use once per screen for the headline numbers.
 */
export function HeroBand({ items }: { items: { label: string; value: string; unit?: string; note?: string }[] }) {
  return (
    <View style={s.band}>
      {items.map((it, i) => (
        <View
          key={it.label}
          style={[s.bandCell, i > 0 ? { borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.14)" } : null]}
        >
          <T variant="caption" tone="onInkMuted" numberOfLines={1}>
            {it.label}
          </T>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 3 }}>
            <T variant="h2" tone="onInk" numberOfLines={1} style={{ fontVariant: ["tabular-nums"] }}>
              {it.value}
            </T>
            {it.unit ? (
              <T variant="caption" tone="onInkMuted">
                {it.unit}
              </T>
            ) : null}
          </View>
          {it.note ? (
            <T variant="caption" tone="onInkMuted" numberOfLines={1}>
              {it.note}
            </T>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  icon = "file-tray-outline",
  title,
  body,
  action,
  onAction,
  secondary,
  onSecondary,
  compact,
}: {
  /** A row for a secondary section; the full centred version is for a screen's main content. */
  compact?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
  secondary?: string;
  onSecondary?: () => void;
}) {
  // A small centred moment: icon in a lit tile over a quiet ASCII pulse, what is missing, and the one thing that fills it.
  if (compact) {
    return (
      <View style={[s.empty, s.emptyCompact]}>
        <Row gap={space.md} style={{ alignItems: "flex-start" }}>
          <View style={s.emptyIconSmall}>
            <Ionicons name={icon} size={18} color={color.text} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="bodyStrong">{title}</T>
            <T variant="small" tone="muted">
              {body}
            </T>
          </View>
        </Row>
        {action && onAction ? (
          <Button label={action} onPress={onAction} variant="secondary" compact style={{ marginTop: space.sm, alignSelf: "stretch" }} />
        ) : null}
      </View>
    );
  }
  return (
    <View style={s.empty}>
      <View style={s.emptyArt}>
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", opacity: 0.6 }]} pointerEvents="none">
          <AsciiField variant="pulse" width={26} height={6} />
        </View>
        <View style={s.emptyIcon}>
          <Ionicons name={icon} size={24} color={theme.dark ? color.onVolt : color.onInk} />
        </View>
      </View>
      <T variant="h3" style={{ textAlign: "center" }}>
        {title}
      </T>
      <T variant="small" tone="muted" style={{ textAlign: "center", maxWidth: 300 }}>
        {body}
      </T>
      {action && onAction ? (
        <Button label={action} onPress={onAction} compact style={{ marginTop: space.md, alignSelf: "stretch" }} />
      ) : null}
      {secondary && onSecondary ? (
        <Button label={secondary} onPress={onSecondary} variant="ghost" compact style={{ alignSelf: "stretch" }} />
      ) : null}
    </View>
  );
}

export function Skeleton({ height = 16, width = "100%" as const, style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  // A light band sweeps across the placeholder (shimmer), instead of the whole block pulsing.
  return (
    <View
      accessibilityLabel="Loading"
      style={[
        { height, width, borderRadius: radius.md, borderCurve: "continuous", backgroundColor: color.sunken, overflow: "hidden" },
        style,
      ]}
    >
      <Shine every={150} duration={1100} strength={theme.dark ? 0.06 : 0.6} />
    </View>
  );
}

/**
 * Back affordance for screens reached by a push but living in the tab
 * navigator (Coach, Tools): iOS has no hardware back and no swipe-back there.
 */
export function BackButton({ label = "Back" }: { label?: string }) {
  const router = useRouter();
  const go = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (theme.style === "glass") {
    return (
      <Pressable
        onPress={go}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={8}
        style={({ pressed }) => [s.backCircle, pressed ? { opacity: 0.7 } : null]}
      >
        <Ionicons name="chevron-back" size={22} color={color.text} />
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={go}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={12}
      style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", minHeight: HIT, gap: 2, marginLeft: -6 }, pressed ? { opacity: 0.6 } : null]}
    >
      <Ionicons name="chevron-back" size={22} color={color.accentText} />
      <T variant="bodyStrong" tone="accent">{label}</T>
    </Pressable>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: color.line }} />;
}

/**
 * 0..1 progress bar in the accent colour. The fill eases to its value with a
 * scaleX transform on the native driver (never an animated width), and jumps
 * straight there under Reduce motion.
 */
export function ProgressBar({
  progress,
  style,
  onInk,
}: {
  progress: number;
  style?: StyleProp<ViewStyle>;
  /** On an ink card: volt fill on a faint white track. */
  onInk?: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const reduced = useReducedMotion();
  const [fill] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      fill.setValue(clamped);
      return;
    }
    Animated.timing(fill, { toValue: clamped, duration: motion.slow, useNativeDriver: true }).start();
  }, [clamped, reduced, fill]);
  return (
    <View
      style={[{ height: 8, borderRadius: radius.pill, backgroundColor: onInk ? "rgba(255,255,255,0.14)" : color.sunken, overflow: "hidden" }, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Animated.View
        style={{
          width: "100%",
          height: "100%",
          borderRadius: radius.pill,
          backgroundColor: onInk ? color.volt : color.accent,
          transformOrigin: "left",
          transform: [{ scaleX: fill }],
        }}
      />
    </View>
  );
}

/**
 * Spotlight pane switcher (Train, Profile), after VengeanceUI's spotlight-navbar.
 * A glass capsule of plain labels; a soft light and a thin bright line sit under
 * the selected label and spring to the next one. Scrolls sideways when large
 * text makes it wider than the screen; announces itself as a tab list.
 */
export function Segmented<K extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: K; label: string }[];
  value: K;
  onChange: (next: K) => void;
}) {
  const reduced = useReducedMotion();
  const [spots, setSpots] = useState<Partial<Record<K, { x: number; w: number }>>>({});
  const [lightX] = useState(() => new Animated.Value(0));
  const placed = useRef(false);
  const active = spots[value];

  useEffect(() => {
    if (!active) return;
    const to = active.x + active.w / 2;
    if (reduced || !placed.current) {
      lightX.setValue(to);
      placed.current = true;
    } else {
      Animated.spring(lightX, { toValue: to, stiffness: 200, damping: 20, mass: 1, useNativeDriver: true }).start();
    }
  }, [active, reduced, lightX]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={{ paddingHorizontal: gutter, flexGrow: 1 }}
      style={{ marginHorizontal: -gutter, flexGrow: 0 }}
    >
      <View style={s.spotNav}>
        {active ? (
          <>
            <Animated.View pointerEvents="none" style={[s.spotGlow, { width: active.w, transform: [{ translateX: Animated.subtract(lightX, active.w / 2) }] }]} />
          </>
        ) : null}
        {items.map((p) => {
          const on = value === p.key;
          return (
            <Pressable
              key={p.key}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout;
                setSpots((prev) => (prev[p.key]?.x === x && prev[p.key]?.w === width ? prev : { ...prev, [p.key]: { x, w: width } }));
              }}
              onPress={() => {
                if (on) return;
                haptic.selection();
                onChange(p.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [s.spotItem, pressed && !on ? { opacity: 0.7 } : null]}
            >
              <T variant="smallStrong" style={{ color: on ? color.text : color.textMuted }}>
                {p.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const SPOT_GLOW = 120;

export function Row({
  children,
  style,
  gap = space.sm,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
}) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap, minWidth: 0 }, style]}>
      {children}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: {
    ...glass.pane,
    borderRadius: theme.style === "glass" ? 26 : radius.lg,
    borderCurve: "continuous",
    padding: space.lg,
    gap: space.xs,
  },
  screen: { flex: 1, backgroundColor: color.canvas },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  buttonPrimary: {
    backgroundColor: color.accent,
  },
  buttonPrimaryGlass: {
    boxShadow: "0 8px 20px rgba(0,0,0,0.30)",
  },
  backCircle: {
    ...glass.control,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 6px 18px rgba(0,0,0,0.20)",
  },
  input: {
    ...glass.well,
    minHeight: 50,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: space.lg,
    color: color.text,
    ...type.body,
    fontFamily: family.regular,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: space.sm,
    minHeight: 24,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  choice: {
    ...glass.control,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  choiceOn: { backgroundColor: color.accent, borderColor: color.accent },
  contact: {
    width: HIT,
    height: HIT,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sunken,
  },
  band: {
    ...inkCard,
    flexDirection: "row",
    borderRadius: theme.style === "glass" ? 26 : radius.lg,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  bandCell: {
    flex: 1,
    minWidth: 0,
    gap: 3,
    paddingVertical: space.lg,
    paddingHorizontal: space.md,
  },
  // A sunken track; the selected label sits on a white pill that slides.
  spotNav: {
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    padding: 4,
    backgroundColor: color.sunken,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  spotItem: { flexGrow: 1, height: 36, paddingHorizontal: space.md, alignItems: "center", justifyContent: "center", borderRadius: radius.md },
  spotGlow: {
    position: "absolute",
    left: 0,
    top: 4,
    width: SPOT_GLOW,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: theme.dark ? color.inkRaised : color.surface,
    boxShadow: "0 1px 3px rgba(14,43,58,0.12)",
  },
  empty: {
    ...glass.pane,
    gap: space.sm,
    padding: space.xl,
    paddingTop: space.lg,
    borderRadius: theme.style === "glass" ? 26 : radius.lg,
    borderCurve: "continuous",
    alignItems: "center",
  },
  emptyCompact: { alignItems: "stretch", padding: space.lg, paddingTop: space.lg },
  emptyIconSmall: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sunken,
  },
  emptyArt: { width: 168, height: 104, alignItems: "center", justifyContent: "center", marginBottom: space.xs },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.dark ? color.volt : color.heroFill,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    boxShadow: "0 8px 20px rgba(14,43,58,0.18)",
  },
}));

export const ui = { family, motion, styles: s };
