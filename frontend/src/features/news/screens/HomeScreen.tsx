import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { AppLogo } from "../../../components/ui/AppLogo";
import { Screen } from "../../../components/ui/Screen";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import { useBookmarksStore } from "../../../stores/bookmarks.store";
import { colors, radius, spacing } from "../../../theme";
import { ArticleCard } from "../components/ArticleCard";
import { articleErrorMessage, useArticles } from "../hooks/useArticles";
import { useCategories } from "../hooks/useCategories";

export function HomeScreen() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const savedIds = useBookmarksStore((state) => state.ids);
  const toggleSaved = useBookmarksStore((state) => state.toggle);
  const { data: categories = [] } = useCategories();
  const { data, isPending, isFetching, isError, error, refetch } = useArticles({
    category: selectedCategory ?? undefined,
  });

  if (isPending) {
    return (
      <Screen>
        <LoadingState label="Loading the latest stories…" />
      </Screen>
    );
  }

  if (isError) {
    return (
      <Screen>
        <ErrorState
          message={articleErrorMessage(error)}
          onRetry={() => void refetch()}
        />
      </Screen>
    );
  }

  const articles = data?.items ?? [];

  return (
    <Screen>
      <FlatList
        data={articles}
        keyExtractor={(article) => article.id}
        renderItem={({ item }) => (
          <ArticleCard
            article={item}
            saved={savedIds.includes(item.id)}
            onPress={() =>
              router.push({
                pathname: "/article/[id]",
                params: { id: item.id },
              })
            }
            onToggleSaved={() => toggleSaved(item.id)}
          />
        )}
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
            </View>
            <Text style={styles.subtitle}>Stories for a greener tomorrow.</Text>

            <View style={styles.chipRow}>
              {["All", ...categories.map((category) => category.name)].map(
                (name) => {
                  const active = (selectedCategory ?? "All") === name;
                  return (
                    <Pressable
                      key={name}
                      onPress={() =>
                        setSelectedCategory(name === "All" ? null : name)
                      }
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
                },
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="🌱"
            title="No stories yet"
            message="Check back soon for fresh environmental news."
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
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
    color: colors.surface,
  },
  pressed: {
    opacity: 0.7,
  },
});
