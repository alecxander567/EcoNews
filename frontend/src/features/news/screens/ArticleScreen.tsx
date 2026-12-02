import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { ErrorState, LoadingState } from "../../../components/ui/StateViews";
import { useBookmarksStore } from "../../../stores/bookmarks.store";
import { colors, radius, spacing } from "../../../theme";
import { singleArticleErrorMessage, useArticle } from "../hooks/useArticle";
import { formatDate, splitParagraphs } from "../utils/format";

export function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const articleId = Array.isArray(id) ? id[0] : id;
  const savedIds = useBookmarksStore((state) => state.ids);
  const toggleSaved = useBookmarksStore((state) => state.toggle);
  const {
    data: article,
    isPending,
    isError,
    error,
    refetch,
  } = useArticle(articleId);

  if (isPending) {
    return (
      <Screen>
        <LoadingState label="Opening story…" />
      </Screen>
    );
  }

  if (isError || !article) {
    return (
      <Screen>
        <ErrorState
          message={singleArticleErrorMessage(error) || "Article not found."}
          onRetry={() => void refetch()}
        />
      </Screen>
    );
  }

  const saved = savedIds.includes(article.id);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          {article.imageUrl ? (
            <Image
              source={{ uri: article.imageUrl }}
              style={styles.heroImage}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="leaf" size={42} color={colors.primary} />
          )}
        </View>

        <View style={styles.kickerRow}>
          <Text style={styles.kicker}>{article.category.toUpperCase()}</Text>
          <Pressable
            onPress={() => toggleSaved(article.id)}
            accessibilityRole="button"
            accessibilityLabel={saved ? "Remove bookmark" : "Bookmark article"}
            style={styles.saveButton}
          >
            <Ionicons
              name={saved ? "bookmark" : "bookmark-outline"}
              size={22}
              color={saved ? colors.primary : colors.textMuted}
            />
          </Pressable>
        </View>

        <Text style={styles.title}>{article.title}</Text>
        <Text style={styles.summary}>{article.summary}</Text>
        <Text style={styles.meta}>
          By {article.author} · {formatDate(article.publishedAt)} ·{" "}
          {article.readMinutes} min read
        </Text>

        <View style={styles.divider} />

        {splitParagraphs(article.content).map((paragraph, index) => (
          <Text key={index} style={styles.paragraph}>
            {paragraph}
          </Text>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  hero: {
    height: 180,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: spacing.lg,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  kickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  kicker: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    color: colors.primary,
  },
  saveButton: {
    padding: spacing.xs,
    minWidth: 40,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 33,
    color: colors.text,
    marginTop: spacing.sm,
  },
  summary: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  meta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.lg,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 24,
    color: colors.text,
    marginBottom: spacing.md,
  },
});
