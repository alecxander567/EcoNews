import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import {
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../theme";
import { AppLogo } from "./AppLogo";

/**
 * Branded wait screen used at boot and whenever the API has to be woken.
 * It never mentions the server: to the user it is simply "getting ready".
 */
export function StartupLoading() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.content}>
      <AppLogo size={88} />
      <ActivityIndicator size="large" color={colors.primary} />
      <Text accessibilityLiveRegion="polite" style={styles.label}>
        Getting things ready…
      </Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.md,
      padding: spacing.xl,
      backgroundColor: colors.background,
    },
    label: {
      fontSize: 14,
      color: colors.textMuted,
      textAlign: "center",
    },
  });
