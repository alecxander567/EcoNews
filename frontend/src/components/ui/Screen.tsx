import type { PropsWithChildren } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { useThemedStyles, type ThemeColors } from "../../theme";

interface ScreenProps {
  /**
   * Safe-area edges to inset. Defaults to every edge. Screens inside the tab
   * navigator omit "bottom" because the tab bar already handles that inset.
   */
  edges?: Edge[];
}

export function Screen({ children, edges }: PropsWithChildren<ScreenProps>) {
  const styles = useThemedStyles(createStyles);

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {children}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
  });
