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
import { useBookmarksStore } from "../../../stores/bookmarks.store";
import { colors, radius, spacing } from "../../../theme";
import { ArticleCard } from "../components/ArticleCard";
import { articleErrorMessage, useArticles } from "../hooks/useArticles";

export function SearchScreen() {
  const [text, setText] = useState("");
  const search = useDebounce(text.trim(), 350);
  const savedIds = useBookmarksStore((state) => state.ids);
  const toggleSaved = useBookmarksStore((state) => state.toggle);
  const { data, isPending, isError, error, refetch } = useArticles({
    search: search || undefined,
  });

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.headline}>Search</Text>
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

const styles = StyleSheet.create({
  header: {
    padding: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  headline: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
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
