import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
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
  radius,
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
import { usePushPermissionState } from "../hooks/usePushNotifications";
import type { AppNotification } from "../types/notifications";
import { notificationTarget } from "../utils/notificationDisplay";

export function NotificationsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const inbox = useNotificationInbox();
  const unread = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const permission = usePushPermissionState();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void permission.refresh();
    }, [permission.refresh]),
  );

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

            {permission.status === "undetermined" ? (
              <PermissionBanner
                title="Stay in the loop"
                message="Turn on push notifications to hear about new activity, even when EcoNews is closed."
                actionLabel={
                  permission.isRequesting ? "Enabling…" : "Enable notifications"
                }
                disabled={permission.isRequesting}
                onPress={() => void permission.requestPermission()}
              />
            ) : null}

            {permission.status === "denied" ? (
              <PermissionBanner
                title="Push notifications are off"
                message="You will still see everything in this inbox. Enable notifications in system settings to get alerts."
                actionLabel="Open settings"
                onPress={() => void Linking.openSettings()}
              />
            ) : null}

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

function PermissionBanner({
  title,
  message,
  actionLabel,
  disabled = false,
  onPress,
}: {
  title: string;
  message: string;
  actionLabel: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.banner}>
      <View style={styles.bannerText}>
        <Text style={styles.bannerTitle}>{title}</Text>
        <Text style={styles.bannerMessage}>{message}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        accessibilityState={{ disabled, busy: disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.bannerButton,
          disabled && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.bannerButtonLabel}>{actionLabel}</Text>
      </Pressable>
    </View>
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
    banner: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.sm,
    },
    bannerText: {
      gap: 2,
    },
    bannerTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    bannerMessage: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.textMuted,
    },
    bannerButton: {
      alignSelf: "flex-start",
      minHeight: 40,
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    bannerButtonLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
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
