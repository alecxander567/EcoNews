/**
 * Brand palette. These four colors are the design baseline documented in
 * architecture.md. Do not add one-off colors in feature components; extend
 * this file instead.
 */
export const palette = {
  forest: "#135E4B",
  leaf: "#4CB572",
  mint: "#A1D8B5",
  mist: "#CCDCDB",
} as const;

export const colors = {
  primary: palette.forest,
  secondary: palette.leaf,
  accent: palette.mint,
  background: palette.mist,
  surface: "#FFFFFF",
  surfaceMuted: "#F4FBF6",
  text: "#14231C",
  textMuted: "#3F5A4F",
  border: palette.mint,
  danger: "#A93226",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
};
