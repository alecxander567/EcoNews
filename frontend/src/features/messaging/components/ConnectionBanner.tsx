import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { ConnectionState } from "../types/messaging";

interface ConnectionBannerProps {
  state: ConnectionState;
  onRetry: () => void;
}

export function ConnectionBanner({ state, onRetry }: ConnectionBannerProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  if (state === "connected") {
    return null;
  }

  const isConnecting = state === "connecting";

  return (
    <View style={styles.banner}>
      <Ionicons
        name={isConnecting ? "sync-outline" : "cloud-offline-outline"}
        size={16}
        color={colors.textMuted}
      />

      <Text style={styles.text}>
        {isConnecting
          ? "Connecting to live messages…"
          : "Live updates are offline. Messages are sent over REST and retried safely."}
      </Text>

      {!isConnecting ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reconnect to live messages"
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={styles.retryLabel}>Reconnect</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      marginHorizontal: spacing.md,
      marginBottom: spacing.sm,
    },
    text: {
      flex: 1,
      fontSize: 11,
      lineHeight: 16,
      color: colors.textMuted,
    },
    retry: {
      minHeight: 32,
      paddingHorizontal: spacing.sm,
      justifyContent: "center",
    },
    retryLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.primary,
    },
    pressed: {
      opacity: 0.7,
    },
  });
