import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { UserProfileAnalytics } from "../types/analytics";

interface ProfileAnalyticsCardProps {
  analytics: UserProfileAnalytics | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}

/**
 * Presentational summary of the user's reading and bookmarking activity
 * across environmental news categories.
 */
export function ProfileAnalyticsCard({
  analytics,
  isPending,
  isError,
  onRetry,
}: ProfileAnalyticsCardProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  if (isPending && !analytics) {
    return (
      <View style={styles.card}>
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.mutedText}>Loading reading insights…</Text>
        </View>
      </View>
    );
  }

  if (isError && !analytics) {
    return (
      <View style={styles.card}>
        <Text style={styles.mutedText}>
          We could not load your reading insights right now.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading reading insights"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.retryLabel}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (!analytics) {
    return null;
  }

  const hasActivity =
    analytics.articlesReadCount > 0 || analytics.bookmarkedCount > 0;

  return (
    <View style={styles.card}>
      <View style={styles.metricsRow}>
        <View style={styles.metricTile}>
          <Text style={styles.metricValue}>{analytics.articlesReadCount}</Text>
          <Text style={styles.metricLabel}>Articles read</Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricValue}>{analytics.bookmarkedCount}</Text>
          <Text style={styles.metricLabel}>Bookmarked</Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricValue}>{analytics.recentReads30d}</Text>
          <Text style={styles.metricLabel}>Last 30 days</Text>
        </View>
      </View>

      {analytics.topCategory ? (
        <View style={styles.topInterestRow}>
          <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
          <Text style={styles.topInterestLabel}>Top interest:</Text>
          <Text style={styles.topInterestValue} numberOfLines={1}>
            {analytics.topCategory.name}
          </Text>
        </View>
      ) : null}

      {analytics.categories.length > 0 ? (
        <View style={styles.breakdown}>
          <View style={styles.breakdownHeader}>
            <Text style={styles.breakdownTitle}>Topic breakdown</Text>
            <Text style={styles.breakdownHint}>Reads & bookmarks</Text>
          </View>

          {analytics.categories.map((category) => {
            const barWidth = Math.max(6, Math.min(100, category.sharePercent));

            return (
              <View key={category.id} style={styles.categoryRow}>
                <View style={styles.categoryHeader}>
                  <Text style={styles.categoryName} numberOfLines={1}>
                    {category.name}
                  </Text>
                  <Text style={styles.categoryShare}>
                    {category.sharePercent}%
                  </Text>
                </View>

                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${barWidth}%` }]} />
                </View>

                <Text style={styles.categoryMeta}>
                  {category.reads} {category.reads === 1 ? "read" : "reads"} ·{" "}
                  {category.bookmarks} saved
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={styles.emptyText}>
          {hasActivity
            ? "Read or bookmark categorized stories in the feed to see your topic breakdown."
            : "Read or bookmark stories in the feed to see your environmental topic interests."}
        </Text>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      gap: spacing.md,
    },
    loadingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    mutedText: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    retryButton: {
      alignSelf: "flex-start",
      minHeight: 36,
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    retryLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },
    metricsRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    metricTile: {
      flex: 1,
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
      alignItems: "center",
      gap: spacing.xs,
    },
    metricValue: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.primary,
    },
    metricLabel: {
      fontSize: 11,
      color: colors.textMuted,
      textAlign: "center",
    },
    topInterestRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      backgroundColor: colors.accent,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    topInterestLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
    },
    topInterestValue: {
      flex: 1,
      fontSize: 13,
      fontWeight: "800",
      color: colors.primary,
    },
    breakdown: {
      gap: spacing.sm,
    },
    breakdownHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    breakdownTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    breakdownHint: {
      fontSize: 11,
      color: colors.textMuted,
    },
    categoryRow: {
      gap: spacing.xs,
    },
    categoryHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    categoryName: {
      flex: 1,
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    categoryShare: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.primary,
    },
    barTrack: {
      height: 8,
      borderRadius: radius.sm,
      backgroundColor: colors.background,
      overflow: "hidden",
    },
    barFill: {
      height: "100%",
      borderRadius: radius.sm,
      backgroundColor: colors.primary,
    },
    categoryMeta: {
      fontSize: 11,
      color: colors.textMuted,
    },
    emptyText: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    pressed: {
      opacity: 0.7,
    },
  });
