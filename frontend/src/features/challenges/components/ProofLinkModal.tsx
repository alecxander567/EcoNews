import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { colors, radius, spacing } from "../../../theme";

interface ProofLinkModalProps {
  visible: boolean;
  challengeTitle: string;
  value: string;
  error: string | null;
  submitting: boolean;
  onChangeValue: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
}

export function ProofLinkModal({
  visible,
  challengeTitle,
  value,
  error,
  submitting,
  onChangeValue,
  onCancel,
  onSubmit,
}: ProofLinkModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Add proof</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close proof dialog"
              onPress={onCancel}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <Text style={styles.subtitle} numberOfLines={2}>
            {challengeTitle}
          </Text>
          <Text style={styles.hint}>
            Optional: link a photo or note that shows what you did. The
            challenge is marked complete either way.
          </Text>

          <TextInput
            accessibilityLabel="Proof link"
            value={value}
            onChangeText={onChangeValue}
            placeholder="https://example.com/my-proof"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            editable={!submitting}
            style={styles.input}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel adding proof"
              disabled={submitting}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.secondaryButton,
                submitting && styles.disabled,
                pressed && !submitting && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryLabel}>Cancel</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Complete challenge with proof"
              accessibilityState={{ disabled: submitting, busy: submitting }}
              disabled={submitting}
              onPress={onSubmit}
              style={({ pressed }) => [
                styles.primaryButton,
                submitting && styles.disabled,
                pressed && !submitting && styles.pressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.surface} />
              ) : (
                <Text style={styles.primaryLabel}>Complete challenge</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 35, 28, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 480,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.background,
  },
  error: {
    fontSize: 12,
    color: colors.danger,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textMuted,
  },
  primaryButton: {
    flex: 2,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
  },
  primaryLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.surface,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.8,
  },
});
