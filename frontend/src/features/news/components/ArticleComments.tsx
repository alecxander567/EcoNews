import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { RetryButton } from "../../../components/ui/RetryButton";
import { UserAvatar } from "../../../components/ui/UserAvatar";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { ArticleComment } from "../types/interactions";
import { formatDate } from "../utils/format";

interface ArticleCommentsProps {
  comments: ArticleComment[];
  total: number;
  page: number;
  totalPages: number;
  currentUserId: string | null;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage: string;
  submitError: string;
  isSubmitting: boolean;
  deletingId: string | null;
  onRetry: () => void;
  onLoadMore: () => void;
  onSubmit: (content: string) => Promise<void>;
  onDelete: (commentId: string) => void;
}

export function ArticleComments({
  comments,
  total,
  page,
  totalPages,
  currentUserId,
  isPending,
  isFetching,
  isError,
  errorMessage,
  submitError,
  isSubmitting,
  deletingId,
  onRetry,
  onLoadMore,
  onSubmit,
  onDelete,
}: ArticleCommentsProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [content, setContent] = useState("");

  const submit = async () => {
    const trimmed = content.trim();
    if (!trimmed || isSubmitting) {
      return;
    }

    try {
      await onSubmit(trimmed);
      setContent("");
    } catch {
      // The screen surfaces the mutation error next to the composer.
    }
  };

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Text style={styles.heading}>Comments</Text>
        <Text style={styles.total}>{total}</Text>
      </View>

      <View style={styles.composer}>
        <TextInput
          value={content}
          onChangeText={setContent}
          placeholder="Add to the conversation…"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Write a comment"
          multiline
          maxLength={2000}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Post comment"
          accessibilityState={{
            disabled: isSubmitting || !content.trim(),
            busy: isSubmitting,
          }}
          disabled={isSubmitting || !content.trim()}
          onPress={() => void submit()}
          style={({ pressed }) => [
            styles.postButton,
            (isSubmitting || !content.trim()) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.postLabel}>Post</Text>
          )}
        </Pressable>
      </View>

      {submitError ? <Text style={styles.error}>{submitError}</Text> : null}

      {isPending ? (
        <View style={styles.state}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : isError ? (
        <View style={styles.state}>
          <Text style={styles.error}>{errorMessage}</Text>
          <RetryButton
            accessibilityLabel="Try loading comments again"
            onPress={onRetry}
          />
        </View>
      ) : comments.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name="chatbubbles-outline"
            size={28}
            color={colors.textMuted}
          />
          <Text style={styles.emptyText}>
            No comments yet. Start the conversation.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {comments.map((comment) => {
            const author = comment.author?.displayName ?? "EcoNews member";
            const username = comment.author?.username;
            const isOwn = Boolean(
              currentUserId && comment.author?.id === currentUserId,
            );

            return (
              <View key={comment.id} style={styles.comment}>
                <View style={styles.commentHeader}>
                  <UserAvatar
                    name={author}
                    avatarUrl={comment.author?.avatarUrl}
                    size={28}
                  />
                  <View style={styles.commentIdentity}>
                    <Text style={styles.author}>{author}</Text>
                    {username ? (
                      <Text style={styles.username}>@{username}</Text>
                    ) : null}
                    <Text style={styles.date}>
                      {formatDate(comment.createdAt)}
                    </Text>
                  </View>
                  {isOwn ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Delete comment"
                      accessibilityState={{ busy: deletingId === comment.id }}
                      disabled={deletingId === comment.id}
                      onPress={() => onDelete(comment.id)}
                      hitSlop={8}
                      style={styles.deleteButton}
                    >
                      {deletingId === comment.id ? (
                        <ActivityIndicator size="small" color={colors.danger} />
                      ) : (
                        <Ionicons
                          name="trash-outline"
                          size={17}
                          color={colors.danger}
                        />
                      )}
                    </Pressable>
                  ) : null}
                </View>
                <Text style={styles.commentText}>{comment.content}</Text>
              </View>
            );
          })}

          {page < totalPages ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Load more comments"
              accessibilityState={{ busy: isFetching }}
              disabled={isFetching}
              onPress={onLoadMore}
              style={({ pressed }) => [
                styles.loadMore,
                pressed && styles.pressed,
              ]}
            >
              {isFetching ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.loadMoreLabel}>Load more comments</Text>
              )}
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    section: {
      marginTop: spacing.xl,
      gap: spacing.md,
    },
    headingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    heading: {
      fontSize: 19,
      fontWeight: "800",
      color: colors.text,
    },
    total: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textMuted,
    },
    composer: {
      gap: spacing.sm,
    },
    input: {
      minHeight: 88,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: 15,
      lineHeight: 21,
      color: colors.text,
      textAlignVertical: "top",
    },
    postButton: {
      alignSelf: "flex-end",
      minHeight: 42,
      minWidth: 92,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    postLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    disabled: {
      opacity: 0.5,
    },
    pressed: {
      opacity: 0.75,
    },
    error: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    state: {
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.lg,
    },
    retry: {
      minHeight: 40,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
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
    empty: {
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    emptyText: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
    },
    list: {
      gap: spacing.md,
    },
    comment: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.xs,
    },
    commentHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    commentIdentity: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: spacing.xs,
    },
    author: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },
    username: {
      fontSize: 12,
      color: colors.textMuted,
    },
    date: {
      fontSize: 11,
      color: colors.textMuted,
    },
    deleteButton: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
    },
    commentText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.text,
    },
    loadMore: {
      minHeight: 46,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    loadMoreLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primary,
    },
  });
