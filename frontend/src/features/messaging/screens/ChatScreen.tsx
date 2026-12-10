import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ErrorState, LoadingState } from "../../../components/ui/StateViews";
import { Screen } from "../../../components/ui/Screen";
import { UserAvatar } from "../../../components/ui/UserAvatar";
import {
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { ChatComposer } from "../components/ChatComposer";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { MessageBubble } from "../components/MessageBubble";
import { useConversationChat } from "../hooks/useConversationChat";
import {
  useConversation,
  useConversationMessages,
} from "../hooks/useMessaging";
import type { ChatMessage } from "../types/messaging";
import {
  conversationSubtitle,
  conversationTitle,
  otherParticipants,
  participantNames,
} from "../utils/format";

export function ChatScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  // The screen's safe-area padding sits inside the view that is being avoided,
  // so the keyboard offset must include it for the composer to clear the
  // keyboard exactly.
  const keyboardOffset = headerHeight + insets.bottom;
  const params = useLocalSearchParams<{ conversationId?: string | string[] }>();
  const conversationId = Array.isArray(params.conversationId)
    ? params.conversationId[0]
    : (params.conversationId ?? "");

  const { data: user } = useCurrentUser();
  const conversation = useConversation(conversationId || null);
  const messages = useConversationMessages(conversationId || null);
  const chat = useConversationChat(conversationId);
  const [refreshing, setRefreshing] = useState(false);
  const lastMarked = useRef<string | null>(null);

  const refetchConversation = conversation.refetch;
  const refetchMessages = messages.refetch;

  useFocusEffect(
    useCallback(() => {
      if (!conversationId) {
        return;
      }
      void refetchMessages();
      void refetchConversation();
    }, [conversationId, refetchConversation, refetchMessages]),
  );

  useEffect(() => {
    lastMarked.current = null;
  }, [conversationId]);

  const newestMessageId = messages.messages[0]?.id;

  useEffect(() => {
    if (!newestMessageId || lastMarked.current === newestMessageId) {
      return;
    }

    lastMarked.current = newestMessageId;
    void chat.markRead(newestMessageId);
  }, [chat.markRead, newestMessageId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([messages.refetch(), conversation.refetch()]);
    setRefreshing(false);
  };

  if (!conversationId) {
    return (
      <Screen>
        <ErrorState
          message="This conversation link is incomplete."
          onRetry={() => undefined}
        />
      </Screen>
    );
  }

  if (conversation.isPending || (messages.isPending && !messages.data)) {
    return (
      <Screen>
        <LoadingState label="Opening conversation…" />
      </Screen>
    );
  }

  if (
    (conversation.isError && !conversation.data) ||
    (messages.isError && !messages.data)
  ) {
    return (
      <Screen>
        <ErrorState
          message="We could not open this conversation. Check your connection and try again."
          onRetry={() => {
            void refetchConversation();
            void refetchMessages();
          }}
        />
      </Screen>
    );
  }

  const data = conversation.data;
  const viewerId = user?.id ?? "";
  const title = data ? conversationTitle(data, viewerId) : "Conversation";
  const others = data ? otherParticipants(data, viewerId) : [];
  const typingParticipants =
    data?.participants.filter((participant) =>
      chat.typingUserIds.includes(participant.userId),
    ) ?? [];
  const lastOwnMessage = messages.messages.find(
    (message) => message.senderId === viewerId,
  );

  const receiptLabelFor = (message: ChatMessage): string | undefined => {
    if (message.id !== lastOwnMessage?.id) {
      return undefined;
    }

    const everyoneRead =
      others.length > 0 &&
      others.every(
        (participant) =>
          participant.lastReadAt !== null &&
          new Date(participant.lastReadAt) >= new Date(message.createdAt),
      );

    return everyoneRead ? "Read" : "Sent";
  };

  const handleSend = (content: string) => chat.sendMessage(content);

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.root}
        behavior="padding"
        keyboardVerticalOffset={keyboardOffset}
      >
        <View style={styles.header}>
          <UserAvatar
            name={title}
            avatarUrl={
              data?.type === "COMMUNITY" ? undefined : others[0]?.avatarUrl
            }
            size={36}
          />
          <View style={styles.headerText}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitle}>
              {data ? conversationSubtitle(data) : ""}
              {data?.type === "COMMUNITY"
                ? ` · ${data.participants.length} participants`
                : ""}
            </Text>
          </View>
        </View>

        <ConnectionBanner
          state={chat.connection}
          onRetry={chat.retryConnection}
        />

        {messages.messages.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptyText}>
              Start the conversation. Messages are delivered live and saved for
              everyone in this chat.
            </Text>
          </View>
        ) : (
          <FlatList
            inverted
            data={messages.messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === "ios" ? "interactive" : "on-drag"
            }
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                isOwn={item.senderId === viewerId}
                showSender={data?.type !== "DIRECT"}
                receiptLabel={receiptLabelFor(item)}
              />
            )}
            onEndReached={() => {
              if (messages.hasNextPage && !messages.isFetchingNextPage) {
                void messages.fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              messages.isFetchingNextPage ? (
                <ActivityIndicator color={colors.primary} />
              ) : undefined
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void handleRefresh()}
                tintColor={colors.primary}
              />
            }
          />
        )}

        {typingParticipants.length > 0 ? (
          <Text style={styles.typing}>
            {participantNames(typingParticipants)} is typing…
          </Text>
        ) : null}

        {chat.sendError ? (
          <Text style={styles.errorText}>{chat.sendError}</Text>
        ) : null}

        <ChatComposer
          onSend={handleSend}
          onTyping={chat.notifyTyping}
          sending={chat.isSending}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    headerText: {
      flex: 1,
      gap: 2,
    },
    title: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 12,
      color: colors.textMuted,
    },
    listContent: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    empty: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: spacing.xl,
      gap: spacing.xs,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
    },
    emptyText: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textMuted,
      textAlign: "center",
    },
    typing: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.xs,
      fontSize: 12,
      fontStyle: "italic",
      color: colors.textMuted,
    },
    errorText: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.xs,
      fontSize: 12,
      color: colors.danger,
    },
  });
