import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme, useThemedStyles, type ThemeColors } from "../../theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

interface HeaderIconButtonProps {
  icon: IconName;
  accessibilityLabel: string;
  count?: number;
  onPress: () => void;
}

/** Round header action with an optional unread count badge. */
export function HeaderIconButton({
  icon,
  accessibilityLabel,
  count = 0,
  onPress,
}: HeaderIconButtonProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const label =
    count > 0 ? `${accessibilityLabel}, ${count} unread` : accessibilityLabel;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={colors.primary} />
      {count > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeLabel}>{count > 99 ? "99+" : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      position: "absolute",
      top: -4,
      right: -4,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      backgroundColor: colors.danger,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeLabel: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.onDanger,
    },
    pressed: {
      opacity: 0.7,
    },
  });
