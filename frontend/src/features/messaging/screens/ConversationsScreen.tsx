import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import { Screen } from "../../../components/ui/Screen";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { useFriends } from "../../friends/hooks/useFriends";
import { ConversationRow } from "../components/ConversationRow";
import {
  useConversations,
  useStartDirectConversation,
} from "../hooks/useMessaging";

export function ConversationsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { data: user } = useCurrentUser();
  const conversations = useConversations();
  const friends = useFriends({ page: 1, limit: 25 });
  const startConversation = useStartDirectConversation();
  const [showFriends, setShowFriends] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);

  const viewerId = user?.id ?? "";

  const openConversation = (conversationId: string) => {
    router.push({
      pathname: "/messages/[conversationId]",
      params: { conversationId },
    });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([conversations.refetch(), friends.refetch()]);
    setRefreshing(false);
  };

  const startChat = (participantId: string) => {
    setStartingId(participantId);
    startConversation.mutate(
      { participantId },
      {
        onSuccess: (conversation) => {
          setStartingId(null);
          openConversation(conversation.id);
        },
        onError: () => setStartingId(null),
      },
    );
  };

  if (conversations.isPending && !conversations.data) {
    return (
      <Screen>
        <LoadingState label="Loading your conversations…" />
      </Screen>
    );
  }

  if (conversations.isError && !conversations.data) {
    return (
      <Screen>
        <ErrorState
          message="We could not load your conversations. Check your connection and try again."
          onRetry={() => void conversations.refetch()}
        />
      </Screen>
    );
  }

  const items = conversations.data?.items ?? [];

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Messages</Text>
            <Text style={styles.subtitle}>
              Direct conversations with friends and shared community chats.
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Start a new direct chat"
              onPress={() => setShowFriends((current) => !current)}
              style={({ pressed }) => [
                styles.newChatButton,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.newChatLabelGroup}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={18}
                  color={colors.onPrimary}
                />
                <Text style={styles.newChatLabel}>New chat</Text>
              </View>
              <Ionicons
                name={showFriends ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.onPrimary}
              />
            </Pressable>

            {showFriends ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Message a friend</Text>

                {friends.isPending && !friends.data ? (
                  <ActivityIndicator color={colors.primary} />
                ) : null}

                {friends.isError && !friends.data ? (
                  <View style={styles.inlineState}>
                    <Text style={styles.inlineText}>
                      Could not load your friends.
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Try loading your friends again"
                      onPress={() => void friends.refetch()}
                      style={({ pressed }) => [
                        styles.inlineRetry,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.inlineRetryLabel}>Try again</Text>
                    </Pressable>
                  </View>
                ) : null}

                {friends.data?.items.length === 0 ? (
                  <Text style={styles.inlineText}>
                    Add a friend first, then you can start a direct chat.
                  </Text>
                ) : null}

                {friends.data?.items.map((friend) => {
                  const name = friend.displayName || friend.username;
                  const isStarting = startingId === friend.userId;

                  return (
                    <View key={friend.userId} style={styles.friendRow}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarLetter}>
                          {name.trim().charAt(0).toUpperCase() || "E"}
                        </Text>
                      </View>
                      <View style={styles.friendBody}>
                        <Text style={styles.friendName} numberOfLines={1}>
                          {name}
                        </Text>
                        {friend.username ? (
                          <Text style={styles.friendHandle} numberOfLines={1}>
                            @{friend.username}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Message ${name}`}
                        accessibilityState={{
                          busy: isStarting,
                          disabled: startConversation.isPending,
                        }}
                        disabled={startConversation.isPending}
                        onPress={() => startChat(friend.userId)}
                        style={({ pressed }) => [
                          styles.chatButton,
                          startConversation.isPending && styles.disabled,
                          pressed &&
                            !startConversation.isPending &&
                            styles.pressed,
                        ]}
                      >
                        {isStarting ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.primary}
                          />
                        ) : (
                          <>
                            <Ionicons
                              name="chatbubble-outline"
                              size={16}
                              color={colors.primary}
                            />
                            <Text style={styles.chatButtonLabel}>Chat</Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Your conversations</Text>

            {startConversation.isError ? (
              <Text style={styles.errorText}>
                That chat could not be opened. You can only message friends.
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <ConversationRow
            conversation={item}
            viewerId={viewerId}
            onPress={() => openConversation(item.id)}
          />
        )}
        ListEmptyComponent={
          conversations.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <EmptyState
              title="No conversations yet"
              message="Start a direct chat with a friend, or open the chat inside a community you have joined."
            />
          )
        }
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
    newChatButton: {
      minHeight: 46,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    newChatLabelGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    newChatLabel: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.sm,
    },
    cardTitle: {
      fontSize: 13,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.6,
      color: colors.textMuted,
    },
    friendRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 48,
    },
    avatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarLetter: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.primary,
    },
    friendBody: {
      flex: 1,
      gap: 1,
    },
    friendName: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    friendHandle: {
      fontSize: 11,
      color: colors.textMuted,
    },
    chatButton: {
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    chatButtonLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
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
      alignItems: "flex-start",
      gap: spacing.xs,
    },
    inlineText: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
    },
    inlineRetry: {
      minHeight: 32,
      justifyContent: "center",
    },
    inlineRetryLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    errorText: {
      fontSize: 12,
      color: colors.danger,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
