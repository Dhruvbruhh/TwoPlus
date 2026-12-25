/**
 * Colour palette data for the member app. Pure data: no React Native imports,
 * so tests and the theme module can both read it.
 *
 * Five palettes (Iron, Indigo, Plum, Forest, Graphite), each with four variants:
 * Solid/Glass x Light/Dark. The solid templates are the source of truth for
 * the token shape; glass templates start from Solid and swap the surfaces.
 */

const baseSolidLight = {
  canvas: "#F5EFE6",
  surface: "#FFFCF8",
  // Kept names from the glass theme: a raised step is now a quiet tint.
  surfaceRaised: "#FBF6EF",
  surfaceOverlay: "#FFFCF8",
  surfaceSolid: "#FFFCF8",
  sunken: "#EDE5D9",
  scrim: "rgba(14,43,58,0.42)",
  sheetScrim: "rgba(14,43,58,0.5)",
  highlight: "inset 0 0 0 0 transparent",
  // Soft two-layer lift: cards read as paper on a table.
  depth: "0 1px 1px rgba(14,43,58,0.04), 0 2px 6px rgba(14,43,58,0.04), 0 12px 28px rgba(14,43,58,0.06), inset 0 1px 0 rgba(255,255,255,0.9)",
  field: "#F5EFE6",
  // Surface recipes. Solid themes use opaque fills; glass themes swap these.
  paneFill: "#FFFCF8",
  paneEdge: "rgba(14,43,58,0.06)",
  controlFill: "#FFFCF8",
  controlEdge: "rgba(14,43,58,0.13)",
  barFill: "#FFFCF8",
  barEdge: "#E7DDCE",
  barShadow: "0 -1px 0 rgba(14,43,58,0.04), 0 8px 28px rgba(14,43,58,0.10)",
  heroFill: "#0E2B3A",
  heroEdge: "transparent",
  heroShadow: "0 2px 4px rgba(14,43,58,0.10), 0 14px 34px rgba(14,43,58,0.24), inset 0 1px 0 rgba(255,255,255,0.10)",
  ring: "rgba(14,43,58,0.10)",
  // Backdrop colour field: three soft blobs. "transparent" draws nothing.
  blobA: "transparent",
  blobB: "transparent",
  blobC: "transparent",
  ink: "#0E2B3A",
  inkRaised: "#17394B",

  text: "#0E2B3A",
  textMuted: "#475B68",
  textFaint: "#5A6B77",

  // Text and icons on an ink surface.
  onInk: "#FFFFFF",
  onInkMuted: "#A7BCC6",

  // Ink is the action colour. `accentText` is a link or selected label on light.
  accent: "#0E2B3A",
  accentBright: "#0E2B3A",
  accentText: "#0E2B3A",
  accentSoft: "rgba(14,43,58,0.07)",
  onAccent: "#FFFFFF",

  volt: "#FF7A3D",
  voltSoft: "rgba(255,122,61,0.16)",
  onVolt: "#0E2B3A",

  // Metric family: each fitness family owns one hue.
  mint: "#1F7A6C",
  mintSoft: "#DCEFEA",
  peach: "#9A4A12",
  peachSoft: "#FFE6D8",
  pink: "#B0306A",
  pinkSoft: "#F9E4EA",
  blue: "#2B5E9E",
  blueSoft: "#E0EBF6",
  // The streak flame: bright on ink, readable on light.
  flame: "#FF7A3D",

  success: "#1F7A6C",
  successSoft: "#DCEFEA",
  warning: "#9C5200",
  warningSoft: "#FFF0D2",
  danger: "#BF3328",
  dangerSoft: "#FBE2DE",
  info: "#2B5E9E",
  infoSoft: "#E0EBF6",

  line: "#E7DDCE",
  lineStrong: "#D6C8B3",

  // Tab bar and sheets: solid white.
  glass: "#FFFCF8",
  glassBorder: "#E7DDCE",
  glassCard: "#FFFCF8",

  warningLine: "rgba(160,78,0,0.35)",
  // Google's mark keeps its own brand colour; it is never used as an accent.
  brandGoogle: "#4285F4",
};

export type Palette = { [K in keyof typeof baseSolidLight]: string };

/** Dark solid: near-black canvas, raised charcoal cards, light text; status hues lifted to read on dark. */
const baseSolidDark: Palette = {
  ...baseSolidLight,
  canvas: "#08171F",
  surface: "#0F2330",
  surfaceRaised: "#15303F",
  surfaceOverlay: "#15303F",
  surfaceSolid: "#0F2330",
  sunken: "#183444",
  scrim: "rgba(0,0,0,0.6)",
  sheetScrim: "rgba(0,0,0,0.66)",
  depth: "0 1px 2px rgba(0,0,0,0.4), 0 10px 28px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.05)",
  field: "#0B1C26",
  ink: "#15303F",
  inkRaised: "#1C3C4E",
  text: "#F4EEE4",
  textMuted: "#BCCAD1",
  textFaint: "#93A6B0",
  accent: "#F4EEE4",
  accentBright: "#F4EEE4",
  accentText: "#F4EEE4",
  accentSoft: "rgba(255,255,255,0.08)",
  onAccent: "#08171F",
  voltSoft: "rgba(255,122,61,0.18)",
  mint: "#5CC7B2",
  mintSoft: "rgba(92,199,178,0.16)",
  peach: "#F0A060",
  peachSoft: "rgba(240,160,96,0.16)",
  pink: "#F27AB2",
  pinkSoft: "rgba(242,122,178,0.16)",
  blue: "#8DB8E8",
  blueSoft: "rgba(138,174,255,0.16)",
  flame: "#FF8A55",
  success: "#5CC7B2",
  successSoft: "rgba(92,199,178,0.16)",
  warning: "#FFAE5C",
  warningSoft: "rgba(255,174,92,0.16)",
  danger: "#FF7A6E",
  dangerSoft: "rgba(255,122,110,0.16)",
  info: "#8DB8E8",
  infoSoft: "rgba(138,174,255,0.16)",
  line: "#1F3A4A",
  lineStrong: "#2D4C5E",
  glass: "#0F2330",
  glassBorder: "#1F3A4A",
  glassCard: "#0F2330",
  warningLine: "rgba(255,174,92,0.4)",
  paneFill: "#0F2330",
  paneEdge: "rgba(255,255,255,0.06)",
  controlFill: "#15303F",
  controlEdge: "#2D4C5E",
  barFill: "#0B1C26",
  barEdge: "#1F3A4A",
  barShadow: "0 -1px 0 rgba(0,0,0,0.3), 0 8px 28px rgba(0,0,0,0.4)",
  heroFill: "#15303F",
  heroEdge: "rgba(255,255,255,0.08)",
  heroShadow: "0 14px 34px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)",
  ring: "rgba(255,255,255,0.14)",
  onInkMuted: "#B2C4CC",
};

/**
 * Light glass: silver frost. A pale grey canvas with soft white and grey
 * blobs, milky white panes and dark text; the action pill is near-black, as
 * in the reference. Status colours come from the solid light template, so
 * every `theme.dark` check stays true to what is on screen. Values are checked
 * by tests/theme-contrast.test.mjs.
 */
const baseGlassLight: Palette = {
  ...baseSolidLight,
  canvas: "#D9DCE1",
  surface: "rgba(255,255,255,0.58)",
  surfaceRaised: "rgba(255,255,255,0.46)",
  surfaceOverlay: "rgba(255,255,255,0.72)",
  surfaceSolid: "#EEF0F2",
  sunken: "rgba(20,22,26,0.06)",
  scrim: "rgba(20,22,26,0.40)",
  sheetScrim: "rgba(20,22,26,0.50)",
  highlight: "inset 0 1px 0 rgba(255,255,255,0.85)",
  depth: "0 10px 30px rgba(20,22,26,0.10), inset 0 1px 0 rgba(255,255,255,0.85)",
  field: "rgba(255,255,255,0.50)",
  paneFill: "rgba(255,255,255,0.58)",
  paneEdge: "rgba(255,255,255,0.90)",
  controlFill: "rgba(255,255,255,0.62)",
  controlEdge: "rgba(20,22,26,0.10)",
  barFill: "rgba(240,242,245,0.95)",
  barEdge: "rgba(255,255,255,0.90)",
  barShadow: "0 10px 34px rgba(20,22,26,0.16), inset 0 1px 0 rgba(255,255,255,0.85)",
  heroFill: "rgba(28,30,34,0.90)",
  heroEdge: "rgba(255,255,255,0.10)",
  heroShadow: "0 14px 36px rgba(20,22,26,0.22), inset 0 1px 0 rgba(255,255,255,0.12)",
  ring: "rgba(20,22,26,0.10)",
  blobA: "rgba(255,255,255,0.70)",
  blobB: "rgba(150,156,166,0.35)",
  blobC: "rgba(255,255,255,0.50)",
  ink: "#1C1D21",
  inkRaised: "#2A2D31",
  text: "#16181B",
  textMuted: "#3E434A",
  textFaint: "#474C53",
  // Solid light's green is 4.17:1 on a milky pane; one step darker clears 4.5.
  success: "#18675B",
  mint: "#18675B",
  onInk: "#FFFFFF",
  onInkMuted: "#C9CDD3",
  accent: "#1C1D21",
  accentBright: "#1C1D21",
  accentText: "#1C1D21",
  accentSoft: "rgba(20,22,26,0.07)",
  onAccent: "#FFFFFF",
  line: "rgba(20,22,26,0.10)",
  lineStrong: "rgba(20,22,26,0.18)",
  glass: "rgba(255,255,255,0.58)",
  glassBorder: "rgba(255,255,255,0.90)",
  glassCard: "rgba(255,255,255,0.58)",
};

/** Dark glass: the same smoke on a deep graphite canvas, thinner panes. */
const baseGlassDark: Palette = {
  ...baseSolidDark,
  canvas: "#1F2125",
  surface: "rgba(255,255,255,0.10)",
  surfaceRaised: "rgba(255,255,255,0.07)",
  surfaceOverlay: "rgba(255,255,255,0.12)",
  surfaceSolid: "#232529",
  sunken: "rgba(255,255,255,0.06)",
  scrim: "rgba(0,0,0,0.66)",
  sheetScrim: "rgba(0,0,0,0.72)",
  highlight: "inset 0 1px 0 rgba(255,255,255,0.14)",
  depth: "0 10px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.10)",
  field: "rgba(255,255,255,0.05)",
  paneFill: "rgba(255,255,255,0.08)",
  paneEdge: "rgba(255,255,255,0.16)",
  controlFill: "rgba(255,255,255,0.06)",
  controlEdge: "rgba(255,255,255,0.14)",
  barFill: "rgba(26,28,31,0.95)",
  barEdge: "rgba(255,255,255,0.16)",
  barShadow: "0 10px 34px rgba(0,0,0,0.50), inset 0 1px 0 rgba(255,255,255,0.10)",
  heroFill: "rgba(10,11,13,0.66)",
  heroEdge: "rgba(255,255,255,0.12)",
  heroShadow: "0 14px 36px rgba(0,0,0,0.50), inset 0 1px 0 rgba(255,255,255,0.10)",
  ring: "rgba(255,255,255,0.18)",
  blobA: "rgba(255,255,255,0.06)",
  blobB: "rgba(0,0,0,0.35)",
  blobC: "rgba(255,255,255,0.04)",
  ink: "#1C1D21",
  inkRaised: "#2A2D31",
  text: "#FFFFFF",
  textMuted: "#E2E4E8",
  textFaint: "#C9CDD3",
  onInk: "#FFFFFF",
  onInkMuted: "#C9CDD3",
  // Near-black on a near-black canvas vanished; the action pill is frost white.
  accent: "#F2F3F5",
  accentBright: "#FFFFFF",
  accentText: "#FFFFFF",
  accentSoft: "rgba(255,255,255,0.10)",
  onAccent: "#1C1D21",
  voltSoft: "rgba(255,255,255,0.14)",
  mint: "#9BE7D5",
  mintSoft: "rgba(155,231,213,0.14)",
  peach: "#FFC49A",
  peachSoft: "rgba(255,196,154,0.14)",
  pink: "#FFA8CC",
  pinkSoft: "rgba(255,168,204,0.14)",
  blue: "#A8C8FF",
  blueSoft: "rgba(168,200,255,0.14)",
  success: "#A8F5D4",
  successSoft: "rgba(168,245,212,0.14)",
  warning: "#FFE0A8",
  warningSoft: "rgba(255,224,168,0.14)",
  danger: "#FFE0E0",
  dangerSoft: "rgba(255,224,224,0.14)",
  info: "#A8C8FF",
  infoSoft: "rgba(168,200,255,0.14)",
  line: "rgba(255,255,255,0.10)",
  lineStrong: "rgba(255,255,255,0.18)",
  glass: "rgba(255,255,255,0.08)",
  glassBorder: "rgba(255,255,255,0.16)",
  glassCard: "rgba(255,255,255,0.08)",
  warningLine: "rgba(255,224,168,0.40)",
};

export type ThemeColor = "iron" | "indigo" | "plum" | "forest" | "graphite";

export const PALETTE_ORDER: ThemeColor[] = ["iron", "indigo", "plum", "forest", "graphite"];

export const PALETTE_NAMES: Record<ThemeColor, string> = {
  iron: "Iron",
  indigo: "Indigo",
  plum: "Plum",
  forest: "Forest",
  graphite: "Graphite",
};

type Variants = { solidLight: Palette; solidDark: Palette; glassLight: Palette; glassDark: Palette; swatch: [string, string, string] };

// Surface fills belong to the base glass template; seeds only tint the rest.
const GLASS_KEEP = new Set([
  "paneFill",
  "controlFill",
  "barFill",
  "glass",
  "glassCard",
  "paneEdge",
  "controlEdge",
  "barEdge",
  "depth",
  "field",
  "sunken",
]);

const lightSeed = (s: Record<string, string>) =>
  ({
    ...s,
    field: s.canvas,
    surfaceRaised: s.canvas,
    surfaceOverlay: s.surface,
    surfaceSolid: s.surface,
    paneFill: s.surface,
    controlFill: s.surface,
    barFill: s.surface,
    glass: s.surface,
    glassCard: s.surface,
    barEdge: s.line,
    glassBorder: s.line,
    heroFill: s.ink,
    text: s.ink,
    accent: s.ink,
    accentBright: s.ink,
    accentText: s.ink,
    flame: s.flame ?? s.volt,
  }) as Partial<Palette>;

const darkSeed = (s: Record<string, string>) => {
  const { raised, heroRaised, ...rest } = s;
  return {
    ...rest,
    surfaceRaised: raised,
    surfaceOverlay: raised,
    surfaceSolid: s.surface,
    paneFill: s.surface,
    controlFill: raised,
    barEdge: s.line,
    glassBorder: s.line,
    controlEdge: s.lineStrong,
    barFill: s.field,
    glass: s.surface,
    glassCard: s.surface,
    ink: raised,
    inkRaised: heroRaised,
    heroFill: raised,
    accent: s.text,
    accentBright: s.text,
    accentText: s.text,
    onAccent: s.canvas,
    flame: s.flame ?? s.volt,
  } as Partial<Palette>;
};

// Behaviour of the accent keys: only these keep the palette's own colour in
// glass; every surface and text token comes from the neutral smoke template.
const ACCENT_KEYS = new Set(["volt", "voltSoft", "onVolt", "flame"]);

function build(
  rgb: string,
  light: Record<string, string>,
  dark: Record<string, string>,
  glassLight: Partial<Palette>,
  glassDark: Partial<Palette>,
  swatch: [string, string, string],
): Variants {
  const retint = (p: Palette): Palette =>
    Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.replaceAll("14,43,58", rgb)])) as Palette;
  const forGlass = (seed: Partial<Palette>) =>
    Object.fromEntries(Object.entries(seed).filter(([k]) => !GLASS_KEEP.has(k))) as Partial<Palette>;
  const accents = (seed: Partial<Palette>) =>
    Object.fromEntries(Object.entries(seed).filter(([k]) => ACCENT_KEYS.has(k))) as Partial<Palette>;
  const solidLightSeed = lightSeed(light);
  const solidDarkSeed = darkSeed(dark);
  const solidLight = retint({ ...baseSolidLight, ...solidLightSeed } as Palette);
  const solidDark = retint({ ...baseSolidDark, ...solidDarkSeed } as Palette);
  // Glass: neutral smoke template wins over the solid seed; only accents
  // (volt, its soft wash, and the streak flame) keep the palette colour.
  const glassLightP = retint({ ...forGlass(solidLightSeed), ...baseGlassLight, ...accents(solidLightSeed), ...glassLight } as Palette);
  const glassDarkP = retint({ ...forGlass(solidDarkSeed), ...baseGlassDark, ...accents(solidDarkSeed), ...glassDark } as Palette);
  return { solidLight, solidDark, glassLight: glassLightP, glassDark: glassDarkP, swatch };
}

// The default: the landing page's iron black and chalk white. Chalk is the
// accent, so the flame and the muscle map keep a warm tone of their own.
const iron = build(
  "12,11,10",
  {
    ink: "#0C0B0A",
    inkRaised: "#1D1C1A",
    volt: "#E3DDCF",
    flame: "#D9622B",
    onVolt: "#0C0B0A",
    canvas: "#F3F1EC",
    surface: "#FFFFFF",
    sunken: "#E8E4DB",
    line: "#E2DDD2",
    lineStrong: "#C8C1B2",
    textMuted: "#514D46",
    textFaint: "#635E56",
    onInkMuted: "#B5AFA3",
    voltSoft: "rgba(12,11,10,0.08)",
  },
  {
    canvas: "#0C0B0A",
    surface: "#171614",
    raised: "#201F1C",
    heroRaised: "#2B2926",
    sunken: "#262421",
    field: "#11100F",
    line: "#2B2926",
    lineStrong: "#3E3B36",
    text: "#F3F1EC",
    textMuted: "#C6C1B6",
    textFaint: "#9D978B",
    onInkMuted: "#B9B3A7",
    volt: "#E3DDCF",
    flame: "#F0824D",
    onVolt: "#0C0B0A",
    voltSoft: "rgba(243,241,236,0.12)",
  },
  {},
  {},
  ["#0C0B0A", "#E3DDCF", "#F3F1EC"],
);

const indigo = build(
  "30,27,75",
  {
    ink: "#1E1B4B",
    inkRaised: "#2A2763",
    volt: "#4FE3C1",
    onVolt: "#1E1B4B",
    canvas: "#F5F4FB",
    surface: "#FFFFFF",
    sunken: "#E9E7F6",
    line: "#E2DFF2",
    lineStrong: "#CBC7E6",
    textMuted: "#4C4974",
    textFaint: "#5F5C84",
    onInkMuted: "#B4B1DA",
    voltSoft: "rgba(79,227,193,0.20)",
  },
  {
    canvas: "#0D0C24",
    surface: "#17153A",
    raised: "#1F1D4A",
    heroRaised: "#2A2763",
    sunken: "#23214F",
    field: "#12112E",
    line: "#2A2858",
    lineStrong: "#3A3770",
    text: "#F1F0FF",
    textMuted: "#C3C1E6",
    textFaint: "#9C99C9",
    onInkMuted: "#BDBAE3",
    volt: "#4FE3C1",
    onVolt: "#1E1B4B",
  },
  {},
  {},
  ["#1E1B4B", "#4FE3C1", "#F5F4FB"],
);

const plum = build(
  "42,21,51",
  {
    ink: "#2A1533",
    inkRaised: "#3A1F46",
    volt: "#FF4F8B",
    onVolt: "#2A1533",
    canvas: "#FBF3F5",
    surface: "#FFFFFF",
    sunken: "#F3E6EA",
    line: "#EEDDE3",
    lineStrong: "#DDC4CD",
    textMuted: "#5E4A66",
    textFaint: "#6F5D76",
    onInkMuted: "#C6B3CC",
    voltSoft: "rgba(255,79,139,0.16)",
  },
  {
    canvas: "#150A1A",
    surface: "#221128",
    raised: "#2C1834",
    heroRaised: "#3A1F46",
    sunken: "#321C3B",
    field: "#1A0D20",
    line: "#3A2343",
    lineStrong: "#4D3157",
    text: "#FBEFF4",
    textMuted: "#D8C3D0",
    textFaint: "#AE97A8",
    onInkMuted: "#C9B3C3",
    volt: "#FF4F8B",
    onVolt: "#2A1533",
  },
  {},
  {},
  ["#2A1533", "#FF4F8B", "#FBF3F5"],
);

const forest = build(
  "16,41,30",
  {
    ink: "#10291E",
    inkRaised: "#1A3A2B",
    volt: "#FFC23D",
    onVolt: "#10291E",
    canvas: "#F2F5EE",
    surface: "#FFFFFF",
    sunken: "#E4EBDD",
    line: "#DCE5D4",
    lineStrong: "#C5D2BA",
    textMuted: "#435A4D",
    textFaint: "#56695D",
    onInkMuted: "#A9C2B3",
    voltSoft: "rgba(255,194,61,0.22)",
  },
  {
    canvas: "#08140E",
    surface: "#102219",
    raised: "#172E22",
    heroRaised: "#1F3B2C",
    sunken: "#1B3427",
    field: "#0B1A12",
    line: "#21392C",
    lineStrong: "#2F4B3B",
    text: "#EEF5EE",
    textMuted: "#BFD1C4",
    textFaint: "#94AA9B",
    onInkMuted: "#B3C7B9",
    volt: "#FFC23D",
    onVolt: "#10291E",
  },
  {},
  {},
  ["#10291E", "#FFC23D", "#F2F5EE"],
);

const graphite = build(
  "28,31,36",
  {
    ink: "#1C1F24",
    inkRaised: "#272B32",
    volt: "#3F5BF5",
    onVolt: "#FFFFFF",
    canvas: "#F3F5F9",
    surface: "#FFFFFF",
    sunken: "#E6EAF1",
    line: "#DFE3EB",
    lineStrong: "#C8CED9",
    textMuted: "#4B525E",
    textFaint: "#5D6471",
    onInkMuted: "#AEB5C2",
    voltSoft: "rgba(63,91,245,0.14)",
  },
  {
    canvas: "#0C0E12",
    surface: "#16191F",
    raised: "#1E222A",
    heroRaised: "#272B32",
    sunken: "#232833",
    field: "#101317",
    line: "#272C36",
    lineStrong: "#363C48",
    text: "#F0F3F8",
    textMuted: "#BEC4CF",
    textFaint: "#959CA8",
    onInkMuted: "#B3BAC6",
    volt: "#5C76FF",
    onVolt: "#FFFFFF",
  },
  {},
  {},
  ["#1C1F24", "#3F5BF5", "#F3F5F9"],
);

export const PALETTES: Record<ThemeColor, Variants> = {
  iron,
  indigo,
  plum,
  forest,
  graphite,
};
