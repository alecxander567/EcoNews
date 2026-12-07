import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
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
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import {
  useCancelCommunityInvitation,
  useCommunity,
  useCommunityInvitations,
} from "../hooks/useCommunities";
import type { CommunityInvitation } from "../types/communities";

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

function InvitationRow({
  invitation,
  canCancel,
  isCanceling,
  onCancel,
}: {
  invitation: CommunityInvitation;
  canCancel: boolean;
  isCanceling: boolean;
  onCancel: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const invitee = invitation.invitee;
  const name = invitee.displayName || invitee.username || "EcoNews member";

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
          {invitee.username ? `@${invitee.username}` : "EcoNews member"} ·
          invited {formatDate(invitation.createdAt)}
        </Text>
      </View>

      {canCancel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Cancel the invitation for ${name}`}
          accessibilityState={{ busy: isCanceling, disabled: isCanceling }}
          disabled={isCanceling}
          onPress={onCancel}
          style={({ pressed }) => [
            styles.cancelButton,
            isCanceling && styles.disabled,
            pressed && !isCanceling && styles.pressed,
          ]}
        >
          {isCanceling ? (
            <ActivityIndicator size="small" color={colors.danger} />
          ) : (
            <Text style={styles.cancelLabel}>Cancel</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export function CommunityInvitationsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");

  const community = useCommunity(communityId);
  const invitations = useCommunityInvitations(communityId);
  const cancel = useCancelCommunityInvitation(communityId);
  const { data: currentUser } = useCurrentUser();

  const confirmCancel = (invitation: CommunityInvitation) => {
    const name =
      invitation.invitee.displayName ||
      invitation.invitee.username ||
      "this member";

    Alert.alert(
      "Cancel invitation?",
      `${name} will no longer see this community invitation.`,
      [
        { text: "Keep invitation", style: "cancel" },
        {
          text: "Cancel invitation",
          style: "destructive",
          onPress: () => cancel.mutate({ invitationId: invitation.id }),
        },
      ],
    );
  };

  const cancelingId =
    cancel.isPending && cancel.variables ? cancel.variables.invitationId : null;

  return (
    <Screen>
      <FlatList
        data={invitations.data?.items ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Pending invitations</Text>
            <Text style={styles.subtitle}>
              {community.data
                ? `Invitations sent for ${community.data.name} that have not been answered yet.`
                : "Invitations that have not been answered yet."}
            </Text>

            {invitations.isPending && !invitations.data ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {invitations.isError && !invitations.data ? (
              <View style={styles.inlineState}>
                <Text style={styles.empty}>
                  Could not load invitations. Check your connection and try
                  again.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try loading invitations again"
                  onPress={() => void invitations.refetch()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryLabel}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            {cancel.isError ? (
              <Text style={styles.error}>
                That invitation could not be canceled. Please try again.
              </Text>
            ) : null}

            {invitations.data && invitations.data.items.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons
                  name="mail-open-outline"
                  size={40}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyTitle}>No pending invitations</Text>
                <Text style={styles.empty}>
                  Invite one of your friends from the invite screen. They appear
                  here until they accept or decline.
                </Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <InvitationRow
            invitation={item}
            canCancel={item.inviter.userId === currentUser?.id}
            isCanceling={cancelingId === item.id}
            onCancel={() => confirmCancel(item)}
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
    cancelButton: {
      minHeight: 40,
      minWidth: 72,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.danger,
      alignItems: "center",
      justifyContent: "center",
    },
    cancelLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.danger,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
