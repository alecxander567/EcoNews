import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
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
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { useOpenCommunityConversation } from "../../messaging/hooks/useMessaging";
import { CommunityPostMedia } from "../components/CommunityPostMedia";
import { useCommunityCoverPicker } from "../hooks/useCommunityCoverPicker";
import {
  useCommunity,
  useCommunityPosts,
  useDeleteCommunityPost,
  useJoinCommunity,
  useVoteCommunityPost,
} from "../hooks/useCommunities";
import type { CommunityPost } from "../types/communities";

const ROLE_LABELS = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MODERATOR: "Moderator",
  MEMBER: "Member",
} as const;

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

function PostRow({
  post,
  canVote,
  viewerId,
  canModerate,
}: {
  post: CommunityPost;
  canVote: boolean;
  viewerId: string;
  canModerate: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const vote = useVoteCommunityPost(post.communityId);
  const remove = useDeleteCommunityPost(post.communityId);
  const isBusy = vote.isPending || remove.isPending;
  const canDelete = post.author?.userId === viewerId || canModerate;

  const handleVote = (next: "UPVOTE" | "DOWNVOTE") => {
    vote.mutate({ postId: post.id, vote: next });
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete this post?",
      "The post and its comments disappear for every member.",
      [
        { text: "Keep post", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            remove.mutate(
              { postId: post.id },
              {
                onError: () =>
                  Alert.alert(
                    "Post not deleted",
                    "Try again while you are online.",
                  ),
              },
            ),
        },
      ],
    );
  };

  const authorName = post.author?.displayName || "Community member";

  return (
    <View style={styles.post}>
      <View style={styles.postHeader}>
        <View style={styles.postIdentity}>
          <UserAvatar
            name={authorName}
            avatarUrl={post.author?.avatarUrl ?? null}
          />
          <Text style={styles.author} numberOfLines={1}>
            {authorName}
          </Text>
        </View>
        <Text style={styles.postDate}>{formatDate(post.createdAt)}</Text>
      </View>

      {post.title ? <Text style={styles.postTitle}>{post.title}</Text> : null}
      <Text style={styles.postContent}>{post.content}</Text>

      <CommunityPostMedia imageUrl={post.imageUrl} sourceUrl={post.sourceUrl} />

      <View style={styles.voteRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upvote this post"
          accessibilityState={{
            selected: post.viewer.vote === "UPVOTE",
            disabled: !canVote || isBusy,
          }}
          disabled={!canVote || isBusy}
          onPress={() => handleVote("UPVOTE")}
          style={({ pressed }) => [
            styles.voteButton,
            post.viewer.vote === "UPVOTE" && styles.voteSelected,
            (!canVote || isBusy) && styles.disabled,
            pressed && canVote && styles.pressed,
          ]}
        >
          <Ionicons name="arrow-up" size={16} color={colors.primary} />
          <Text style={styles.voteCount}>{post.stats.upvotes}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Downvote this post"
          accessibilityState={{
            selected: post.viewer.vote === "DOWNVOTE",
            disabled: !canVote || isBusy,
          }}
          disabled={!canVote || isBusy}
          onPress={() => handleVote("DOWNVOTE")}
          style={({ pressed }) => [
            styles.voteButton,
            post.viewer.vote === "DOWNVOTE" && styles.voteSelected,
            (!canVote || isBusy) && styles.disabled,
            pressed && canVote && styles.pressed,
          ]}
        >
          <Ionicons name="arrow-down" size={16} color={colors.danger} />
          <Text style={styles.voteCount}>{post.stats.downvotes}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open the discussion, ${post.stats.commentCount} comments`}
          onPress={() =>
            router.push({
              pathname: "/communities/[communityId]/posts/[postId]",
              params: { communityId: post.communityId, postId: post.id },
            })
          }
          style={({ pressed }) => [
            styles.commentCount,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name="chatbubble-outline"
            size={15}
            color={colors.primary}
          />
          <Text style={styles.commentCountText}>{post.stats.commentCount}</Text>
          <Text style={styles.commentCountLabel}>Comments</Text>
        </Pressable>

        {canDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete this post"
            accessibilityState={{ busy: remove.isPending, disabled: isBusy }}
            disabled={isBusy}
            onPress={handleDelete}
            style={({ pressed }) => [
              styles.deleteButton,
              isBusy && styles.disabled,
              pressed && !isBusy && styles.pressed,
            ]}
          >
            {remove.isPending ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function CommunityDetailScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");

  const community = useCommunity(communityId);
  const posts = useCommunityPosts(communityId);
  const join = useJoinCommunity(communityId);
  const openChat = useOpenCommunityConversation();
  const cover = useCommunityCoverPicker(communityId);
  const { data: user } = useCurrentUser();

  if (community.isPending && !community.data) {
    return (
      <Screen>
        <View style={styles.state}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Loading community…</Text>
        </View>
      </Screen>
    );
  }

  if (community.isError || !community.data) {
    return (
      <Screen>
        <View style={styles.state}>
          <Ionicons
            name="cloud-offline-outline"
            size={36}
            color={colors.textMuted}
          />
          <Text style={styles.stateTitle}>Community unavailable</Text>
          <Text style={styles.stateText}>
            We could not load this community. Check your connection and try
            again.
          </Text>
          <RetryButton
            accessibilityLabel="Try loading the community again"
            onPress={() => void community.refetch()}
          />
        </View>
      </Screen>
    );
  }

  const data = community.data;
  const role = data.viewer.role;
  const isMember = role !== null && data.viewer.status === "ACTIVE";
  const isPending = data.viewer.status === "PENDING";
  const isBanned = data.viewer.status === "BANNED";
  const canModerate =
    role === "OWNER" || role === "ADMIN" || role === "MODERATOR";
  const canManage = role === "OWNER" || role === "ADMIN";
  const canReview = canModerate && data.requiresPostApproval;

  return (
    <Screen>
      <FlatList
        data={posts.data?.items ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.cover}>
              {data.coverUrl ? (
                <Image
                  source={{ uri: data.coverUrl }}
                  style={styles.coverImage}
                  accessibilityLabel={`${data.name} cover photo`}
                />
              ) : (
                <View style={[styles.coverImage, styles.coverPlaceholder]}>
                  <Ionicons
                    name="image-outline"
                    size={30}
                    color={colors.textMuted}
                  />
                  <Text style={styles.coverPlaceholderText}>
                    No cover photo yet
                  </Text>
                </View>
              )}

              {canManage ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    data.coverUrl
                      ? "Change the community cover photo"
                      : "Add a community cover photo"
                  }
                  accessibilityState={{
                    busy: cover.isBusy,
                    disabled: cover.isBusy,
                  }}
                  disabled={cover.isBusy}
                  onPress={() => void cover.chooseCover()}
                  style={({ pressed }) => [
                    styles.coverButton,
                    cover.isBusy && styles.disabled,
                    pressed && !cover.isBusy && styles.pressed,
                  ]}
                >
                  {cover.isBusy ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <>
                      <Ionicons
                        name="camera-outline"
                        size={16}
                        color={colors.onPrimary}
                      />
                      <Text style={styles.coverButtonLabel}>
                        {data.coverUrl ? "Change cover" : "Add cover"}
                      </Text>
                    </>
                  )}
                </Pressable>
              ) : null}
            </View>

            {cover.errorMessage ? (
              <Text style={styles.formError}>{cover.errorMessage}</Text>
            ) : null}

            <Text style={styles.headline}>{data.name}</Text>
            <Text style={styles.subtitle}>
              {data.description ?? "A public EcoNews community."}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Text style={styles.metaValue}>{data.memberCount}</Text>
                <Text style={styles.metaLabel}>Members</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaValue}>
                  {data.requiresPostApproval ? "Reviewed" : "Open"}
                </Text>
                <Text style={styles.metaLabel}>Posting</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaValue}>
                  {role ? ROLE_LABELS[role] : "—"}
                </Text>
                <Text style={styles.metaLabel}>Your role</Text>
              </View>
            </View>

            {isBanned ? (
              <View style={styles.banner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={colors.danger}
                />
                <Text style={styles.bannerText}>
                  You are banned from this community. You can read posts but not
                  write.
                </Text>
              </View>
            ) : null}

            {isPending ? (
              <View style={styles.pendingBanner}>
                <Ionicons
                  name="time-outline"
                  size={18}
                  color={colors.secondary}
                />
                <Text style={styles.pendingText}>
                  Your join request is waiting for the owner to approve it.
                </Text>
              </View>
            ) : null}

            {!isMember && !isBanned && !isPending ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Join ${data.name}`}
                accessibilityState={{
                  busy: join.isPending,
                  disabled: join.isPending,
                }}
                disabled={join.isPending}
                onPress={() => join.mutate()}
                style={({ pressed }) => [
                  styles.joinButton,
                  join.isPending && styles.disabled,
                  pressed && !join.isPending && styles.pressed,
                ]}
              >
                {join.isPending ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <>
                    <Ionicons
                      name="add-circle-outline"
                      size={20}
                      color={colors.onPrimary}
                    />
                    <Text style={styles.joinLabel}>Join community</Text>
                  </>
                )}
              </Pressable>
            ) : null}

            <View style={styles.navRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open the member list"
                onPress={() =>
                  router.push({
                    pathname: "/communities/[communityId]/members",
                    params: { communityId: data.id },
                  })
                }
                style={({ pressed }) => [
                  styles.navButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="people-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text style={styles.navLabel}>Members</Text>
              </Pressable>

              {isMember ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open the community chat"
                  accessibilityState={{
                    busy: openChat.isPending,
                    disabled: openChat.isPending,
                  }}
                  disabled={openChat.isPending}
                  onPress={() =>
                    openChat.mutate(
                      { communityId: data.id },
                      {
                        onSuccess: (conversation) =>
                          router.push({
                            pathname: "/messages/[conversationId]",
                            params: { conversationId: conversation.id },
                          }),
                      },
                    )
                  }
                  style={({ pressed }) => [
                    styles.navButton,
                    openChat.isPending && styles.disabled,
                    pressed && !openChat.isPending && styles.pressed,
                  ]}
                >
                  {openChat.isPending ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Ionicons
                      name="chatbubbles-outline"
                      size={18}
                      color={colors.primary}
                    />
                  )}
                  <Text style={styles.navLabel}>Community chat</Text>
                </Pressable>
              ) : null}

              {isMember ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Write a community post"
                  onPress={() =>
                    router.push({
                      pathname: "/communities/[communityId]/new-post",
                      params: { communityId: data.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.navButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="create-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={styles.navLabel}>New post</Text>
                </Pressable>
              ) : null}

              {canManage ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Invite your friends to this community"
                  onPress={() =>
                    router.push({
                      pathname: "/communities/[communityId]/invite",
                      params: { communityId: data.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.navButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={styles.navLabel}>Invite</Text>
                </Pressable>
              ) : null}

              {canManage ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Manage pending community invitations"
                  onPress={() =>
                    router.push({
                      pathname: "/communities/[communityId]/invitations",
                      params: { communityId: data.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.navButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={styles.navLabel}>Invitations</Text>
                </Pressable>
              ) : null}
            </View>

            {role === "OWNER" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Review join requests"
                onPress={() =>
                  router.push({
                    pathname: "/communities/[communityId]/join-requests",
                    params: { communityId: data.id },
                  })
                }
                style={({ pressed }) => [
                  styles.requestsButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="person-add-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text style={styles.requestsLabel}>Review join requests</Text>
              </Pressable>
            ) : null}

            {canReview ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Review pending posts"
                onPress={() =>
                  router.push({
                    pathname: "/communities/[communityId]/pending",
                    params: { communityId: data.id },
                  })
                }
                style={({ pressed }) => [
                  styles.reviewButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={18}
                  color={colors.onPrimary}
                />
                <Text style={styles.reviewLabel}>Review pending posts</Text>
              </Pressable>
            ) : null}

            <Text style={styles.sectionTitle}>Latest posts</Text>

            {posts.isError && !posts.data ? (
              <View style={styles.inlineState}>
                <Text style={styles.stateText}>
                  Could not load posts. Check your connection and try again.
                </Text>
                <RetryButton
                  accessibilityLabel="Try loading posts again"
                  onPress={() => void posts.refetch()}
                />
              </View>
            ) : null}

            {posts.isPending && !posts.data ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {posts.data && (posts.data.items.length ?? 0) === 0 ? (
              <Text style={styles.empty}>
                No posts yet. Community members can start the conversation.
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <PostRow
            post={item}
            canVote={isMember}
            viewerId={user?.id ?? ""}
            canModerate={canModerate}
          />
        )}
      />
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
    state: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      padding: spacing.xl,
    },
    stateTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
    },
    stateText: {
      fontSize: 14,
      lineHeight: 21,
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
    header: {
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    cover: {
      position: "relative",
      borderRadius: radius.md,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    coverImage: {
      width: "100%",
      height: 140,
    },
    coverPlaceholder: {
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      backgroundColor: colors.surfaceMuted,
    },
    coverPlaceholderText: {
      fontSize: 12,
      color: colors.textMuted,
    },
    coverButton: {
      position: "absolute",
      right: spacing.sm,
      bottom: spacing.sm,
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
      backgroundColor: colors.primary,
    },
    coverButtonLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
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
    metaRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    metaItem: {
      flex: 1,
      gap: spacing.xs,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
      alignItems: "center",
    },
    metaValue: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.primary,
    },
    metaLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
    banner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    bannerText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    pendingBanner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.secondary,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    pendingText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 19,
      color: colors.secondary,
    },
    requestsButton: {
      minHeight: 46,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    requestsLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primary,
    },
    joinButton: {
      minHeight: 50,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    joinLabel: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    navRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    navButton: {
      flexGrow: 1,
      flexBasis: "47%",
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    navLabel: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },
    reviewButton: {
      minHeight: 46,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.secondary,
    },
    reviewLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onSecondary,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.6,
      color: colors.textMuted,
      marginTop: spacing.sm,
    },
    inlineState: {
      gap: spacing.sm,
      alignItems: "center",
    },
    empty: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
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
    postTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    postContent: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.text,
    },
    voteRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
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
      minHeight: 36,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    commentCountText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    commentCountLabel: {
      fontSize: 12,
      color: colors.textMuted,
    },
    deleteButton: {
      minHeight: 36,
      minWidth: 36,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
