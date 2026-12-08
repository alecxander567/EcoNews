import { router } from "expo-router";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { Screen } from "../../../components/ui/Screen";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import { spacing, useThemedStyles, type ThemeColors } from "../../../theme";
import { ArticleCard } from "../components/ArticleCard";
import { useBookmarks, useToggleBookmark } from "../hooks/useBookmarks";
import { articleErrorMessage } from "../hooks/useArticles";

export function SavedScreen() {
  const styles = useThemedStyles(createStyles);
  const { data, isPending, isError, error, refetch } = useBookmarks({
    limit: 50,
  });
  const toggleBookmark = useToggleBookmark();
  const savedArticles = data?.items ?? [];

  return (
    <Screen edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.headline}>Bookmarks</Text>
        <Text style={styles.subtitle}>
          {data?.total
            ? `${data.total} ${data.total === 1 ? "story" : "stories"} you saved for later.`
            : "Stories you saved for later."}
        </Text>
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
          renderItem={({ item }) => {
            const saved = item.viewer?.bookmarked ?? true;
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
        />
      )}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
      paddingBottom: spacing.lg,
    },
  });
