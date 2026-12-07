import Ionicons from "@expo/vector-icons/Ionicons";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { Article } from "../types/article";
import { formatDate, truncate } from "../utils/format";

interface ArticleCardProps {
  article: Article;
  saved: boolean;
  onPress: () => void;
  onToggleSaved: () => void;
}

export function ArticleCard({
  article,
  saved,
  onPress,
  onToggleSaved,
}: ArticleCardProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const category = article.categories[0]?.name ?? "News";
  const summary = article.summary ?? article.excerpt ?? "";
  const source = article.publisherName ?? article.source?.name ?? "EcoNews";
  const meta = [
    source,
    formatDate(article.publishedAt),
    `${article.readMinutes} min read`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Read ${article.title}`}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
      >
        <View style={styles.thumbnail}>
          {article.imageUrl ? (
            <Image
              source={{ uri: article.imageUrl }}
              style={styles.image}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="leaf" size={28} color={colors.primary} />
          )}
        </View>

        <View style={styles.body}>
          <Text style={styles.category}>{category.toUpperCase()}</Text>
          <Text style={styles.title} numberOfLines={2}>
            {article.title}
          </Text>
          {summary ? (
            <Text style={styles.summary} numberOfLines={2}>
              {truncate(summary, 110)}
            </Text>
          ) : null}
          <Text style={styles.meta}>{meta}</Text>
        </View>
      </Pressable>

      <Pressable
        onPress={onToggleSaved}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={saved ? "Remove bookmark" : "Bookmark article"}
        style={styles.bookmark}
      >
        <Ionicons
          name={saved ? "bookmark" : "bookmark-outline"}
          size={20}
          color={saved ? colors.primary : colors.textMuted}
        />
      </Pressable>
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
      marginBottom: spacing.md,
      overflow: "hidden",
    },
    pressable: {
      flexDirection: "row",
      padding: spacing.md,
      gap: spacing.md,
      minHeight: 96,
    },
    pressed: {
      opacity: 0.7,
    },
    thumbnail: {
      width: 72,
      height: 72,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    image: {
      width: "100%",
      height: "100%",
    },
    body: {
      flex: 1,
      paddingRight: spacing.xl,
      gap: spacing.xs,
    },
    category: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 0.8,
      color: colors.primary,
    },
    title: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    summary: {
      fontSize: 13,
      color: colors.textMuted,
    },
    meta: {
      fontSize: 11,
      color: colors.textMuted,
    },
    bookmark: {
      position: "absolute",
      top: spacing.sm,
      right: spacing.sm,
      padding: spacing.xs,
      minWidth: 36,
      minHeight: 36,
      alignItems: "center",
      justifyContent: "center",
    },
  });
