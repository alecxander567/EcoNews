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
import type { CommunityPostComment } from "../types/communities";

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

interface CommunityCommentsProps {
  comments: CommunityPostComment[];
  total: number;
  currentUserId: string | null;
  canComment: boolean;
  isPending: boolean;
  isFetchingNextPage: boolean;
  isError: boolean;
  errorMessage: string;
  submitError: string;
  isSubmitting: boolean;
  updatingId: string | null;
  deletingId: string | null;
  hasNextPage: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  onSubmit: (content: string, parentCommentId?: string) => Promise<void>;
  onUpdate: (commentId: string, content: string) => Promise<void>;
  onDelete: (commentId: string) => void;
}

/** Presentational comment thread for one community post. */
export function CommunityComments({
  comments,
  total,
  currentUserId,
  canComment,
  isPending,
  isFetchingNextPage,
  isError,
  errorMessage,
  submitError,
  isSubmitting,
  updatingId,
  deletingId,
  hasNextPage,
  onRetry,
  onLoadMore,
  onSubmit,
  onUpdate,
  onDelete,
}: CommunityCommentsProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [content, setContent] = useState("");
  const [replyTarget, setReplyTarget] = useState<CommunityPostComment | null>(
    null,
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const startReply = (comment: CommunityPostComment) => {
    if (!canComment || editingId !== null) {
      return;
    }

    setReplyTarget(comment);
  };

  const cancelReply = () => setReplyTarget(null);

  const startEdit = (comment: CommunityPostComment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
    setReplyTarget(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditContent("");
  };

  const submit = async () => {
    const trimmed = content.trim();

    if (!trimmed || isSubmitting) {
      return;
    }

    try {
      await onSubmit(trimmed, replyTarget?.id);
      setContent("");
      setReplyTarget(null);
    } catch {
      // The screen surfaces the mutation error next to the composer.
    }
  };

  const saveEdit = async () => {
    const trimmed = editContent.trim();

    if (!editingId || !trimmed || updatingId === editingId) {
      return;
    }

    try {
      await onUpdate(editingId, trimmed);
      cancelEdit();
    } catch {
      // The screen surfaces the mutation error.
    }
  };

  const handleDelete = (commentId: string) => {
    onDelete(commentId);

    if (editingId === commentId) {
      cancelEdit();
    }

    if (replyTarget?.id === commentId) {
      setReplyTarget(null);
    }
  };

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Text style={styles.heading}>Comments</Text>
        <Text style={styles.total}>{total}</Text>
      </View>

      {canComment && comments.length > 0 ? (
        <Text style={styles.hint}>Long press a comment to reply.</Text>
      ) : null}

      {canComment ? (
        <View style={styles.composer}>
          {replyTarget ? (
            <View style={styles.replyBanner}>
              <Ionicons
                name="return-down-forward-outline"
                size={16}
                color={colors.primary}
              />
              <Text style={styles.replyBannerText} numberOfLines={1}>
                Replying to{" "}
                <Text style={styles.replyMention}>
                  @{replyTarget.author?.username ?? "member"}
                </Text>
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel reply"
                onPress={cancelReply}
                hitSlop={8}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          ) : null}

          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder={
              replyTarget
                ? `Reply to @${replyTarget.author?.username ?? "member"}…`
                : "Add to the conversation…"
            }
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Write a comment"
            multiline
            maxLength={2000}
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={replyTarget ? "Post reply" : "Post comment"}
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
              <Text style={styles.postLabel}>
                {replyTarget ? "Reply" : "Post"}
              </Text>
            )}
          </Pressable>
        </View>
      ) : (
        <Text style={styles.notice}>
          Join this community to join the conversation.
        </Text>
      )}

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
              currentUserId &&
              comment.author?.userId &&
              comment.author.userId === currentUserId,
            );
            const isEditing = editingId === comment.id;
            const isReplyTarget = replyTarget?.id === comment.id;
            const isUpdating = updatingId === comment.id;
            const isDeleting = deletingId === comment.id;

            return (
              <View
                key={comment.id}
                style={[
                  styles.comment,
                  isReplyTarget && styles.commentTargeted,
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Comment by ${author}`}
                  accessibilityHint={
                    canComment ? "Long press to reply" : undefined
                  }
                  delayLongPress={300}
                  onLongPress={() => startReply(comment)}
                  style={styles.commentBody}
                >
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
                  </View>

                  {comment.parentAuthor ? (
                    <Text style={styles.replyContext}>
                      Replying to{" "}
                      <Text style={styles.replyMention}>
                        @{comment.parentAuthor.username}
                      </Text>
                    </Text>
                  ) : null}

                  {isEditing ? (
                    <TextInput
                      value={editContent}
                      onChangeText={setEditContent}
                      accessibilityLabel="Edit comment"
                      multiline
                      maxLength={2000}
                      autoFocus
                      style={styles.editInput}
                    />
                  ) : (
                    <Text style={styles.commentText}>{comment.content}</Text>
                  )}
                </Pressable>

                <View style={styles.actions}>
                  {isEditing ? (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Save comment"
                        accessibilityState={{
                          disabled: isUpdating || !editContent.trim(),
                          busy: isUpdating,
                        }}
                        disabled={isUpdating || !editContent.trim()}
                        onPress={() => void saveEdit()}
                        style={({ pressed }) => [
                          styles.actionButton,
                          (isUpdating || !editContent.trim()) &&
                            styles.disabled,
                          pressed && styles.pressed,
                        ]}
                      >
                        {isUpdating ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.primary}
                          />
                        ) : (
                          <Text style={styles.actionPrimary}>Save</Text>
                        )}
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Cancel editing"
                        onPress={cancelEdit}
                        style={({ pressed }) => [
                          styles.actionButton,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.actionMuted}>Cancel</Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      {canComment ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Reply to ${author}`}
                          onPress={() => startReply(comment)}
                          style={({ pressed }) => [
                            styles.actionButton,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Ionicons
                            name="return-down-forward-outline"
                            size={15}
                            color={colors.primary}
                          />
                          <Text style={styles.actionPrimary}>Reply</Text>
                        </Pressable>
                      ) : null}

                      {isOwn ? (
                        <>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Edit comment"
                            onPress={() => startEdit(comment)}
                            style={({ pressed }) => [
                              styles.actionButton,
                              pressed && styles.pressed,
                            ]}
                          >
                            <Ionicons
                              name="pencil-outline"
                              size={15}
                              color={colors.primary}
                            />
                            <Text style={styles.actionPrimary}>Edit</Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Delete comment"
                            accessibilityState={{ busy: isDeleting }}
                            disabled={isDeleting}
                            onPress={() => handleDelete(comment.id)}
                            style={({ pressed }) => [
                              styles.actionButton,
                              pressed && styles.pressed,
                            ]}
                          >
                            {isDeleting ? (
                              <ActivityIndicator
                                size="small"
                                color={colors.danger}
                              />
                            ) : (
                              <>
                                <Ionicons
                                  name="trash-outline"
                                  size={15}
                                  color={colors.danger}
                                />
                                <Text style={styles.actionDanger}>Delete</Text>
                              </>
                            )}
                          </Pressable>
                        </>
                      ) : null}
                    </>
                  )}
                </View>
              </View>
            );
          })}

          {hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Load more comments"
              accessibilityState={{ busy: isFetchingNextPage }}
              disabled={isFetchingNextPage}
              onPress={onLoadMore}
              style={({ pressed }) => [
                styles.loadMore,
                pressed && styles.pressed,
              ]}
            >
              {isFetchingNextPage ? (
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
    hint: {
      fontSize: 12,
      color: colors.textMuted,
    },
    composer: {
      gap: spacing.sm,
    },
    replyBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    replyBannerText: {
      flex: 1,
      fontSize: 13,
      color: colors.text,
    },
    replyMention: {
      fontWeight: "800",
      color: colors.primary,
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
    editInput: {
      minHeight: 64,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: radius.sm,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      fontSize: 14,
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
    notice: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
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
    commentTargeted: {
      borderColor: colors.primary,
      backgroundColor: colors.accent,
    },
    commentBody: {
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
    replyContext: {
      fontSize: 12,
      color: colors.textMuted,
    },
    commentText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.text,
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      marginTop: spacing.xs,
    },
    actionButton: {
      minHeight: 32,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    actionPrimary: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    actionMuted: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
    },
    actionDanger: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.danger,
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
