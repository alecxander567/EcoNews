import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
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
import { useFriends, useRemoveFriend } from "../hooks/useFriends";
import type { Friend } from "../types/friends";

function formatSince(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Friends on EcoNews";
  }

  return `Friends since ${date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  })}`;
}

function FriendRow({
  friend,
  onRemove,
}: {
  friend: Friend;
  onRemove: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const name = friend.displayName || "EcoNews member";
  const initial = name.trim().charAt(0).toUpperCase() || "E";

  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Text style={styles.avatarLetter}>{initial}</Text>
      </View>
      <View style={styles.rowInfo}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta} numberOfLines={2}>
          {friend.username ? `@${friend.username} · ` : ""}
          {formatSince(friend.since)}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${name} from your friends`}
        onPress={onRemove}
        style={({ pressed }) => [
          styles.removeButton,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name="person-remove-outline"
          size={18}
          color={colors.danger}
        />
      </Pressable>
    </View>
  );
}

export function FriendsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { data, isPending, isError, refetch } = useFriends({
    page: 1,
    limit: 50,
  });
  const removeFriend = useRemoveFriend();

  const friends = data?.items ?? [];

  const confirmRemove = (friend: Friend) => {
    const name = friend.displayName || friend.username || "this friend";

    Alert.alert("Remove friend", `Remove ${name} from your friends?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => removeFriend.mutate({ userId: friend.userId }),
      },
    ]);
  };

  if (isPending && !data) {
    return (
      <Screen>
        <View style={styles.state}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Loading your friends…</Text>
        </View>
      </Screen>
    );
  }

  if (isError && !data) {
    return (
      <Screen>
        <View style={styles.state}>
          <Ionicons
            name="cloud-offline-outline"
            size={36}
            color={colors.textMuted}
          />
          <Text style={styles.stateTitle}>Friends unavailable</Text>
          <Text style={styles.stateText}>
            We could not load your friends. Check your connection and try again.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try loading your friends again"
            onPress={() => void refetch()}
            style={styles.retryButton}
          >
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={friends}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Friends</Text>
            <Text style={styles.subtitle}>
              {data?.total ?? 0} {data?.total === 1 ? "friend" : "friends"}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Find people to add as friends"
              onPress={() => router.push("/find-friends")}
              style={({ pressed }) => [
                styles.requestsButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="search-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.requestsLabel}>Find people</Text>
              <Ionicons
                name="chevron-forward-outline"
                size={16}
                color={colors.textMuted}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open friend requests"
              onPress={() => router.push("/friend-requests")}
              style={({ pressed }) => [
                styles.requestsButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="mail-outline" size={18} color={colors.primary} />
              <Text style={styles.requestsLabel}>Friend requests</Text>
              <Ionicons
                name="chevron-forward-outline"
                size={16}
                color={colors.textMuted}
              />
            </Pressable>

            {removeFriend.isError ? (
              <Text style={styles.formError}>
                Could not remove that friend. Please try again.
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons
              name="people-outline"
              size={44}
              color={colors.textMuted}
            />
            <Text style={styles.emptyTitle}>No friends yet</Text>
            <Text style={styles.emptyText}>
              Find people to send a friend request, and accepted friends appear
              here.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <FriendRow friend={item} onRemove={() => confirmRemove(item)} />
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
      marginTop: spacing.sm,
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    retryLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primary,
    },
    headline: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 14,
      color: colors.textMuted,
    },
    requestsButton: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
    },
    requestsLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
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
      lineHeight: 18,
      color: colors.textMuted,
    },
    removeButton: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: {
      opacity: 0.7,
    },
    empty: {
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.xxl,
      paddingHorizontal: spacing.lg,
    },
    emptyTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
    },
    emptyText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: "center",
    },
  });
