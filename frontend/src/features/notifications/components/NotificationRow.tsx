import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { UserAvatar } from "../../../components/ui/UserAvatar";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { AppNotification, NotificationType } from "../types/notifications";
import {
  formatNotificationTime,
  notificationCopy,
} from "../utils/notificationDisplay";

const icons: Record<NotificationType, ComponentProps<typeof Ionicons>["name"]> =
  {
    FRIEND_REQUEST: "person-add-outline",
    FRIEND_ACCEPTED: "people-outline",
    ARTICLE_VOTE: "arrow-up-circle-outline",
    ARTICLE_COMMENT: "chatbubble-outline",
    COMMUNITY_INVITATION: "mail-outline",
    COMMUNITY_JOIN_APPROVED: "person-add-outline",
    COMMUNITY_POST_CREATED: "newspaper-outline",
    COMMUNITY_POST_APPROVED: "checkmark-circle-outline",
    COMMUNITY_POST_REJECTED: "alert-circle-outline",
    NEW_MESSAGE: "chatbubbles-outline",
    CHALLENGE_AVAILABLE: "leaf-outline",
    CHALLENGE_COMPLETED: "trophy-outline",
    BADGE_EARNED: "ribbon-outline",
    ARTICLE_UPVOTE: "arrow-up-circle-outline",
    ARTICLE_DOWNVOTE: "arrow-down-circle-outline",
    COMMUNITY_POST_UPVOTE: "arrow-up-circle-outline",
    COMMUNITY_POST_DOWNVOTE: "arrow-down-circle-outline",
    COMMUNITY_POST_COMMENT: "chatbubble-outline",
    COMMUNITY_JOIN_REQUEST: "person-add-outline",
    ARTICLE_SUBMISSION_APPROVED: "checkmark-circle-outline",
    ARTICLE_SUBMISSION_REJECTED: "alert-circle-outline",
    ARTICLE_SUBMISSION_PENDING: "document-text-outline",
    SYSTEM: "notifications-outline",
  };

export function NotificationRow({
  notification,
  onPress,
}: {
  notification: AppNotification;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { title, description } = notificationCopy(notification);
  const time = formatNotificationTime(notification.createdAt);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}. ${
        notification.isRead ? "Read" : "Unread"
      }`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !notification.isRead && styles.unreadRow,
        pressed && styles.pressed,
      ]}
    >
      {notification.actor ? (
        <View style={styles.avatarWrap}>
          <UserAvatar
            name={notification.actor.displayName || notification.actor.username}
            avatarUrl={notification.actor.avatarUrl}
            size={40}
          />
          <View style={styles.typeBadge}>
            <Ionicons
              name={icons[notification.type]}
              size={10}
              color={colors.onPrimary}
            />
          </View>
        </View>
      ) : (
        <View style={styles.iconCircle}>
          <Ionicons
            name={icons[notification.type]}
            size={20}
            color={colors.primary}
          />
        </View>
      )}

      <View style={styles.body}>
        <Text
          style={[styles.title, !notification.isRead && styles.unreadTitle]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text style={styles.description} numberOfLines={2}>
          {description}
        </Text>
        {time ? <Text style={styles.time}>{time}</Text> : null}
      </View>

      {!notification.isRead ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={styles.unreadDot}
        />
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    unreadRow: {
      borderColor: colors.secondary,
      backgroundColor: colors.surfaceMuted,
    },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarWrap: {
      width: 40,
      height: 40,
    },
    typeBadge: {
      position: "absolute",
      right: -4,
      bottom: -4,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    body: {
      flex: 1,
      gap: 2,
    },
    title: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    unreadTitle: {
      fontWeight: "800",
    },
    description: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.textMuted,
    },
    time: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
    },
    unreadDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.secondary,
      marginTop: 6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
