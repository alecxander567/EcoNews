/**
 * Brand palette. These four colors are the design baseline documented in
 * architecture.md. Feature components must not hardcode hex values; they read
 * semantic tokens from the active theme instead.
 */
export const palette = {
  forest: "#135E4B",
  leaf: "#4CB572",
  mint: "#A1D8B5",
  mist: "#CCDCDB",
} as const;

export type ThemeScheme = "light" | "dark";

export interface ThemeColors {
  primary: string;
  onPrimary: string;
  secondary: string;
  onSecondary: string;
  accent: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  danger: string;
  onDanger: string;
  overlay: string;
}

export const lightColors: ThemeColors = {
  primary: palette.forest,
  onPrimary: "#FFFFFF",
  secondary: palette.leaf,
  onSecondary: "#0B2417",
  accent: palette.mint,
  background: palette.mist,
  surface: "#FFFFFF",
  surfaceMuted: "#F4FBF6",
  text: "#14231C",
  textMuted: "#3F5A4F",
  border: palette.mint,
  danger: "#A93226",
  onDanger: "#FFFFFF",
  overlay: "rgba(0, 0, 0, 0.45)",
};

export const darkColors: ThemeColors = {
  primary: "#6DD695",
  onPrimary: "#06130D",
  secondary: palette.mint,
  onSecondary: "#06130D",
  accent: "#1C3B2D",
  background: "#08130F",
  surface: "#0F1F18",
  surfaceMuted: "#14291F",
  text: "#E9F3ED",
  textMuted: "#A3BCAE",
  border: "#24412F",
  danger: "#FF7A6E",
  onDanger: "#2A0A06",
  overlay: "rgba(0, 0, 0, 0.6)",
};

export function getColors(scheme: ThemeScheme): ThemeColors {
  return scheme === "dark" ? darkColors : lightColors;
}
