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

import { Screen } from "../../../components/ui/Screen";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import {
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { NotificationRow } from "../components/NotificationRow";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationInbox,
  useUnreadNotificationCount,
} from "../hooks/useNotifications";
import type { AppNotification } from "../types/notifications";
import { notificationTarget } from "../utils/notificationDisplay";

export function NotificationsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const inbox = useNotificationInbox();
  const unread = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const [refreshing, setRefreshing] = useState(false);

  const items = inbox.data?.pages.flatMap((page) => page.items) ?? [];
  const unreadCount =
    inbox.data?.pages[0]?.unreadCount ?? unread.data?.count ?? 0;

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([inbox.refetch(), unread.refetch()]);
    setRefreshing(false);
  };

  const openNotification = (notification: AppNotification) => {
    if (!notification.isRead) {
      markRead.mutate(notification.id);
    }

    const target = notificationTarget(notification);

    if (target) {
      router.push(target);
    }
  };

  const handleEndReached = () => {
    if (inbox.hasNextPage && !inbox.isFetchingNextPage) {
      void inbox.fetchNextPage();
    }
  };

  if (inbox.isPending && !inbox.data) {
    return (
      <Screen>
        <LoadingState label="Loading your notifications…" />
      </Screen>
    );
  }

  if (inbox.isError && !inbox.data) {
    return (
      <Screen>
        <ErrorState
          message="We could not load your notifications. Check your connection and try again."
          onRetry={() => void inbox.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <NotificationRow
            notification={item}
            onPress={() => openNotification(item)}
          />
        )}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
          />
        }
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.subtitle}>
              Friend requests, article comments, community updates, and messages
              all land here.
            </Text>

            <View style={styles.actionsRow}>
              <Text style={styles.unreadLabel}>
                {unreadCount === 0
                  ? "You're all caught up"
                  : `${unreadCount} unread`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mark all notifications as read"
                accessibilityState={{
                  disabled: unreadCount === 0 || markAllRead.isPending,
                  busy: markAllRead.isPending,
                }}
                disabled={unreadCount === 0 || markAllRead.isPending}
                onPress={() => markAllRead.mutate()}
                style={({ pressed }) => [
                  styles.markAllButton,
                  (unreadCount === 0 || markAllRead.isPending) &&
                    styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="checkmark-done-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text style={styles.markAllLabel}>Mark all as read</Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="🔔"
            title="No notifications yet"
            message="When someone interacts with your stories or communities, you'll see it here."
          />
        }
        ListFooterComponent={
          inbox.isFetchingNextPage ? (
            <ActivityIndicator color={colors.primary} style={styles.footer} />
          ) : undefined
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
    subtitle: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textMuted,
    },
    actionsRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    unreadLabel: {
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.4,
      color: colors.textMuted,
    },
    markAllButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      minHeight: 40,
      paddingHorizontal: spacing.sm,
    },
    markAllLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },
    footer: {
      paddingVertical: spacing.lg,
    },
    disabled: {
      opacity: 0.5,
    },
    pressed: {
      opacity: 0.7,
    },
  });
