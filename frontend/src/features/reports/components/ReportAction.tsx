import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
import { REPORT_REASON_OPTIONS, type ReportReason } from "../types/reports";

interface ReportActionProps {
  busy: boolean;
  submitted: boolean;
  errorMessage?: string | null;
  onSubmit: (reason: ReportReason, description?: string) => void;
}

/**
 * Presentational report trigger and reason sheet. The owning screen supplies
 * the mutation state and submit callback.
 */
export function ReportAction({
  busy,
  submitted,
  errorMessage,
  onSubmit,
}: ReportActionProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (submitted) {
      setOpen(false);
    }
  }, [submitted]);

  const openSheet = () => {
    setReason("SPAM");
    setDescription("");
    setOpen(true);
  };

  const submit = () => {
    const trimmed = description.trim();
    onSubmit(reason, trimmed.length > 0 ? trimmed : undefined);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Report this content"
        accessibilityState={{ disabled: submitted || busy }}
        disabled={submitted || busy}
        onPress={openSheet}
        style={({ pressed }) => [
          styles.trigger,
          (submitted || busy) && styles.disabled,
          pressed && !submitted && !busy && styles.pressed,
        ]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={colors.textMuted} />
        ) : (
          <Ionicons
            name={submitted ? "checkmark-circle-outline" : "flag-outline"}
            size={16}
            color={submitted ? colors.primary : colors.textMuted}
          />
        )}
        <Text
          style={[styles.triggerLabel, submitted && styles.triggerLabelDone]}
        >
          {submitted ? "Report submitted" : "Report"}
        </Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) {
            setOpen(false);
          }
        }}
      >
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.title}>Report content</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close report form"
                disabled={busy}
                onPress={() => setOpen(false)}
                style={({ pressed }) => [
                  styles.close,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </View>

            <Text style={styles.subtitle}>
              Tell us what is wrong. Moderators review every report.
            </Text>

            <ScrollView contentContainerStyle={styles.reasons}>
              {REPORT_REASON_OPTIONS.map((option) => {
                const selected = option.value === reason;

                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.label}
                    disabled={busy}
                    onPress={() => setReason(option.value)}
                    style={({ pressed }) => [
                      styles.reason,
                      selected && styles.reasonSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.reasonLabel,
                        selected && styles.reasonLabelSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <TextInput
              value={description}
              onChangeText={setDescription}
              editable={!busy}
              multiline
              maxLength={1000}
              placeholder="Add details (optional)"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />

            {errorMessage ? (
              <Text style={styles.error}>{errorMessage}</Text>
            ) : null}

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel report"
                disabled={busy}
                onPress={() => setOpen(false)}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryLabel}>Cancel</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Submit report"
                accessibilityState={{ disabled: busy, busy }}
                disabled={busy}
                onPress={submit}
                style={({ pressed }) => [
                  styles.primaryButton,
                  busy && styles.disabled,
                  pressed && !busy && styles.pressed,
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <Text style={styles.primaryLabel}>Submit report</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    trigger: {
      minHeight: 40,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      alignSelf: "flex-start",
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    triggerLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
    },
    triggerLabelDone: {
      color: colors.primary,
    },
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: "center",
      padding: spacing.lg,
    },
    sheet: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
      maxHeight: "85%",
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    close: {
      minWidth: 36,
      minHeight: 36,
      alignItems: "center",
      justifyContent: "center",
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    reasons: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.xs,
    },
    reason: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reasonSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.accent,
    },
    reasonLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
    },
    reasonLabelSelected: {
      color: colors.primary,
    },
    input: {
      minHeight: 84,
      maxHeight: 140,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: spacing.md,
      fontSize: 14,
      lineHeight: 20,
      color: colors.text,
      textAlignVertical: "top",
    },
    error: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    secondaryButton: {
      flex: 1,
      minHeight: 48,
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
      flex: 1,
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    primaryLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
