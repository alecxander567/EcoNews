import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { AppLogo } from "../../../components/ui/AppLogo";
import { Screen } from "../../../components/ui/Screen";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useUnreadNotificationCount } from "../../notifications/hooks/useNotifications";
import { ArticleCard } from "../components/ArticleCard";
import { useToggleBookmark } from "../hooks/useBookmarks";
import { articleErrorMessage, useArticles } from "../hooks/useArticles";
import { useCategories } from "../hooks/useCategories";

export function HomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const toggleBookmark = useToggleBookmark();
  const unreadNotifications = useUnreadNotificationCount();
  const { data: categories = [] } = useCategories();
  const { data, isPending, isFetching, isError, error, refetch } = useArticles({
    category: selectedCategory ?? undefined,
  });

  // The feed refreshes itself whenever the tab regains focus, so an approved
  // story appears without a manual pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  if (isPending) {
    return (
      <Screen edges={["top", "left", "right"]}>
        <LoadingState label="Loading the latest stories…" />
      </Screen>
    );
  }

  if (isError) {
    return (
      <Screen edges={["top", "left", "right"]}>
        <ErrorState
          message={articleErrorMessage(error)}
          onRetry={() => void refetch()}
        />
      </Screen>
    );
  }

  const articles = data?.items ?? [];
  const selectedCategoryName = categories.find(
    (category) => category.slug === selectedCategory,
  )?.name;
  const categoryFilters = [
    { slug: null, name: "All" },
    ...categories.map((category) => ({
      slug: category.slug,
      name: category.name,
    })),
  ];

  return (
    <Screen edges={["top", "left", "right"]}>
      <FlatList
        data={articles}
        keyExtractor={(article) => article.id}
        renderItem={({ item }) => {
          const saved = item.viewer?.bookmarked ?? false;
          return (
            <ArticleCard
              article={item}
              saved={saved}
              onPress={() =>
                router.push({
                  pathname: "/article/[id]",
                  params: { id: item.id },
                })
              }
              onToggleSaved={() =>
                toggleBookmark.mutate({
                  articleId: item.id,
                  bookmarked: !saved,
                })
              }
            />
          );
        }}
        contentContainerStyle={styles.list}
        refreshing={isFetching && !isPending}
        onRefresh={() => void refetch()}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <AppLogo size={48} />
              <View style={styles.brandText}>
                <Text style={styles.eyebrow}>ECO - CONSCIOUS LIVING</Text>
                <Text style={styles.headline}>EcoNews</Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  unreadNotifications.data?.count
                    ? `Open notifications, ${unreadNotifications.data.count} unread`
                    : "Open notifications"
                }
                onPress={() => router.push("/notifications")}
                style={({ pressed }) => [
                  styles.bellButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="notifications-outline"
                  size={22}
                  color={colors.primary}
                />
                {unreadNotifications.data?.count ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeLabel}>
                      {unreadNotifications.data.count > 99
                        ? "99+"
                        : unreadNotifications.data.count}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
            <Text style={styles.subtitle}>Stories for a greener tomorrow.</Text>

            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search articles"
                onPress={() => router.push("/search")}
                style={({ pressed }) => [
                  styles.searchButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="search-outline"
                  size={18}
                  color={colors.textMuted}
                />
                <Text
                  style={styles.searchLabel}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  Search stories…
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Submit an article"
                onPress={() => router.push("/submit-article")}
                style={({ pressed }) => [
                  styles.submitButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={18}
                  color={colors.onPrimary}
                />
                <Text style={styles.submitLabel}>Submit a story</Text>
              </Pressable>
            </View>

            <View style={styles.chipRow}>
              {categoryFilters.map(({ slug, name }) => {
                const active = selectedCategory === slug;
                return (
                  <Pressable
                    key={slug ?? "all"}
                    onPress={() => setSelectedCategory(slug)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipLabel,
                        active && styles.chipLabelActive,
                      ]}
                    >
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          selectedCategory ? (
            <EmptyState
              icon="🌱"
              title={`No ${selectedCategoryName ?? "matching"} stories yet`}
              message="Try another category or check back soon for fresh environmental news."
            />
          ) : (
            <EmptyState
              icon="🌱"
              title="No stories yet"
              message="Check back soon for fresh environmental news."
            />
          )
        }
      />
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: {
      padding: spacing.lg,
      paddingBottom: spacing.lg,
    },
    header: {
      gap: spacing.xs,
      marginBottom: spacing.lg,
    },
    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
    },
    brandText: {
      flex: 1,
      gap: spacing.xs,
    },
    bellButton: {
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
    eyebrow: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.2,
      color: colors.primary,
    },
    headline: {
      fontSize: 30,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 14,
      color: colors.textMuted,
      marginBottom: spacing.sm,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      alignSelf: "stretch",
      marginTop: spacing.xs,
    },
    searchButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 44,
      paddingHorizontal: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    searchLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: "500",
      color: colors.textMuted,
    },
    submitButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      minHeight: 44,
      paddingHorizontal: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    submitLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    chipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    chip: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      minHeight: 36,
      justifyContent: "center",
    },
    chipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textMuted,
    },
    chipLabelActive: {
      color: colors.onPrimary,
    },
    pressed: {
      opacity: 0.7,
    },
  });
