import { useMemo } from "react";

import type { ThemeColors } from "./colors";
import { useTheme } from "./useTheme";

const stylesCache = new WeakMap<
  (colors: ThemeColors) => unknown,
  Map<ThemeColors, unknown>
>();

/**
 * Builds a file-local StyleSheet from the active palette. Results are cached
 * per style factory and palette so list items share one sheet instead of
 * rebuilding it for every instance.
 */
export function useThemedStyles<T>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useTheme();

  return useMemo(() => {
    let byPalette = stylesCache.get(factory);
    if (!byPalette) {
      byPalette = new Map();
      stylesCache.set(factory, byPalette);
    }

    const cached = byPalette.get(colors);
    if (cached !== undefined) {
      return cached as T;
    }

    const styles = factory(colors);
    byPalette.set(colors, styles);
    return styles;
  }, [factory, colors]);
}
