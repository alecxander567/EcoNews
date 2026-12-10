import Ionicons from "@expo/vector-icons/Ionicons";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { UserAvatar } from "../../../components/ui/UserAvatar";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { ChatMessage } from "../types/messaging";
import { formatTime } from "../utils/format";

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  showSender: boolean;
  receiptLabel?: string;
}

export function MessageBubble({
  message,
  isOwn,
  showSender,
  receiptLabel,
}: MessageBubbleProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const senderName =
    message.sender?.displayName || message.sender?.username || "EcoNews member";

  return (
    <View style={[styles.row, isOwn ? styles.rowOwn : styles.rowOther]}>
      {!isOwn && message.sender ? (
        <UserAvatar
          name={senderName}
          avatarUrl={message.sender.avatarUrl}
          size={28}
        />
      ) : null}
      <View
        style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther]}
      >
        {showSender && !isOwn ? (
          <Text style={styles.sender} numberOfLines={1}>
            {senderName}
          </Text>
        ) : null}

        {message.content ? (
          <Text style={[styles.content, isOwn && styles.contentOwn]}>
            {message.content}
          </Text>
        ) : null}

        {message.attachments.map((attachment) => (
          <Pressable
            key={attachment.id}
            accessibilityRole="link"
            accessibilityLabel={`Open attachment ${attachment.mediaType}`}
            onPress={() => void Linking.openURL(attachment.fileUrl)}
            style={({ pressed }) => [
              styles.attachment,
              isOwn && styles.attachmentOwn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={
                attachment.mediaType.startsWith("image/")
                  ? "image-outline"
                  : "document-attach-outline"
              }
              size={16}
              color={isOwn ? colors.onPrimary : colors.primary}
            />
            <Text
              style={[styles.attachmentText, isOwn && styles.attachmentTextOwn]}
              numberOfLines={1}
            >
              {attachment.mediaType || "Attachment"}
            </Text>
          </Pressable>
        ))}

        <View style={styles.metaRow}>
          <Text style={[styles.meta, isOwn && styles.metaOwn]}>
            {formatTime(message.createdAt)}
          </Text>
          {receiptLabel ? (
            <Text style={[styles.meta, isOwn && styles.metaOwn]}>
              · {receiptLabel}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: spacing.xs,
      marginVertical: spacing.xs,
    },
    rowOwn: {
      justifyContent: "flex-end",
    },
    rowOther: {
      justifyContent: "flex-start",
    },
    bubble: {
      maxWidth: "82%",
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      gap: spacing.xs,
    },
    bubbleOwn: {
      backgroundColor: colors.primary,
      borderBottomRightRadius: radius.sm,
    },
    bubbleOther: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderBottomLeftRadius: radius.sm,
    },
    sender: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.secondary,
    },
    content: {
      fontSize: 15,
      lineHeight: 21,
      color: colors.text,
    },
    contentOwn: {
      color: colors.onPrimary,
    },
    attachment: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    attachmentOwn: {
      borderColor: colors.accent,
    },
    attachmentText: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: "600",
      color: colors.primary,
    },
    attachmentTextOwn: {
      color: colors.onPrimary,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-end",
      gap: 4,
    },
    meta: {
      fontSize: 10,
      color: colors.textMuted,
    },
    metaOwn: {
      color: colors.accent,
    },
    pressed: {
      opacity: 0.7,
    },
  });
