import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { ErrorState, LoadingState } from "../../../components/ui/StateViews";
import { HttpError } from "../../../lib/api/client";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { ReportAction } from "../../reports/components/ReportAction";
import { useReportTarget } from "../../reports/hooks/useReportTarget";
import { CommunityAuthorAvatar } from "../components/CommunityAuthorAvatar";
import { CommunityComments } from "../components/CommunityComments";
import { CommunityPostMedia } from "../components/CommunityPostMedia";
import {
  useCommunity,
  useCommunityPost,
  useCommunityPostComments,
  useCreateCommunityPostComment,
  useDeleteCommunityPostComment,
  useUpdateCommunityPostComment,
  useVoteCommunityPost,
} from "../hooks/useCommunities";
import type { CommunityPostStatus } from "../types/communities";

const STATUS_LABELS: Record<CommunityPostStatus, string> = {
  PENDING: "Awaiting review",
  PUBLISHED: "Published",
  REJECTED: "Rejected",
  REMOVED: "Removed",
};

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function errorMessage(error: Error | null): string {
  if (!error) {
    return "";
  }

  return error instanceof HttpError
    ? error.message
    : "Something went wrong. Please try again.";
}

export function CommunityPostScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{
    communityId?: string | string[];
    postId?: string | string[];
  }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");
  const postId = Array.isArray(params.postId)
    ? params.postId[0]
    : (params.postId ?? "");

  const { data: currentUser } = useCurrentUser();
  const community = useCommunity(communityId);
  const post = useCommunityPost(communityId, postId);
  const comments = useCommunityPostComments(
    communityId,
    postId,
    20,
    post.data?.status === "PUBLISHED",
  );
  const vote = useVoteCommunityPost(communityId);
  const createComment = useCreateCommunityPostComment(communityId, postId);
  const updateComment = useUpdateCommunityPostComment(communityId, postId);
  const deleteComment = useDeleteCommunityPostComment(communityId, postId);
  const report = useReportTarget("COMMUNITY_POST", postId);

  if (post.isPending) {
    return (
      <Screen>
        <LoadingState label="Opening discussion…" />
      </Screen>
    );
  }

  if (post.isError || !post.data) {
    return (
      <Screen>
        <ErrorState
          message={errorMessage(post.error) || "Post not found."}
          onRetry={() => void post.refetch()}
        />
      </Screen>
    );
  }

  const data = post.data;
  const viewer = community.data?.viewer;
  const isActiveMember = viewer?.status === "ACTIVE";
  const isModerator =
    viewer?.role === "OWNER" ||
    viewer?.role === "ADMIN" ||
    viewer?.role === "MODERATOR";
  const commentError = errorMessage(
    createComment.error ?? updateComment.error ?? deleteComment.error,
  );
  const updatingId =
    updateComment.isPending && updateComment.variables
      ? updateComment.variables.commentId
      : null;
  const deletingId =
    deleteComment.isPending && deleteComment.variables
      ? deleteComment.variables.commentId
      : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.post}>
          <View style={styles.postHeader}>
            <View style={styles.postIdentity}>
              <CommunityAuthorAvatar
                name={data.author?.displayName || "Community member"}
                avatarUrl={data.author?.avatarUrl ?? null}
                size={44}
              />
              <Text style={styles.author} numberOfLines={1}>
                {data.author?.displayName || "Community member"}
              </Text>
            </View>
            <Text style={styles.postDate}>{formatDate(data.createdAt)}</Text>
          </View>

          {data.status !== "PUBLISHED" ? (
            <View style={styles.statusRow}>
              <Ionicons
                name={
                  data.status === "REJECTED"
                    ? "close-circle-outline"
                    : "time-outline"
                }
                size={16}
                color={
                  data.status === "REJECTED" ? colors.danger : colors.textMuted
                }
              />
              <Text
                style={[
                  styles.statusText,
                  data.status === "REJECTED" && styles.statusRejected,
                ]}
              >
                {STATUS_LABELS[data.status]}
                {isModerator ? " — visible to the author and moderators" : ""}
              </Text>
            </View>
          ) : null}

          {data.status === "REJECTED" && data.rejectionReason ? (
            <Text style={styles.rejectionReason}>
              Reason: {data.rejectionReason}
            </Text>
          ) : null}

          {data.title ? <Text style={styles.title}>{data.title}</Text> : null}
          <Text style={styles.postContent}>{data.content}</Text>

          <CommunityPostMedia
            imageUrl={data.imageUrl}
            sourceUrl={data.sourceUrl}
            imageHeight={180}
          />

          <View style={styles.voteRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Upvote this post"
              accessibilityState={{
                selected: data.viewer.vote === "UPVOTE",
                disabled: !isActiveMember || vote.isPending,
              }}
              disabled={!isActiveMember || vote.isPending}
              onPress={() => vote.mutate({ postId: data.id, vote: "UPVOTE" })}
              style={({ pressed }) => [
                styles.voteButton,
                data.viewer.vote === "UPVOTE" && styles.voteSelected,
                (!isActiveMember || vote.isPending) && styles.disabled,
                pressed && isActiveMember && styles.pressed,
              ]}
            >
              <Ionicons name="arrow-up" size={16} color={colors.primary} />
              <Text style={styles.voteCount}>{data.stats.upvotes}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Downvote this post"
              accessibilityState={{
                selected: data.viewer.vote === "DOWNVOTE",
                disabled: !isActiveMember || vote.isPending,
              }}
              disabled={!isActiveMember || vote.isPending}
              onPress={() => vote.mutate({ postId: data.id, vote: "DOWNVOTE" })}
              style={({ pressed }) => [
                styles.voteButton,
                data.viewer.vote === "DOWNVOTE" && styles.voteSelected,
                (!isActiveMember || vote.isPending) && styles.disabled,
                pressed && isActiveMember && styles.pressed,
              ]}
            >
              <Ionicons name="arrow-down" size={16} color={colors.danger} />
              <Text style={styles.voteCount}>{data.stats.downvotes}</Text>
            </Pressable>

            <View style={styles.commentCount}>
              <Ionicons
                name="chatbubble-outline"
                size={15}
                color={colors.textMuted}
              />
              <Text style={styles.commentCountText}>
                {data.stats.commentCount}
              </Text>
            </View>
          </View>

          {vote.isError ? (
            <Text style={styles.inlineError}>{errorMessage(vote.error)}</Text>
          ) : null}

          <View style={styles.reportRow}>
            <ReportAction
              busy={report.isPending}
              submitted={report.isSuccess}
              errorMessage={report.error ? errorMessage(report.error) : null}
              onSubmit={(reason, description) =>
                report.mutate({ reason, description })
              }
            />
          </View>
        </View>

        {data.status === "PUBLISHED" ? (
          <CommunityComments
            comments={comments.comments}
            total={comments.total}
            currentUserId={currentUser?.id ?? null}
            canComment={Boolean(isActiveMember)}
            isPending={comments.isPending}
            isFetchingNextPage={comments.isFetchingNextPage}
            isError={comments.isError}
            errorMessage={errorMessage(comments.error)}
            submitError={commentError}
            isSubmitting={createComment.isPending}
            updatingId={updatingId}
            deletingId={deletingId}
            hasNextPage={comments.hasNextPage}
            onRetry={() => void comments.refetch()}
            onLoadMore={() => void comments.fetchNextPage()}
            onSubmit={(content, parentCommentId) =>
              createComment
                .mutateAsync({ content, parentCommentId })
                .then(() => undefined)
            }
            onUpdate={(commentId, content) =>
              updateComment
                .mutateAsync({ commentId, content })
                .then(() => undefined)
            }
            onDelete={(commentId) => deleteComment.mutate({ commentId })}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    post: {
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    postHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    postIdentity: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    author: {
      flex: 1,
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    postDate: {
      fontSize: 12,
      color: colors.textMuted,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    statusText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
    },
    statusRejected: {
      color: colors.danger,
    },
    rejectionReason: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    title: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
    },
    postContent: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.text,
    },
    voteRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    voteButton: {
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    voteSelected: {
      borderColor: colors.secondary,
      backgroundColor: colors.accent,
    },
    voteCount: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    commentCount: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    commentCountText: {
      fontSize: 13,
      color: colors.textMuted,
    },
    inlineError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    reportRow: {
      marginTop: spacing.xs,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
