import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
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
import { useFriends } from "../../friends/hooks/useFriends";
import type { Friend } from "../../friends/types/friends";
import {
  useCommunityInvitations,
  useCommunityMembers,
  useInviteToCommunity,
} from "../hooks/useCommunities";

function FriendRow({
  friend,
  invited,
  isInviting,
  onInvite,
}: {
  friend: Friend;
  invited: boolean;
  isInviting: boolean;
  onInvite: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const name = friend.displayName || friend.username || "EcoNews member";

  return (
    <View style={styles.row}>
      <UserAvatar name={name} avatarUrl={friend.avatarUrl} size={44} />
      <View style={styles.rowInfo}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {friend.username ? `@${friend.username}` : "EcoNews member"}
        </Text>
      </View>

      {invited ? (
        <View
          accessible
          accessibilityLabel={`${name} has already been invited`}
          style={styles.invited}
        >
          <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
          <Text style={styles.invitedLabel}>Invited</Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Invite ${name} to this community`}
          accessibilityState={{ busy: isInviting, disabled: isInviting }}
          disabled={isInviting}
          onPress={onInvite}
          style={({ pressed }) => [
            styles.action,
            isInviting && styles.disabled,
            pressed && !isInviting && styles.pressed,
          ]}
        >
          {isInviting ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={styles.actionLabel}>Invite</Text>
          )}
        </Pressable>
      )}
    </View>
  );
}

export function CommunityInviteFriendsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");

  const friends = useFriends({ page: 1, limit: 50 });
  const members = useCommunityMembers(communityId);
  const invitations = useCommunityInvitations(communityId);
  const invite = useInviteToCommunity(communityId);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());

  const memberIds = new Set(
    (members.data?.items ?? []).map((item) => item.userId),
  );
  const pendingInviteeIds = new Set(
    (invitations.data?.items ?? [])
      .filter((invitation) => invitation.status === "PENDING")
      .map((invitation) => invitation.invitee.userId),
  );
  const candidates = (friends.data?.items ?? []).filter(
    (friend) => !memberIds.has(friend.userId),
  );

  return (
    <Screen>
      <FlatList
        data={candidates}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Invite friends</Text>
            <Text style={styles.subtitle}>
              Invite one of your friends to join this community. They become a
              member only after they accept.
            </Text>

            {friends.isPending || members.isPending || invitations.isPending ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {friends.isError && !friends.data ? (
              <>
                <Text style={styles.empty}>Could not load your friends.</Text>
                <RetryButton
                  accessibilityLabel="Try loading your friends again"
                  onPress={() => void friends.refetch()}
                />
              </>
            ) : null}

            {invite.isError ? (
              <Text style={styles.formError}>
                That invitation could not be sent. Only your friends who are not
                already members can be invited.
              </Text>
            ) : null}

            {friends.data && candidates.length === 0 ? (
              <Text style={styles.empty}>
                Every one of your friends is already a member, or you have not
                added friends yet.
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const invited =
            invitedIds.has(item.userId) || pendingInviteeIds.has(item.userId);
          const isInviting =
            invite.isPending && invite.variables?.inviteeId === item.userId;

          return (
            <FriendRow
              friend={item}
              invited={invited}
              isInviting={isInviting}
              onInvite={() =>
                invite.mutate(
                  { inviteeId: item.userId },
                  {
                    onSuccess: () => {
                      setInvitedIds((current) => {
                        const next = new Set(current);
                        next.add(item.userId);
                        return next;
                      });
                    },
                  },
                )
              }
            />
          );
        }}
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
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    empty: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    retryButton: {
      alignSelf: "center",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    retryLabel: {
      fontSize: 13,
      color: colors.primary,
    },
    row: {
      minHeight: 68,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    rowInfo: {
      flex: 1,
      gap: spacing.xs,
    },
    name: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    meta: {
      fontSize: 12,
      color: colors.textMuted,
    },
    action: {
      minHeight: 40,
      minWidth: 68,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    actionLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    invited: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    invitedLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
