import { Platform } from "react-native";
import type { TextStyle } from "react-native";

/** Font of a card style. System fonts only: each platform ships its own. */
const FONT = {
  system: undefined,
  serif: Platform.select({ ios: "Georgia", default: "serif" }),
  didone: Platform.select({ ios: "Didot", default: "serif" }),
  mono: Platform.select({ ios: "Menlo", default: "monospace" }),
  typewriter: Platform.select({
    ios: "American Typewriter",
    default: "monospace",
  }),
  rounded: Platform.select({ ios: "Avenir Next", default: "sans-serif" }),
  geometric: Platform.select({ ios: "Futura", default: "sans-serif-medium" }),
  condensed: Platform.select({
    ios: "AvenirNextCondensed-Heavy",
    default: "sans-serif-condensed",
  }),
  script: Platform.select({ ios: "Snell Roundhand", default: "cursive" }),
} as const;

/**
 * Look of a share card. Content cards read only these tokens, so every
 * card works in every style.
 */
export interface ShareCardStyle {
  id: string;
  /** Top to bottom. One color: a flat card. */
  background: readonly [string, ...string[]];
  text: string;
  muted: string;
  /** Numbers, bars, and marks that are not mood colors. */
  accent: string;
  /** Empty pixels, tracks, and tiles. */
  surface: string;
  /** 1 pt card outline, so a light card holds on a light sky. */
  border: string;
  /** Font and type of the big title and numbers. */
  display: Pick<
    TextStyle,
    "fontFamily" | "fontWeight" | "fontStyle" | "letterSpacing"
  > & { isUpper?: boolean };
  /** Font of labels and small text. */
  body: Pick<TextStyle, "fontFamily" | "fontWeight">;
  /** Corner radius of pixels, photos, and tiles, as a share of their size. */
  roundness: number;
  /** Mood pixels in `accent` shades instead of mood colors. */
  isMono?: boolean;
}

/**
 * 20 looks, from calm to loud. The first two match the sky behind the
 * story in light and dark mode.
 */
export const SHARE_CARD_STYLES: readonly ShareCardStyle[] = [
  {
    id: "sky",
    background: ["#BFE3FF", "#E8F4FF", "#FFFFFF"],
    text: "#0A0A0A",
    muted: "#52606D",
    accent: "#2F80ED",
    surface: "rgba(255,255,255,0.65)",
    border: "rgba(255,255,255,0.9)",
    display: { fontWeight: "500", letterSpacing: -0.8 },
    body: { fontWeight: "500" },
    roundness: 0.22,
  },
  {
    id: "night-sky",
    background: ["#050B1F", "#13204A", "#2B3A78"],
    text: "#FFFFFF",
    muted: "rgba(255,255,255,0.62)",
    accent: "#9CC3FF",
    surface: "rgba(255,255,255,0.1)",
    border: "rgba(255,255,255,0.14)",
    display: { fontWeight: "500", letterSpacing: -0.8 },
    body: { fontWeight: "500" },
    roundness: 0.22,
  },
  {
    id: "bold",
    background: ["#0A0A0A"],
    text: "#FFFFFF",
    muted: "#A1A1AA",
    accent: "#FACC15",
    surface: "#262626",
    border: "#0A0A0A",
    display: {
      fontFamily: FONT.condensed,
      fontWeight: "900",
      letterSpacing: -1.5,
      isUpper: true,
    },
    body: { fontWeight: "700" },
    roundness: 0,
  },
  {
    id: "pink",
    background: ["#FF4FA3"],
    text: "#FFFFFF",
    muted: "rgba(255,255,255,0.78)",
    accent: "#FFE14D",
    surface: "rgba(255,255,255,0.22)",
    border: "#FF4FA3",
    display: { fontWeight: "800", letterSpacing: -1.2 },
    body: { fontWeight: "600" },
    roundness: 0.5,
  },
  {
    id: "blush",
    background: ["#FFE4EE", "#FFF5F8"],
    text: "#5B1733",
    muted: "#A15C79",
    accent: "#E64C8C",
    surface: "rgba(230,76,140,0.1)",
    border: "#FFD0E1",
    display: { fontFamily: FONT.serif, fontWeight: "400", fontStyle: "italic" },
    body: { fontFamily: FONT.serif },
    roundness: 0.3,
  },
  {
    id: "paper",
    background: ["#F6F1E7"],
    text: "#2B2620",
    muted: "#8A7F70",
    accent: "#B4532A",
    surface: "#E9E1D2",
    border: "#E4DACA",
    display: {
      fontFamily: FONT.didone,
      fontWeight: "400",
      letterSpacing: -0.5,
    },
    body: { fontFamily: FONT.serif },
    roundness: 0.12,
  },
  {
    id: "mono",
    background: ["#FFFFFF"],
    text: "#111111",
    muted: "#6B6B6B",
    accent: "#111111",
    surface: "#EFEFEF",
    border: "#E5E5E5",
    display: { fontFamily: FONT.mono, fontWeight: "700", letterSpacing: -1 },
    body: { fontFamily: FONT.mono },
    roundness: 0,
    isMono: true,
  },
  {
    id: "terminal",
    background: ["#06130A"],
    text: "#7CFF9B",
    muted: "#3FA35A",
    accent: "#7CFF9B",
    surface: "#0F2A17",
    border: "#06130A",
    display: { fontFamily: FONT.mono, fontWeight: "700" },
    body: { fontFamily: FONT.mono },
    roundness: 0.08,
  },
  {
    id: "neon",
    background: ["#14002E", "#2A0050"],
    text: "#FFFFFF",
    muted: "#C9A7FF",
    accent: "#FF3CF0",
    surface: "rgba(255,60,240,0.14)",
    border: "#FF3CF0",
    display: { fontFamily: FONT.geometric, fontWeight: "700", isUpper: true },
    body: { fontFamily: FONT.geometric },
    roundness: 0.5,
  },
  {
    id: "sunset",
    background: ["#FF7A59", "#FF4F81", "#9B4DFF"],
    text: "#FFFFFF",
    muted: "rgba(255,255,255,0.8)",
    accent: "#FFE7A3",
    surface: "rgba(255,255,255,0.2)",
    border: "rgba(255,255,255,0.3)",
    display: { fontFamily: FONT.rounded, fontWeight: "700", letterSpacing: -1 },
    body: { fontFamily: FONT.rounded, fontWeight: "600" },
    roundness: 0.3,
  },
  {
    id: "mint",
    background: ["#D8F7E8"],
    text: "#0F3D2A",
    muted: "#4A7A63",
    accent: "#10B981",
    surface: "rgba(16,185,129,0.12)",
    border: "#C2EED9",
    display: { fontFamily: FONT.rounded, fontWeight: "700" },
    body: { fontFamily: FONT.rounded, fontWeight: "500" },
    roundness: 0.35,
  },
  {
    id: "ocean",
    background: ["#003B4F", "#007B8A"],
    text: "#E6FFFB",
    muted: "rgba(230,255,251,0.68)",
    accent: "#5EEAD4",
    surface: "rgba(255,255,255,0.12)",
    border: "rgba(255,255,255,0.12)",
    display: { fontWeight: "300", letterSpacing: -1 },
    body: { fontWeight: "500" },
    roundness: 0.5,
  },
  {
    id: "lavender",
    background: ["#E9E3FF", "#F7F4FF"],
    text: "#2E1A6B",
    muted: "#7A6BB0",
    accent: "#7C5CFF",
    surface: "rgba(124,92,255,0.1)",
    border: "#DCD3FF",
    display: { fontFamily: FONT.script, fontWeight: "400" },
    body: { fontWeight: "500" },
    roundness: 0.4,
  },
  {
    id: "lemon",
    background: ["#FFE94D"],
    text: "#111111",
    muted: "#5C5320",
    accent: "#111111",
    surface: "rgba(17,17,17,0.08)",
    border: "#F5DC2E",
    display: { fontWeight: "900", letterSpacing: -2, isUpper: true },
    body: { fontWeight: "700" },
    roundness: 0.15,
  },
  {
    id: "forest",
    background: ["#14281D"],
    text: "#F2EBD9",
    muted: "#A8B39C",
    accent: "#E0B65A",
    surface: "rgba(242,235,217,0.1)",
    border: "#14281D",
    display: { fontFamily: FONT.serif, fontWeight: "700" },
    body: { fontFamily: FONT.serif },
    roundness: 0.18,
  },
  {
    id: "typewriter",
    background: ["#FBF8F1"],
    text: "#1F1D1A",
    muted: "#7D766A",
    accent: "#C0392B",
    surface: "#EEE8DA",
    border: "#E8E1D1",
    display: { fontFamily: FONT.typewriter, fontWeight: "400" },
    body: { fontFamily: FONT.typewriter },
    roundness: 0.05,
  },
  {
    id: "cherry",
    background: ["#7A0A1E"],
    text: "#FFE9E3",
    muted: "#E7A8A0",
    accent: "#FF8A7A",
    surface: "rgba(255,233,227,0.12)",
    border: "#7A0A1E",
    display: {
      fontFamily: FONT.didone,
      fontWeight: "700",
      fontStyle: "italic",
    },
    body: { fontFamily: FONT.serif },
    roundness: 0.5,
  },
  {
    id: "candy",
    background: ["#FFD1F0", "#D6E4FF", "#C9FFF0"],
    text: "#2A1B4A",
    muted: "#6E5F90",
    accent: "#FF5CC8",
    surface: "rgba(255,255,255,0.55)",
    border: "rgba(255,255,255,0.8)",
    display: { fontFamily: FONT.rounded, fontWeight: "800" },
    body: { fontFamily: FONT.rounded, fontWeight: "600" },
    roundness: 0.5,
  },
  {
    id: "ink",
    background: ["#0E1A3A"],
    text: "#F5F1E8",
    muted: "#9AA3BD",
    accent: "#F5F1E8",
    surface: "rgba(245,241,232,0.1)",
    border: "#0E1A3A",
    display: { fontFamily: FONT.serif, fontWeight: "400", fontStyle: "italic" },
    body: { fontFamily: FONT.serif },
    roundness: 0.22,
    isMono: true,
  },
  {
    id: "noir",
    background: ["#3A3A3A", "#0F0F0F"],
    text: "#F4F4F5",
    muted: "#A1A1AA",
    accent: "#F4F4F5",
    surface: "rgba(255,255,255,0.08)",
    border: "rgba(255,255,255,0.08)",
    display: {
      fontFamily: FONT.condensed,
      fontWeight: "800",
      letterSpacing: -0.5,
      isUpper: true,
    },
    body: { fontWeight: "500" },
    roundness: 0.1,
    isMono: true,
  },
];

/** Style the carousel opens with: the one that matches the story sky. */
export const defaultShareStyle = (isDark: boolean) => (isDark ? 1 : 0);
