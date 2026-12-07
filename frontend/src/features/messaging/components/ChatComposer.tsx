import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";

interface ChatComposerProps {
  onSend: (content: string) => Promise<boolean>;
  onTyping: () => void;
  sending: boolean;
}

export function ChatComposer({ onSend, onTyping, sending }: ChatComposerProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const canSend = text.trim().length > 0 && !sending;

  const submit = async () => {
    if (!canSend) {
      return;
    }

    const sent = await onSend(text);

    if (sent) {
      setText("");
    }
  };

  return (
    <View style={styles.row}>
      <TextInput
        accessibilityLabel="Write a message"
        multiline
        maxLength={4000}
        placeholder="Write a message…"
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={(value) => {
          setText(value);
          onTyping();
        }}
        style={styles.input}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send message"
        accessibilityState={{ disabled: !canSend, busy: sending }}
        disabled={!canSend}
        onPress={() => void submit()}
        style={({ pressed }) => [
          styles.sendButton,
          !canSend && styles.disabled,
          pressed && canSend && styles.pressed,
        ]}
      >
        {sending ? (
          <ActivityIndicator size="small" color={colors.onPrimary} />
        ) : (
          <Ionicons name="send" size={18} color={colors.onPrimary} />
        )}
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: spacing.sm,
      padding: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    input: {
      flex: 1,
      maxHeight: 120,
      minHeight: 44,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontSize: 15,
      color: colors.text,
    },
    sendButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    disabled: {
      opacity: 0.5,
    },
    pressed: {
      opacity: 0.8,
    },
  });
