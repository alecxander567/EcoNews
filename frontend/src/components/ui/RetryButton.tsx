import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../theme";

interface RetryButtonProps {
  onPress: () => void;
  label?: string;
  accessibilityLabel?: string;
  loading?: boolean;
  disabled?: boolean;
}

/**
 * Canonical retry action for every error state. It keeps the compact 44px
 * touch target used in inline error blocks but matches the solid primary
 * appearance of the feed and bookmark error states.
 */
export function RetryButton({
  onPress,
  label = "Try again",
  accessibilityLabel,
  loading = false,
  disabled = false,
}: RetryButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <Text style={styles.label}>{label}</Text>
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      alignSelf: "center",
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.85,
    },
    label: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
  });
