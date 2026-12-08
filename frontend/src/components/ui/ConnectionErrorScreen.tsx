import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import {
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../theme";
import { AppLogo } from "./AppLogo";
import { RetryButton } from "./RetryButton";
import { Screen } from "./Screen";

interface ConnectionErrorScreenProps {
  onRetry: () => void;
}

/**
 * Full-screen fallback for when the API cannot be reached at all: no network,
 * a suspended or down server, or a server error during bootstrap. It explains
 * the likely causes without exposing technical details and offers one retry.
 */
export function ConnectionErrorScreen({ onRetry }: ConnectionErrorScreenProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Screen>
      <View style={styles.content}>
        <AppLogo size={88} />
        <Ionicons
          name="cloud-offline-outline"
          size={40}
          color={colors.primary}
        />
        <Text accessibilityRole="header" style={styles.title}>
          We can’t reach EcoNews
        </Text>
        <Text style={styles.message}>
          Check your internet connection and try again. The service may also be
          temporarily unavailable.
        </Text>
        <View style={styles.actions}>
          <RetryButton
            onPress={onRetry}
            accessibilityLabel="Retry connecting to EcoNews"
          />
        </View>
      </View>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: spacing.xl,
      gap: spacing.md,
    },
    title: {
      marginTop: spacing.sm,
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },
    message: {
      maxWidth: 320,
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: "center",
    },
    actions: {
      width: "100%",
      maxWidth: 320,
      marginTop: spacing.sm,
    },
  });
