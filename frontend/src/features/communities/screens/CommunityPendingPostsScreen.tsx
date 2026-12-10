import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { RetryButton } from "../../../components/ui/RetryButton";
import { UserAvatar } from "../../../components/ui/UserAvatar";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { CommunityPostMedia } from "../components/CommunityPostMedia";
import {
  useApproveCommunityPost,
  useCommunityPendingPosts,
  useRejectCommunityPost,
} from "../hooks/useCommunities";
import type { CommunityPost } from "../types/communities";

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

function PendingPostRow({
  post,
  onApprove,
  onReject,
  isBusy,
}: {
  post: CommunityPost;
  onApprove: () => void;
  onReject: () => void;
  isBusy: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <UserAvatar
          name={post.author?.displayName || "Community member"}
          avatarUrl={post.author?.avatarUrl}
          size={28}
        />
        <Text style={styles.author} numberOfLines={1}>
          {post.author?.displayName || "Community member"}
        </Text>
        <Text style={styles.date}>{formatDate(post.createdAt)}</Text>
      </View>

      {post.title ? <Text style={styles.title}>{post.title}</Text> : null}
      <Text style={styles.postContent}>{post.content}</Text>

      <CommunityPostMedia imageUrl={post.imageUrl} sourceUrl={post.sourceUrl} />

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reject this post"
          accessibilityState={{ disabled: isBusy }}
          disabled={isBusy}
          onPress={onReject}
          style={({ pressed }) => [
            styles.rejectButton,
            isBusy && styles.disabled,
            pressed && !isBusy && styles.pressed,
          ]}
        >
          <Ionicons
            name="close-circle-outline"
            size={18}
            color={colors.danger}
          />
          <Text style={styles.rejectLabel}>Reject</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Approve and publish this post"
          accessibilityState={{ busy: isBusy, disabled: isBusy }}
          disabled={isBusy}
          onPress={onApprove}
          style={({ pressed }) => [
            styles.approveButton,
            isBusy && styles.disabled,
            pressed && !isBusy && styles.pressed,
          ]}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={colors.onPrimary}
              />
              <Text style={styles.approveLabel}>Approve</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

export function CommunityPendingPostsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");

  const pending = useCommunityPendingPosts(communityId, true);
  const approve = useApproveCommunityPost(communityId);
  const reject = useRejectCommunityPost(communityId);
  const [rejecting, setRejecting] = useState<CommunityPost | null>(null);
  const [reason, setReason] = useState("");

  const posts = pending.data?.items ?? [];
  const isBusy = approve.isPending || reject.isPending;

  const closeReject = () => {
    setRejecting(null);
    setReason("");
  };

  const confirmReject = (post: CommunityPost) => {
    reject.reset();
    setRejecting(post);
    setReason("");
  };

  const submitReject = () => {
    if (!rejecting) {
      return;
    }

    const trimmed = reason.trim();

    reject.mutate(
      { postId: rejecting.id, ...(trimmed ? { reason: trimmed } : {}) },
      { onSuccess: closeReject },
    );
  };

  return (
    <Screen>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Pending review</Text>
            <Text style={styles.subtitle}>
              Approve posts to publish them, or reject them with the author
              keeping the rejected state.
            </Text>

            {pending.isPending && !pending.data ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {pending.isError && !pending.data ? (
              <View style={styles.inlineState}>
                <Text style={styles.empty}>
                  Could not load pending posts. Check your connection and try
                  again.
                </Text>
                <RetryButton
                  accessibilityLabel="Try loading pending posts again"
                  onPress={() => void pending.refetch()}
                />
              </View>
            ) : null}

            {approve.isError || (reject.isError && rejecting === null) ? (
              <Text style={styles.error}>
                That moderation action failed. Please try again.
              </Text>
            ) : null}

            {pending.data && posts.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons
                  name="checkmark-done-outline"
                  size={40}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyTitle}>Nothing to review</Text>
                <Text style={styles.empty}>
                  New pending posts appear here as members submit them.
                </Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <PendingPostRow
            post={item}
            isBusy={isBusy}
            onApprove={() => approve.mutate({ postId: item.id })}
            onReject={() => confirmReject(item)}
          />
        )}
      />

      <Modal
        visible={rejecting !== null}
        transparent
        animationType="fade"
        onRequestClose={closeReject}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reject post</Text>
            <Text style={styles.modalSubtitle}>
              The author will see the post was rejected. You can include an
              optional reason.
            </Text>

            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Reason (optional)"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Rejection reason"
              multiline
              maxLength={500}
              style={styles.reasonInput}
            />

            {reject.isError ? (
              <Text style={styles.error}>
                That post could not be rejected. Please try again.
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel rejection"
                onPress={closeReject}
                style={({ pressed }) => [
                  styles.modalCancel,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.modalCancelLabel}>Cancel</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Confirm rejection"
                accessibilityState={{
                  busy: reject.isPending,
                  disabled: reject.isPending,
                }}
                disabled={reject.isPending}
                onPress={submitReject}
                style={({ pressed }) => [
                  styles.modalReject,
                  reject.isPending && styles.disabled,
                  pressed && !reject.isPending && styles.pressed,
                ]}
              >
                {reject.isPending ? (
                  <ActivityIndicator size="small" color={colors.onDanger} />
                ) : (
                  <Text style={styles.modalRejectLabel}>Reject post</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
      gap: spacing.sm,
    },
    header: {
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    headline: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
    },
    inlineState: {
      gap: spacing.sm,
      alignItems: "flex-start",
    },
    emptyState: {
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
    },
    empty: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
      textAlign: "center",
    },
    retryButton: {
      alignSelf: "center",
      minHeight: 44,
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
    error: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    card: {
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    author: {
      flex: 1,
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    date: {
      fontSize: 12,
      color: colors.textMuted,
    },
    title: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    postContent: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.text,
    },
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    rejectButton: {
      flex: 1,
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.danger,
    },
    rejectLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.danger,
    },
    approveButton: {
      flex: 1,
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    approveLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: "center",
      justifyContent: "center",
      padding: spacing.lg,
    },
    modalCard: {
      width: "100%",
      maxWidth: 420,
      gap: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      padding: spacing.lg,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    modalSubtitle: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    reasonInput: {
      minHeight: 88,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      fontSize: 14,
      lineHeight: 20,
      color: colors.text,
      textAlignVertical: "top",
    },
    modalActions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    modalCancel: {
      flex: 1,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalCancelLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    modalReject: {
      flex: 1,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      backgroundColor: colors.danger,
    },
    modalRejectLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onDanger,
    },
  });
