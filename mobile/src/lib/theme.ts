/**
 * TwoPlus member app design tokens: "Chalk and Volt".
 *
 * One source of truth for colour, spacing, radius, type and motion. Screens
 * import from here so a token change moves every surface at once.
 *
 * Light, warm and solid: chalk canvas, white cards, ink text. Ink is the action
 * colour. Volt is a highlight that only ever sits on ink (or behind ink text);
 * it is never text on a light surface (1.3:1). Every text colour below clears
 * 4.5:1 on canvas and on cards (docs/product/MOBILE_REDESIGN.md).
 */

export const color = {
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
  // Soft two-layer lift: cards read as paper on a table, not glass.
  depth: "0 1px 2px rgba(21,23,26,0.06), 0 6px 20px rgba(21,23,26,0.06)",
  field: "#F4F2EE",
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
} as const;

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
export const glass = {
  // Cards, bands, empty states.
  pane: {
    backgroundColor: color.surface,
    borderWidth: 0,
    borderColor: "transparent",
    boxShadow: color.depth,
  },
  // Secondary buttons, chips, segments: a quiet sunken pill.
  control: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.lineStrong,
  },
  // The tab bar and sheets.
  bar: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    boxShadow: "0 -1px 0 rgba(21,23,26,0.04), 0 8px 28px rgba(21,23,26,0.10)",
  },
  // Primary action lift.
  glow: {
    boxShadow: "0 6px 16px rgba(21,23,26,0.18)",
  },
  // Text fields: recessed.
  well: {
    backgroundColor: color.field,
    borderWidth: 1,
    borderColor: color.line,
  },
} as const;

/** The ink hero surface (Today's workout, figures band). */
export const inkCard = {
  backgroundColor: color.ink,
  boxShadow: "0 10px 30px rgba(21,23,26,0.22)",
} as const;
