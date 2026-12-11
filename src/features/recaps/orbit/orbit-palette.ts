/** Orbit colors per app color scheme. Fixed values: same on every scale. */
export const ORBIT_PALETTE = {
  dark: {
    text: "#FFFFFF",
    muted: "rgba(255,255,255,0.6)",
    glass: "rgba(255,255,255,0.1)",
    glassBorder: "rgba(255,255,255,0.18)",
  },
  light: {
    text: "#0A0A0A",
    muted: "#71717A",
    glass: "rgba(255,255,255,0.35)",
    glassBorder: "rgba(255,255,255,0.75)",
  },
} as const;

/** Palette of the app color scheme. */
export type OrbitScheme = keyof typeof ORBIT_PALETTE;
