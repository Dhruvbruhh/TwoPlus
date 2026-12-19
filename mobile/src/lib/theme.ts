import { Appearance, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
/**
 * TwoPlus member app design tokens: "Chalk and Volt".
 *
 * One source of truth for colour, spacing, radius, type and motion. Four
 * palettes: Solid and Glass, each in light and dark. The member picks one under
 * You > Appearance; it is saved on the device and applied before first render.
 *
 * Solid: chalk canvas, opaque cards. Glass: translucent panes with a bright
 * edge over a fixed colour field (Backdrop). Ink is the action colour in light,
 * near-white in dark. Volt is a highlight that only sits on the dark hero
 * surface or behind dark text; never text on a light surface. Every text
 * colour clears 4.5:1 in all four themes (tests/theme-contrast.test.mjs).
 *
 * `color`, `glass` and `inkCard` are mutated in place on a theme change. Read
 * them at render time, or wrap module-level styles in themed().
 */

const solidLight = {
  canvas: "#F4F2EE",
  surface: "#FFFFFF",
  // Kept names from the glass theme: a raised step is now a quiet tint.
  surfaceRaised: "#F7F5F1",
  surfaceOverlay: "#FFFFFF",
  surfaceSolid: "#FFFFFF",
  sunken: "#EAE7E1",
  scrim: "rgba(21,23,26,0.42)",
  sheetScrim: "rgba(21,23,26,0.5)",
  highlight: "inset 0 0 0 0 transparent",
  // Soft two-layer lift: cards read as paper on a table.
  depth: "0 1px 1px rgba(21,23,26,0.04), 0 2px 6px rgba(21,23,26,0.04), 0 12px 28px rgba(21,23,26,0.06), inset 0 1px 0 rgba(255,255,255,0.9)",
  field: "#F4F2EE",
  // Surface recipes. Solid themes use opaque fills; glass themes swap these.
  paneFill: "#FFFFFF",
  paneEdge: "rgba(21,23,26,0.06)",
  controlFill: "#FFFFFF",
  controlEdge: "rgba(21,23,26,0.13)",
  barFill: "#FFFFFF",
  barEdge: "#E6E2DB",
  barShadow: "0 -1px 0 rgba(21,23,26,0.04), 0 8px 28px rgba(21,23,26,0.10)",
  heroFill: "#15171A",
  heroEdge: "transparent",
  heroShadow: "0 2px 4px rgba(21,23,26,0.10), 0 14px 34px rgba(21,23,26,0.24), inset 0 1px 0 rgba(255,255,255,0.10)",
  ring: "rgba(21,23,26,0.10)",
  // Backdrop colour field: three soft blobs. "transparent" draws nothing.
  blobA: "transparent",
  blobB: "transparent",
  blobC: "transparent",
  ink: "#15171A",
  inkRaised: "#22252A",

  text: "#15171A",
  textMuted: "#545A61",
  textFaint: "#646A71",

  // Text and icons on an ink surface.
  onInk: "#FFFFFF",
  onInkMuted: "#A9B0B6",

  // Ink is the action colour. `accentText` is a link or selected label on light.
  accent: "#15171A",
  accentBright: "#15171A",
  accentText: "#15171A",
  accentSoft: "rgba(21,23,26,0.07)",
  onAccent: "#FFFFFF",

  volt: "#C8F135",
  voltSoft: "rgba(200,241,53,0.22)",
  onVolt: "#15171A",

  // Metric family: each fitness family owns one hue.
  mint: "#187245",
  mintSoft: "#E2F1E8",
  peach: "#9C4C0C",
  peachSoft: "#F8E9DC",
  pink: "#B0306A",
  pinkSoft: "#F7E1EB",
  blue: "#2B57C9",
  blueSoft: "#E3EAFA",
  // The streak flame: bright on ink, readable on light.
  flame: "#E8590C",

  success: "#187245",
  successSoft: "#E2F1E8",
  warning: "#975600",
  warningSoft: "#FBEBD3",
  danger: "#BF3328",
  dangerSoft: "#F9E2DF",
  info: "#2B57C9",
  infoSoft: "#E3EAFA",

  line: "#E6E2DB",
  lineStrong: "#D3CEC5",

  // Tab bar and sheets: solid white.
  glass: "#FFFFFF",
  glassBorder: "#E6E2DB",
  glassCard: "#FFFFFF",

  warningLine: "rgba(151,86,0,0.35)",
  // Google's mark keeps its own brand colour; it is never used as an accent.
  brandGoogle: "#4285F4",
};


export type Palette = { [K in keyof typeof solidLight]: string };

/** Dark solid: near-black canvas, raised charcoal cards, light text; status hues lifted to read on dark. */
const solidDark: Palette = {
  ...solidLight,
  canvas: "#0E1012",
  surface: "#181B1F",
  surfaceRaised: "#1F2328",
  surfaceOverlay: "#1F2328",
  surfaceSolid: "#181B1F",
  sunken: "#23272D",
  scrim: "rgba(0,0,0,0.6)",
  sheetScrim: "rgba(0,0,0,0.66)",
  depth: "0 1px 2px rgba(0,0,0,0.4), 0 10px 28px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",
  field: "#121417",
  ink: "#24282E",
  inkRaised: "#2C3138",
  text: "#F1F2F3",
  textMuted: "#B0B7BE",
  textFaint: "#959DA5",
  accent: "#F1F2F3",
  accentBright: "#F1F2F3",
  accentText: "#F1F2F3",
  accentSoft: "rgba(255,255,255,0.08)",
  onAccent: "#111316",
  voltSoft: "rgba(200,241,53,0.16)",
  mint: "#4CC38A",
  mintSoft: "rgba(76,195,138,0.16)",
  peach: "#F0A060",
  peachSoft: "rgba(240,160,96,0.16)",
  pink: "#F27AB2",
  pinkSoft: "rgba(242,122,178,0.16)",
  blue: "#8AAEFF",
  blueSoft: "rgba(138,174,255,0.16)",
  flame: "#FF7A33",
  success: "#4CC38A",
  successSoft: "rgba(76,195,138,0.16)",
  warning: "#F2A541",
  warningSoft: "rgba(242,165,65,0.16)",
  danger: "#FF7A6E",
  dangerSoft: "rgba(255,122,110,0.16)",
  info: "#8AAEFF",
  infoSoft: "rgba(138,174,255,0.16)",
  line: "#2A2E34",
  lineStrong: "#3A3F46",
  glass: "#181B1F",
  glassBorder: "#2A2E34",
  glassCard: "#181B1F",
  warningLine: "rgba(242,165,65,0.4)",
  paneFill: "#181B1F",
  paneEdge: "rgba(255,255,255,0.06)",
  controlFill: "#1F2328",
  controlEdge: "#3A3F46",
  barFill: "#15181B",
  barEdge: "#2A2E34",
  barShadow: "0 -1px 0 rgba(0,0,0,0.3), 0 8px 28px rgba(0,0,0,0.4)",
  heroFill: "#24282E",
  heroEdge: "rgba(255,255,255,0.08)",
  heroShadow: "0 14px 34px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)",
  ring: "rgba(255,255,255,0.14)",
};

/**
 * Light glass: frosted white panes over a fixed colour field. Panes stay at
 * least 62% white so text keeps 4.5:1 over the brightest blob.
 */
const glassLight: Palette = {
  ...solidLight,
  canvas: "#EEF0EC",
  sunken: "rgba(21,23,26,0.06)",
  depth: "0 8px 28px rgba(40,48,70,0.10), inset 0 1px 0 rgba(255,255,255,0.9)",
  field: "rgba(255,255,255,0.7)",
  paneFill: "rgba(255,255,255,0.62)",
  paneEdge: "rgba(255,255,255,0.85)",
  controlFill: "rgba(255,255,255,0.55)",
  controlEdge: "rgba(255,255,255,0.9)",
  barFill: "rgba(255,255,255,0.72)",
  barEdge: "rgba(255,255,255,0.9)",
  barShadow: "0 10px 34px rgba(40,48,70,0.16), inset 0 1px 0 rgba(255,255,255,0.9)",
  heroFill: "rgba(21,23,26,0.86)",
  heroEdge: "rgba(255,255,255,0.14)",
  heroShadow: "0 14px 36px rgba(21,23,26,0.28), inset 0 1px 0 rgba(255,255,255,0.12)",
  line: "rgba(21,23,26,0.08)",
  blobA: "rgba(200,241,53,0.50)",
  blobB: "rgba(120,170,255,0.34)",
  textFaint: "#575D64",
  blobC: "rgba(255,150,195,0.34)",
};

/** Dark glass: smoked panes over a deep, dim colour field. */
const glassDark: Palette = {
  ...solidDark,
  canvas: "#0A0C0F",
  sunken: "rgba(255,255,255,0.07)",
  depth: "0 10px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)",
  field: "rgba(255,255,255,0.06)",
  paneFill: "rgba(30,34,40,0.55)",
  paneEdge: "rgba(255,255,255,0.10)",
  controlFill: "rgba(255,255,255,0.06)",
  controlEdge: "rgba(255,255,255,0.12)",
  barFill: "rgba(22,25,30,0.66)",
  barEdge: "rgba(255,255,255,0.10)",
  barShadow: "0 10px 34px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)",
  heroFill: "rgba(8,10,12,0.62)",
  heroEdge: "rgba(255,255,255,0.12)",
  heroShadow: "0 14px 36px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.10)",
  line: "rgba(255,255,255,0.08)",
  blobA: "rgba(200,241,53,0.16)",
  textFaint: "#A3ABB3",
  blobB: "rgba(70,110,255,0.34)",
  blobC: "rgba(190,60,160,0.26)",
};

export type ThemeStyle = "solid" | "glass";
export type ThemeMode = "light" | "dark" | "system";
const palettes: Record<`${ThemeStyle}-${"light" | "dark"}`, Palette> = {
  "solid-light": solidLight,
  "solid-dark": solidDark,
  "glass-light": glassLight,
  "glass-dark": glassDark,
};

/** Live tokens. Mutated in place by applyTheme; read them at render time or inside themed(). */
export const color: Palette = { ...solidLight };

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 22,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

/**
 * Type ramp for a 390pt phone. Display is the one hero number per screen.
 * Line heights are ~1.35x for body copy and tighter for display.
 */
export const type = {
  display: { fontSize: 44, lineHeight: 46, fontWeight: "700" as const, letterSpacing: -1.4 },
  h1: { fontSize: 30, lineHeight: 35, fontWeight: "700" as const, letterSpacing: -0.9 },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: "700" as const, letterSpacing: -0.5 },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: "600" as const, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: "400" as const },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: "600" as const },
  small: { fontSize: 14, lineHeight: 19, fontWeight: "400" as const },
  smallStrong: { fontSize: 14, lineHeight: 19, fontWeight: "600" as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const, letterSpacing: 0.1 },
  mono: { fontSize: 13, lineHeight: 18, fontWeight: "600" as const, letterSpacing: 0 },
  /** Arm's-length numerals for the live run clock: the one text read while moving. */
  timer: { fontSize: 76, lineHeight: 84, fontWeight: "700" as const, letterSpacing: -2 },
} as const;

/**
 * Font families, one per weight. They live here rather than in `ui.tsx` so the
 * motion primitives can set type without importing the whole component kit.
 * Never pair a `fontWeight` with these: Android resolves the pair inconsistently.
 */
export const font = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semi: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 340,
} as const;

/** Minimum tap target. 44pt is the iOS floor and comfortable on Android. */
export const HIT = 44;

/** Standard screen padding, so gutters line up across every tab. */
export const gutter = space.xl;

/**
 * Surface presets. The names are kept from the glass theme so every screen
 * picked up the new look at once; each is now a solid surface.
 */
/**
 * Background blur for glass surfaces. Web gets a real backdrop blur; native
 * relies on the translucent fill over the fixed Backdrop.
 * shortcut: no per-card native blur (one BlurView per card costs frames in long lists); add it on iOS if devices show headroom.
 */
const frost = (px: number) =>
  (theme.style === "glass" && Platform.OS === "web" ? { backdropFilter: `blur(${px}px) saturate(170%)` } : {}) as object;

function makeGlass() {
  return {
    // Cards, bands, empty states.
    pane: { backgroundColor: color.paneFill, borderWidth: 1, borderColor: color.paneEdge, boxShadow: color.depth, ...frost(22) },
    // Secondary buttons, chips, segments.
    control: { backgroundColor: color.controlFill, borderWidth: 1, borderColor: color.controlEdge, ...frost(14) },
    // The tab bar and sheets.
    bar: { backgroundColor: color.barFill, borderWidth: 1, borderColor: color.barEdge, boxShadow: color.barShadow, ...frost(26) },
    // Primary action lift.
    glow: { boxShadow: "0 6px 16px rgba(21,23,26,0.18)" },
    // Text fields: recessed.
    well: { backgroundColor: color.field, borderWidth: 1, borderColor: color.line },
  };
}

function makeInkCard() {
  return {
    backgroundColor: color.heroFill,
    borderWidth: 1,
    borderColor: color.heroEdge,
    boxShadow: color.heroShadow,
    ...frost(24),
  };
}

/** Current theme. `dark` is the resolved mode; `version` bumps on every change. */
export const theme = {
  style: "solid" as ThemeStyle,
  mode: "light" as ThemeMode,
  dark: false,
  version: 0,
};

export const glass = makeGlass();
/** The hero surface (Today's workout, member pass, figures band). Dark in every theme. */
export const inkCard = makeInkCard();

const STORE_KEY = "twoplus.theme";
const listeners = new Set<() => void>();

function readSaved(): { style: ThemeStyle; mode: ThemeMode } {
  try {
    const raw =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(STORE_KEY)
        : SecureStore.getItem(STORE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (v && (v.style === "solid" || v.style === "glass") && ["light", "dark", "system"].includes(v.mode)) return v;
  } catch {
    // Unreadable or missing: fall back to the default.
  }
  return { style: "solid", mode: "light" };
}

function save(style: ThemeStyle, mode: ThemeMode) {
  const raw = JSON.stringify({ style, mode });
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(STORE_KEY, raw);
    else SecureStore.setItem(STORE_KEY, raw);
  } catch {
    // Not fatal: the theme still applies for this session.
  }
}

function resolve(style: ThemeStyle, mode: ThemeMode) {
  const dark = mode === "system" ? Appearance.getColorScheme() === "dark" : mode === "dark";
  theme.style = style;
  theme.mode = mode;
  theme.dark = dark;
  Object.assign(color, palettes[`${style}-${dark ? "dark" : "light"}`]);
  Object.assign(glass, makeGlass());
  Object.assign(inkCard, makeInkCard());
  theme.version += 1;
}

/** Switch theme, save it on this device, and tell subscribers (the root layout remounts the screens). */
export function applyTheme(style: ThemeStyle, mode: ThemeMode) {
  resolve(style, mode);
  save(style, mode);
  listeners.forEach((l) => l());
}

export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Module-level styles that read tokens. The factory re-runs on first read after
 * a theme change, so `s.card` always matches the live theme.
 */
export function themed<T extends object>(make: () => T): T {
  let seen = -1;
  let cache = {} as T;
  return new Proxy({} as T, {
    get(_, key) {
      if (seen !== theme.version) {
        cache = make();
        seen = theme.version;
      }
      return (cache as Record<string | symbol, unknown>)[key];
    },
  });
}

// Apply the saved choice before any screen renders, and follow the phone's
// setting while the mode is "system".
{
  const saved = readSaved();
  resolve(saved.style, saved.mode);
  Appearance.addChangeListener(() => {
    if (theme.mode !== "system") return;
    resolve(theme.style, theme.mode);
    listeners.forEach((l) => l());
  });
}
