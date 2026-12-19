/**
 * Colour palette data for the member app. Pure data: no React Native imports,
 * so tests and the theme module can both read it.
 *
 * Four palettes (Indigo, Plum, Forest, Graphite), each with four variants:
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
 * Light glass: frosted white panes over a fixed colour field. Panes stay at
 * least 62% white so text keeps 4.5:1 over the brightest blob.
 */
const baseGlassLight: Palette = {
  ...baseSolidLight,
  canvas: "#F3ECE2",
  sunken: "rgba(14,43,58,0.06)",
  depth: "0 8px 28px rgba(40,48,70,0.10), inset 0 1px 0 rgba(255,255,255,0.9)",
  field: "rgba(255,255,255,0.7)",
  paneFill: "rgba(255,255,255,0.62)",
  paneEdge: "rgba(255,255,255,0.85)",
  controlFill: "rgba(255,255,255,0.55)",
  controlEdge: "rgba(255,255,255,0.9)",
  barFill: "rgba(255,255,255,0.72)",
  barEdge: "rgba(255,255,255,0.9)",
  barShadow: "0 10px 34px rgba(40,48,70,0.16), inset 0 1px 0 rgba(255,255,255,0.9)",
  heroFill: "rgba(14,43,58,0.88)",
  heroEdge: "rgba(255,255,255,0.14)",
  heroShadow: "0 14px 36px rgba(14,43,58,0.28), inset 0 1px 0 rgba(255,255,255,0.12)",
  line: "rgba(14,43,58,0.08)",
  blobA: "rgba(255,122,61,0.22)",
  blobB: "rgba(46,140,126,0.22)",
  textFaint: "#4A5B66",
  blobC: "rgba(255,200,120,0.38)",
  success: "#196C5F",
  mint: "#196C5F",
};

/** Dark glass: smoked panes over a deep, dim colour field. */
const baseGlassDark: Palette = {
  ...baseSolidDark,
  canvas: "#06121A",
  sunken: "rgba(255,255,255,0.07)",
  depth: "0 10px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)",
  field: "rgba(255,255,255,0.06)",
  paneFill: "rgba(18,44,58,0.55)",
  paneEdge: "rgba(255,255,255,0.10)",
  controlFill: "rgba(255,255,255,0.06)",
  controlEdge: "rgba(255,255,255,0.12)",
  barFill: "rgba(10,28,38,0.66)",
  barEdge: "rgba(255,255,255,0.10)",
  barShadow: "0 10px 34px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)",
  heroFill: "rgba(4,12,18,0.62)",
  heroEdge: "rgba(255,255,255,0.12)",
  heroShadow: "0 14px 36px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.10)",
  line: "rgba(255,255,255,0.08)",
  blobA: "rgba(255,122,61,0.16)",
  textFaint: "#A3ABB3",
  blobB: "rgba(46,160,140,0.26)",
  blobC: "rgba(70,120,220,0.22)",
};

export type ThemeColor = "indigo" | "plum" | "forest" | "graphite";

export const PALETTE_ORDER: ThemeColor[] = ["indigo", "plum", "forest", "graphite"];

export const PALETTE_NAMES: Record<ThemeColor, string> = {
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
    flame: s.volt,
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
    flame: s.volt,
  } as Partial<Palette>;
};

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
  const solidLightSeed = lightSeed(light);
  const solidDarkSeed = darkSeed(dark);
  const solidLight = retint({ ...baseSolidLight, ...solidLightSeed } as Palette);
  const solidDark = retint({ ...baseSolidDark, ...solidDarkSeed } as Palette);
  const glassLightP = retint({ ...baseGlassLight, ...forGlass(solidLightSeed), ...glassLight } as Palette);
  const glassDarkP = retint({ ...baseGlassDark, ...forGlass(solidDarkSeed), ...glassDark } as Palette);
  return { solidLight, solidDark, glassLight: glassLightP, glassDark: glassDarkP, swatch };
}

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
  {
    canvas: "#EEEDF8",
    textFaint: "#58567B",
    heroFill: "rgba(30,27,75,0.88)",
    blobA: "rgba(79,227,193,0.30)",
    blobB: "rgba(130,110,255,0.26)",
    blobC: "rgba(255,150,210,0.26)",
  },
  {
    canvas: "#07061A",
    paneFill: "rgba(30,28,80,0.55)",
    barFill: "rgba(16,14,44,0.66)",
    heroFill: "rgba(6,5,20,0.62)",
    blobA: "rgba(79,227,193,0.16)",
    blobB: "rgba(130,110,255,0.32)",
    blobC: "rgba(230,80,200,0.18)",
  },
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
  {
    canvas: "#F8EEF2",
    textFaint: "#67566E",
    heroFill: "rgba(42,21,51,0.88)",
    blobA: "rgba(255,79,139,0.24)",
    blobB: "rgba(255,180,140,0.30)",
    blobC: "rgba(170,130,255,0.24)",
  },
  {
    canvas: "#0E0612",
    paneFill: "rgba(50,24,60,0.55)",
    barFill: "rgba(26,12,32,0.66)",
    heroFill: "rgba(14,6,18,0.62)",
    blobA: "rgba(255,79,139,0.18)",
    blobB: "rgba(140,80,255,0.26)",
    blobC: "rgba(255,170,80,0.12)",
  },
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
  {
    canvas: "#EDF2E8",
    textFaint: "#536559",
    heroFill: "rgba(16,41,30,0.88)",
    blobA: "rgba(255,194,61,0.30)",
    blobB: "rgba(110,190,140,0.28)",
    blobC: "rgba(120,180,230,0.22)",
  },
  {
    canvas: "#050E09",
    paneFill: "rgba(20,48,34,0.55)",
    barFill: "rgba(10,26,18,0.66)",
    heroFill: "rgba(4,12,8,0.62)",
    blobA: "rgba(255,194,61,0.14)",
    blobB: "rgba(60,180,110,0.24)",
    blobC: "rgba(40,160,170,0.18)",
  },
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
  {
    canvas: "#EEF1F7",
    textFaint: "#545A66",
    heroFill: "rgba(28,31,36,0.88)",
    blobA: "rgba(63,91,245,0.22)",
    blobB: "rgba(80,200,255,0.22)",
    blobC: "rgba(150,110,255,0.18)",
  },
  {
    canvas: "#07080C",
    paneFill: "rgba(30,34,42,0.55)",
    barFill: "rgba(16,18,22,0.66)",
    heroFill: "rgba(6,7,10,0.62)",
    blobA: "rgba(63,91,245,0.26)",
    blobB: "rgba(80,200,255,0.14)",
    blobC: "rgba(150,110,255,0.16)",
  },
  ["#1C1F24", "#3F5BF5", "#F3F5F9"],
);

export const PALETTES: Record<ThemeColor, Variants> = {
  indigo,
  plum,
  forest,
  graphite,
};
