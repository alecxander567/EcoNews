import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { colors, radius, spacing } from "../../../theme";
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
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.author} numberOfLines={1}>
          {post.author?.displayName || "Community member"}
        </Text>
        <Text style={styles.date}>{formatDate(post.createdAt)}</Text>
      </View>

      {post.title ? <Text style={styles.title}>{post.title}</Text> : null}
      <Text style={styles.postContent}>{post.content}</Text>

      {post.sourceUrl ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open the source link: ${post.sourceUrl}`}
          onPress={() => void Linking.openURL(post.sourceUrl!)}
          style={({ pressed }) => [styles.sourceRow, pressed && styles.pressed]}
        >
          <Ionicons name="link-outline" size={16} color={colors.primary} />
          <Text style={styles.sourceText} numberOfLines={1}>
            {post.sourceUrl}
          </Text>
        </Pressable>
      ) : null}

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
            <ActivityIndicator size="small" color={colors.surface} />
          ) : (
            <>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={colors.surface}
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
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");

  const pending = useCommunityPendingPosts(communityId, true);
  const approve = useApproveCommunityPost(communityId);
  const reject = useRejectCommunityPost(communityId);

  const posts = pending.data?.items ?? [];
  const isBusy = approve.isPending || reject.isPending;

  const confirmReject = (post: CommunityPost) => {
    Alert.alert(
      "Reject post",
      "The author will see that this post was rejected.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reject",
          style: "destructive",
          onPress: () => reject.mutate({ postId: post.id }),
        },
      ],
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
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try loading pending posts again"
                  onPress={() => void pending.refetch()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryLabel}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            {approve.isError || reject.isError ? (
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
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  sourceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
  sourceText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.primary,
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
    color: colors.surface,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.7,
  },
});
