import { router } from "expo-router";
import { useState } from "react";
import { FlatList, StyleSheet, Text, TextInput, View } from "react-native";

import { Screen } from "../../../components/ui/Screen";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import { useDebounce } from "../../../hooks/useDebounce";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { ArticleCard } from "../components/ArticleCard";
import { useToggleBookmark } from "../hooks/useBookmarks";
import { articleErrorMessage, useArticles } from "../hooks/useArticles";

export function SearchScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const search = useDebounce(text.trim(), 350);
  const toggleBookmark = useToggleBookmark();
  const { data, isPending, isError, error, refetch } = useArticles({
    search: search || undefined,
  });

  return (
    <Screen>
      <View style={styles.header}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Search topics, places, people…"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Search articles"
          autoCorrect={false}
          style={styles.input}
        />
      </View>

      {!search ? (
        <EmptyState
          icon="🔎"
          title="Find a story"
          message="Type a keyword to search across EcoNews articles."
        />
      ) : isPending ? (
        <LoadingState label="Searching…" />
      ) : isError ? (
        <ErrorState
          message={articleErrorMessage(error)}
          onRetry={() => void refetch()}
        />
      ) : (
        <FlatList
          data={data?.items ?? []}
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
          ListEmptyComponent={
            <EmptyState
              icon="🍃"
              title="No matches"
              message="Try a different keyword."
            />
          }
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
      gap: spacing.md,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: 15,
      minHeight: 48,
      color: colors.text,
    },
    list: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.xxl,
    },
  });
