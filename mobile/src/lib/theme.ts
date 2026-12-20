import { Appearance, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { PALETTES, PALETTE_ORDER, type Palette, type ThemeColor } from "./palettes";
export { PALETTES, PALETTE_ORDER, PALETTE_NAMES } from "./palettes";
export type { Palette, ThemeColor } from "./palettes";
/**
 * TwoPlus member app design tokens.
 *
 * One source of truth for colour, spacing, radius, type and motion. Four
 * colour palettes (Indigo, Plum, Forest, Graphite), each with Solid and Glass
 * looks x Light and Dark modes. The member picks all three under
 * You > Appearance; the choice is saved on the device and applied before first
 * render. Every text colour clears 4.5:1 in all sixteen combinations
 * (tests/theme-contrast.test.mjs).
 *
 * `color`, `glass` and `inkCard` are mutated in place on a theme change. Read
 * them at render time, or wrap module-level styles in themed().
 */

export type ThemeStyle = "solid" | "glass";
export type ThemeMode = "light" | "dark" | "system";

/** Live tokens. Mutated in place by applyTheme; read them at render time or inside themed(). */
export const color: Palette = { ...PALETTES.indigo.solidLight };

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
  // Headings and the hero number: Space Grotesk. JetBrains Mono is for the ASCII art only, never UI labels.
  display: "SpaceGrotesk_700Bold",
  displaySemi: "SpaceGrotesk_600SemiBold",
  mono: "JetBrainsMono_500Medium",
  monoBold: "JetBrainsMono_700Bold",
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
    glow: { boxShadow: "0 6px 16px rgba(14,43,58,0.18)" },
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
  palette: "indigo" as ThemeColor,
  dark: false,
  version: 0,
};

export const glass = makeGlass();
/** The hero surface (Today's workout, member pass, figures band). Dark in every theme. */
export const inkCard = makeInkCard();

const STORE_KEY = "twoplus.theme";
const listeners = new Set<() => void>();

function readSaved(): { style: ThemeStyle; mode: ThemeMode; palette: ThemeColor } {
  try {
    const raw =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(STORE_KEY)
        : SecureStore.getItem(STORE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (v && (v.style === "solid" || v.style === "glass") && ["light", "dark", "system"].includes(v.mode)) {
      const palette: ThemeColor = PALETTE_ORDER.includes(v.palette) ? v.palette : "indigo";
      return { style: v.style, mode: v.mode, palette };
    }
  } catch {
    // Unreadable or missing: fall back to the default.
  }
  return { style: "solid", mode: "light", palette: "indigo" };
}

function save(style: ThemeStyle, mode: ThemeMode, palette: ThemeColor) {
  const raw = JSON.stringify({ style, mode, palette });
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(STORE_KEY, raw);
    else SecureStore.setItem(STORE_KEY, raw);
  } catch {
    // Not fatal: the theme still applies for this session.
  }
}

const VARIANTS = { solid: { light: "solidLight", dark: "solidDark" }, glass: { light: "glassLight", dark: "glassDark" } } as const;

function resolve(style: ThemeStyle, mode: ThemeMode, palette: ThemeColor) {
  const dark = mode === "system" ? Appearance.getColorScheme() === "dark" : mode === "dark";
  theme.style = style;
  theme.mode = mode;
  theme.palette = palette;
  theme.dark = dark;
  Object.assign(color, PALETTES[palette][VARIANTS[style][dark ? "dark" : "light"]]);
  Object.assign(glass, makeGlass());
  Object.assign(inkCard, makeInkCard());
  theme.version += 1;
}

/** Switch theme, save it on this device, and tell subscribers (the root layout remounts the screens). */
export function applyTheme(style: ThemeStyle, mode: ThemeMode, palette: ThemeColor = theme.palette) {
  resolve(style, mode, palette);
  save(style, mode, palette);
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
  resolve(saved.style, saved.mode, saved.palette);
  Appearance.addChangeListener(() => {
    if (theme.mode !== "system") return;
    resolve(theme.style, theme.mode, theme.palette);
    listeners.forEach((l) => l());
  });
}
