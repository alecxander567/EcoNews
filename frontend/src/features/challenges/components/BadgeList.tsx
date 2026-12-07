import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { UserBadge } from "../types/challenges";

export function BadgeList({ badges }: { badges: UserBadge[] }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Badges</Text>

      {badges.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyText}>
            Complete challenges to start earning badges.
          </Text>
        </View>
      ) : (
        <View style={styles.card}>
          {badges.map((entry) => (
            <View key={entry.badge.id} style={styles.row}>
              <View style={styles.icon}>
                <Ionicons
                  name="ribbon-outline"
                  size={18}
                  color={colors.primary}
                />
              </View>
              <View style={styles.body}>
                <Text style={styles.name}>{entry.badge.name}</Text>
                <Text style={styles.description} numberOfLines={2}>
                  {entry.badge.description}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    section: {
      gap: spacing.sm,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "800",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      color: colors.textMuted,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      gap: spacing.md,
    },
    emptyText: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
    },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    body: {
      flex: 1,
      gap: 1,
    },
    name: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    description: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textMuted,
    },
  });
