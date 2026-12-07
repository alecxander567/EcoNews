import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { Conversation } from "../types/messaging";
import {
  conversationSubtitle,
  conversationTitle,
  formatConversationTime,
  messagePreview,
} from "../utils/format";

interface ConversationRowProps {
  conversation: Conversation;
  viewerId: string;
  onPress: () => void;
}

export function ConversationRow({
  conversation,
  viewerId,
  onPress,
}: ConversationRowProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const title = conversationTitle(conversation, viewerId);
  const initial = title.trim().charAt(0).toUpperCase() || "E";
  const lastMessageAt = conversation.lastMessage?.createdAt;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open conversation with ${title}${conversation.unreadCount > 0 ? `, ${conversation.unreadCount} unread` : ""}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarLetter}>{initial}</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {lastMessageAt ? (
            <Text style={styles.time}>
              {formatConversationTime(lastMessageAt)}
            </Text>
          ) : null}
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {conversationSubtitle(conversation)}
        </Text>
        <Text
          style={[
            styles.preview,
            conversation.unreadCount > 0 && styles.previewUnread,
          ]}
          numberOfLines={1}
        >
          {messagePreview(conversation)}
        </Text>
      </View>

      {conversation.unreadCount > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeLabel}>
            {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
          </Text>
        </View>
      ) : (
        <Ionicons
          name="chevron-forward-outline"
          size={16}
          color={colors.textMuted}
        />
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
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
      borderWidth: 1,
      borderColor: colors.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarLetter: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.primary,
    },
    body: {
      flex: 1,
      gap: 2,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    title: {
      flex: 1,
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    time: {
      fontSize: 11,
      color: colors.textMuted,
    },
    subtitle: {
      fontSize: 11,
      color: colors.textMuted,
    },
    preview: {
      fontSize: 13,
      color: colors.textMuted,
    },
    previewUnread: {
      color: colors.text,
      fontWeight: "600",
    },
    badge: {
      minWidth: 24,
      height: 24,
      borderRadius: 12,
      paddingHorizontal: spacing.xs,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeLabel: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.onPrimary,
    },
    pressed: {
      opacity: 0.7,
    },
  });
