import type { PropsWithChildren } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useThemedStyles, type ThemeColors } from "../../theme";

export function Screen({ children }: PropsWithChildren) {
  const styles = useThemedStyles(createStyles);

  return <SafeAreaView style={styles.root}>{children}</SafeAreaView>;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
  });
