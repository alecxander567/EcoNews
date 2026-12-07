import { useColorScheme } from "react-native";

import { useThemeStore, type ThemeMode } from "../stores/theme.store";
import { getColors, type ThemeColors, type ThemeScheme } from "./colors";

export interface Theme {
  colors: ThemeColors;
  scheme: ThemeScheme;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void;
}

/**
 * Resolves the active palette from the persisted preference and the device
 * color scheme. Components subscribe here so a change repaints immediately.
 */
export function useTheme(): Theme {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const cycleMode = useThemeStore((state) => state.cycleMode);
  const systemScheme = useColorScheme();

  const scheme: ThemeScheme =
    mode === "SYSTEM"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : mode === "DARK"
        ? "dark"
        : "light";

  return {
    colors: getColors(scheme),
    scheme,
    mode,
    setMode,
    cycleMode,
  };
}
