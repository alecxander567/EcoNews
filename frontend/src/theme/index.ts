/**
 * Theme entry point. Colors are semantic tokens resolved at runtime by
 * `useTheme`; spacing and radius are static design scales.
 */
export {
  darkColors,
  getColors,
  lightColors,
  palette,
  type ThemeColors,
  type ThemeScheme,
} from "./colors";
export { useTheme, type Theme } from "./useTheme";
export { useThemedStyles } from "./useThemedStyles";
export type { ThemeMode } from "../stores/theme.store";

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
