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
import type { ArticleDetailStats, VoteType } from "../types/article";

interface ArticleReactionsProps {
  stats: ArticleDetailStats;
  viewerVote: VoteType | null;
  bookmarked: boolean;
  isVoting: boolean;
  isBookmarking: boolean;
  onVote: (vote: VoteType) => void;
  onRemoveVote: () => void;
  onToggleBookmark: () => void;
}

export function ArticleReactions({
  stats,
  viewerVote,
  bookmarked,
  isVoting,
  isBookmarking,
  onVote,
  onRemoveVote,
  onToggleBookmark,
}: ArticleReactionsProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const vote = (nextVote: VoteType) => {
    if (viewerVote === nextVote) {
      onRemoveVote();
      return;
    }
    onVote(nextVote);
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          viewerVote === "UPVOTE" ? "Remove upvote" : "Upvote this article"
        }
        accessibilityState={{ selected: viewerVote === "UPVOTE" }}
        disabled={isVoting}
        onPress={() => vote("UPVOTE")}
        style={({ pressed }) => [
          styles.action,
          viewerVote === "UPVOTE" && styles.active,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={
            viewerVote === "UPVOTE"
              ? "arrow-up-circle"
              : "arrow-up-circle-outline"
          }
          size={22}
          color={viewerVote === "UPVOTE" ? colors.primary : colors.textMuted}
        />
        <Text style={styles.count}>{stats.upvotes}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          viewerVote === "DOWNVOTE"
            ? "Remove downvote"
            : "Downvote this article"
        }
        accessibilityState={{ selected: viewerVote === "DOWNVOTE" }}
        disabled={isVoting}
        onPress={() => vote("DOWNVOTE")}
        style={({ pressed }) => [
          styles.action,
          viewerVote === "DOWNVOTE" && styles.active,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={
            viewerVote === "DOWNVOTE"
              ? "arrow-down-circle"
              : "arrow-down-circle-outline"
          }
          size={22}
          color={viewerVote === "DOWNVOTE" ? colors.primary : colors.textMuted}
        />
        <Text style={styles.count}>{stats.downvotes}</Text>
      </Pressable>

      <View style={styles.meta}>
        <Ionicons
          name="chatbubble-outline"
          size={18}
          color={colors.textMuted}
        />
        <Text style={styles.metaText}>{stats.commentCount}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={bookmarked ? "Remove bookmark" : "Bookmark article"}
        accessibilityState={{ selected: bookmarked, busy: isBookmarking }}
        disabled={isBookmarking}
        onPress={onToggleBookmark}
        style={({ pressed }) => [styles.bookmark, pressed && styles.pressed]}
      >
        {isBookmarking ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Ionicons
            name={bookmarked ? "bookmark" : "bookmark-outline"}
            size={22}
            color={bookmarked ? colors.primary : colors.textMuted}
          />
        )}
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: colors.border,
      marginTop: spacing.lg,
    },
    action: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      minHeight: 44,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
    },
    active: {
      backgroundColor: colors.accent,
    },
    pressed: {
      opacity: 0.7,
    },
    count: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    meta: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      marginLeft: spacing.sm,
    },
    metaText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.textMuted,
    },
    bookmark: {
      marginLeft: "auto",
      minWidth: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
  });
