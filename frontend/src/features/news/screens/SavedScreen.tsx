import { router } from "expo-router";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { Screen } from "../../../components/ui/Screen";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import { useBookmarksStore } from "../../../stores/bookmarks.store";
import { colors, spacing } from "../../../theme";
import { ArticleCard } from "../components/ArticleCard";
import { articleErrorMessage, useArticles } from "../hooks/useArticles";

export function SavedScreen() {
  const savedIds = useBookmarksStore((state) => state.ids);
  const toggleSaved = useBookmarksStore((state) => state.toggle);
  const { data, isPending, isError, error, refetch } = useArticles({
    limit: 50,
  });
  const savedArticles = (data?.items ?? []).filter((article) =>
    savedIds.includes(article.id),
  );

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.headline}>Bookmarks</Text>
        <Text style={styles.subtitle}>Stories you saved for later.</Text>
      </View>

      {isPending ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState
          message={articleErrorMessage(error)}
          onRetry={() => void refetch()}
        />
      ) : savedArticles.length === 0 ? (
        <EmptyState
          icon="🔖"
          title="Nothing saved yet"
          message="Tap the bookmark icon on any article to keep it here."
        />
      ) : (
        <FlatList
          data={savedArticles}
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
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  headline: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
});
