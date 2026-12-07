import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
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
  useAcceptFriendRequest,
  useCancelFriendRequest,
  useDeclineFriendRequest,
  useReceivedFriendRequests,
  useSentFriendRequests,
} from "../hooks/useFriends";
import type { FriendSummary } from "../types/friends";

function summaryName(summary: FriendSummary): string {
  return summary.displayName || summary.username || "EcoNews member";
}

function summaryHandle(summary: FriendSummary): string {
  return summary.username ? `@${summary.username}` : "EcoNews member";
}

function SummaryAvatar({ summary }: { summary: FriendSummary }) {
  const styles = useThemedStyles(createStyles);
  const name = summaryName(summary);

  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarLetter}>
        {name.trim().charAt(0).toUpperCase() || "E"}
      </Text>
    </View>
  );
}

function SectionTitle({ label, total }: { label: string; total?: number }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{label}</Text>
      {typeof total === "number" ? (
        <Text style={styles.sectionCount}>{total}</Text>
      ) : null}
    </View>
  );
}

function InlineRetry({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.inlineState}>
      <Text style={styles.empty}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Try loading friend requests again"
        onPress={onRetry}
        style={styles.retryButton}
      >
        <Text style={styles.retryLabel}>Try again</Text>
      </Pressable>
    </View>
  );
}

export function FriendRequestsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const received = useReceivedFriendRequests({ page: 1, limit: 50 });
  const sent = useSentFriendRequests({ page: 1, limit: 50 });
  const acceptRequest = useAcceptFriendRequest();
  const declineRequest = useDeclineFriendRequest();
  const cancelRequest = useCancelFriendRequest();

  const receivedItems = received.data?.items ?? [];
  const sentItems = sent.data?.items ?? [];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headline}>Friend requests</Text>
        <Text style={styles.subtitle}>
          Accept people you know and track the requests you have sent.
        </Text>

        <SectionTitle label="Received" total={received.data?.total} />

        {acceptRequest.isError || declineRequest.isError ? (
          <Text style={styles.formError}>
            That request could not be updated. Please try again.
          </Text>
        ) : null}

        {received.isPending && !received.data ? (
          <ActivityIndicator color={colors.primary} />
        ) : received.isError && !received.data ? (
          <InlineRetry
            message="Could not load incoming requests."
            onRetry={() => void received.refetch()}
          />
        ) : receivedItems.length === 0 ? (
          <Text style={styles.empty}>No incoming requests right now.</Text>
        ) : (
          receivedItems.map((item) => {
            const name = summaryName(item.sender);
            const isAccepting =
              acceptRequest.isPending &&
              acceptRequest.variables?.requestId === item.id;
            const isDeclining =
              declineRequest.isPending &&
              declineRequest.variables?.requestId === item.id;

            return (
              <View key={item.id} style={styles.row}>
                <SummaryAvatar summary={item.sender} />
                <View style={styles.rowInfo}>
                  <Text style={styles.name} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {summaryHandle(item.sender)}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Accept friend request from ${name}`}
                    accessibilityState={{ busy: isAccepting }}
                    disabled={isAccepting || isDeclining}
                    onPress={() => acceptRequest.mutate({ requestId: item.id })}
                    style={({ pressed }) => [
                      styles.actionButton,
                      pressed && styles.pressed,
                      !isAccepting && !isDeclining ? null : styles.disabled,
                    ]}
                  >
                    {isAccepting ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Ionicons
                        name="checkmark-outline"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Decline friend request from ${name}`}
                    accessibilityState={{ busy: isDeclining }}
                    disabled={isAccepting || isDeclining}
                    onPress={() =>
                      declineRequest.mutate({ requestId: item.id })
                    }
                    style={({ pressed }) => [
                      styles.actionButton,
                      styles.declineButton,
                      pressed && styles.pressed,
                      !isAccepting && !isDeclining ? null : styles.disabled,
                    ]}
                  >
                    {isDeclining ? (
                      <ActivityIndicator size="small" color={colors.danger} />
                    ) : (
                      <Ionicons
                        name="close-outline"
                        size={20}
                        color={colors.danger}
                      />
                    )}
                  </Pressable>
                </View>
              </View>
            );
          })
        )}

        <SectionTitle label="Sent" total={sent.data?.total} />

        {cancelRequest.isError ? (
          <Text style={styles.formError}>
            That request could not be cancelled. Please try again.
          </Text>
        ) : null}

        {sent.isPending && !sent.data ? (
          <ActivityIndicator color={colors.primary} />
        ) : sent.isError && !sent.data ? (
          <InlineRetry
            message="Could not load sent requests."
            onRetry={() => void sent.refetch()}
          />
        ) : sentItems.length === 0 ? (
          <Text style={styles.empty}>You have no outgoing requests.</Text>
        ) : (
          sentItems.map((item) => {
            const name = summaryName(item.receiver);
            const isCancelling =
              cancelRequest.isPending &&
              cancelRequest.variables?.requestId === item.id;

            return (
              <View key={item.id} style={styles.row}>
                <SummaryAvatar summary={item.receiver} />
                <View style={styles.rowInfo}>
                  <Text style={styles.name} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    Waiting for {summaryHandle(item.receiver)}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Cancel friend request to ${name}`}
                    accessibilityState={{ busy: isCancelling }}
                    disabled={isCancelling}
                    onPress={() => cancelRequest.mutate({ requestId: item.id })}
                    style={({ pressed }) => [
                      styles.actionButton,
                      styles.cancelButton,
                      pressed && styles.pressed,
                      isCancelling ? styles.disabled : null,
                    ]}
                  >
                    {isCancelling ? (
                      <ActivityIndicator size="small" color={colors.danger} />
                    ) : (
                      <Ionicons
                        name="close-circle-outline"
                        size={20}
                        color={colors.danger}
                      />
                    )}
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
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
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.6,
      color: colors.textMuted,
    },
    sectionCount: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
    },
    row: {
      minHeight: 76,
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
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarLetter: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.primary,
    },
    rowInfo: {
      flex: 1,
      gap: spacing.xs,
    },
    name: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    meta: {
      fontSize: 13,
      color: colors.textMuted,
    },
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    actionButton: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    declineButton: {
      backgroundColor: colors.accent,
    },
    cancelButton: {
      backgroundColor: colors.surface,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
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
    inlineState: {
      gap: spacing.sm,
      alignItems: "flex-start",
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
  });
