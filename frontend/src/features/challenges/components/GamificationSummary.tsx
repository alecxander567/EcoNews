import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { formatPoints } from "../utils/format";

interface GamificationSummaryProps {
  points: number;
  currentStreak: number;
  longestStreak: number;
  badgeCount: number;
}

export function GamificationSummary({
  points,
  currentStreak,
  longestStreak,
  badgeCount,
}: GamificationSummaryProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <SummaryStat
        icon="leaf-outline"
        label="Points"
        value={formatPoints(points)}
      />
      <SummaryStat
        icon="flame-outline"
        label="Day streak"
        value={String(currentStreak)}
        note={`Best ${longestStreak}`}
      />
      <SummaryStat
        icon="ribbon-outline"
        label="Badges"
        value={String(badgeCount)}
      />
    </View>
  );
}

function SummaryStat({
  icon,
  label,
  value,
  note,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
  note?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    stat: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      alignItems: "center",
      gap: 2,
    },
    value: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    label: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.textMuted,
      textAlign: "center",
    },
    note: {
      fontSize: 10,
      color: colors.textMuted,
    },
  });
