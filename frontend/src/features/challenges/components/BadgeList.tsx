import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { BadgeProgress, UserBadge } from "../types/challenges";

interface BadgeListProps {
  badges: UserBadge[];
  allBadges?: BadgeProgress[];
  nextBadge?: BadgeProgress | null;
}

export function BadgeList({
  badges,
  allBadges = [],
  nextBadge,
}: BadgeListProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const total = allBadges.length;
  const title = total > 0 ? `Badges (${badges.length}/${total})` : "Badges";

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {badges.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyText}>
            Complete challenges to start earning badges. The first badge needs
            100 points.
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

      {nextBadge ? (
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.icon}>
              <Ionicons
                name="lock-closed-outline"
                size={16}
                color={colors.textMuted}
              />
            </View>
            <View style={styles.body}>
              <Text style={styles.name}>Next: {nextBadge.name}</Text>
              <Text style={styles.description}>{nextBadge.description}</Text>
            </View>
          </View>
          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityLabel={`${nextBadge.name} progress`}
            accessibilityValue={{
              min: 0,
              max: 100,
              now: nextBadge.progressPercent,
            }}
          >
            <View
              style={[styles.fill, { width: `${nextBadge.progressPercent}%` }]}
            />
          </View>
          <Text style={styles.description}>
            {nextBadge.progressPercent}% reached
          </Text>
        </View>
      ) : null}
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
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.background,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRadius: 3,
      backgroundColor: colors.primary,
    },
  });
