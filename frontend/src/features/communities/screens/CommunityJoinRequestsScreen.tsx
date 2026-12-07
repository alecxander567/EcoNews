import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import {
  useCommunityJoinRequests,
  useReviewCommunityJoinRequest,
} from "../hooks/useCommunities";
import type { CommunityMember } from "../types/communities";

function RequestRow({
  member,
  approved,
  busyAction,
  onApprove,
  onReject,
}: {
  member: CommunityMember;
  approved: boolean;
  busyAction: "approve" | "reject" | null;
  onApprove: () => void;
  onReject: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const name = member.displayName || member.username || "EcoNews member";

  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Text style={styles.avatarLetter}>
          {name.trim().charAt(0).toUpperCase() || "E"}
        </Text>
      </View>
      <View style={styles.rowInfo}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {member.username ? `@${member.username}` : "EcoNews member"}
        </Text>
      </View>

      {approved ? (
        <View style={styles.approved}>
          <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
          <Text style={styles.approvedLabel}>Approved</Text>
        </View>
      ) : (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Approve ${name}`}
            accessibilityState={{ busy: busyAction === "approve" }}
            disabled={busyAction !== null}
            onPress={onApprove}
            style={({ pressed }) => [
              styles.approve,
              busyAction !== null && styles.disabled,
              pressed && busyAction === null && styles.pressed,
            ]}
          >
            {busyAction === "approve" ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text style={styles.approveLabel}>Approve</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reject ${name}`}
            accessibilityState={{ busy: busyAction === "reject" }}
            disabled={busyAction !== null}
            onPress={onReject}
            style={({ pressed }) => [
              styles.reject,
              busyAction !== null && styles.disabled,
              pressed && busyAction === null && styles.pressed,
            ]}
          >
            {busyAction === "reject" ? (
              <ActivityIndicator size="small" color={colors.textMuted} />
            ) : (
              <Text style={styles.rejectLabel}>Reject</Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function CommunityJoinRequestsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");

  const requests = useCommunityJoinRequests(communityId);
  const review = useReviewCommunityJoinRequest(communityId);
  const items = requests.data?.items ?? [];

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Join requests</Text>
            <Text style={styles.subtitle}>
              People who are not friends with you wait here until you approve
              them. Approving makes them an active member.
            </Text>

            {requests.isPending || review.approve.isPending ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {requests.isError && !requests.data ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Try loading join requests again"
                onPress={() => void requests.refetch()}
                style={styles.retryButton}
              >
                <Text style={styles.retryLabel}>
                  Could not load join requests. Try again.
                </Text>
              </Pressable>
            ) : null}

            {review.approve.isError || review.reject.isError ? (
              <Text style={styles.error}>
                That request could not be updated. Try again.
              </Text>
            ) : null}

            {requests.data && items.length === 0 ? (
              <Text style={styles.empty}>
                No pending join requests. New requests from people who are not
                your friends appear here.
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const approved =
            review.approve.isSuccess &&
            review.approve.variables?.userId === item.userId;
          const busyAction =
            review.approve.isPending &&
            review.approve.variables?.userId === item.userId
              ? "approve"
              : review.reject.isPending &&
                  review.reject.variables?.userId === item.userId
                ? "reject"
                : null;

          return (
            <RequestRow
              member={item}
              approved={approved}
              busyAction={busyAction}
              onApprove={() => review.approve.mutate({ userId: item.userId })}
              onReject={() => review.reject.mutate({ userId: item.userId })}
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
    error: {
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
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarLetter: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.primary,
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
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    approve: {
      minHeight: 40,
      minWidth: 76,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    approveLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    reject: {
      minHeight: 40,
      paddingHorizontal: spacing.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    rejectLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textMuted,
    },
    approved: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    approvedLabel: {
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
