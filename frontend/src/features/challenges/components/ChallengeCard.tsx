import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { colors, radius, spacing } from "../../../theme";
import type { DailyChallenge } from "../types/challenges";
import { formatChallengeDate } from "../utils/format";

interface ChallengeCardProps {
  challenge: DailyChallenge;
  completed: boolean;
  proofUrl: string | null;
  busy: boolean;
  disabled: boolean;
  onComplete: () => void;
  onAddProof: () => void;
}

export function ChallengeCard({
  challenge,
  completed,
  proofUrl,
  busy,
  disabled,
  onComplete,
  onAddProof,
}: ChallengeCardProps) {
  const { template } = challenge;

  return (
    <View style={styles.card}>
      <View style={styles.metaRow}>
        <Text style={styles.category} numberOfLines={1}>
          {template.category?.name ?? "Daily challenge"}
        </Text>
        <Text style={styles.date}>
          {formatChallengeDate(challenge.challengeDate)}
        </Text>
      </View>

      <Text style={styles.title}>{template.title}</Text>
      <Text style={styles.description}>{template.description}</Text>

      <View style={styles.chips}>
        <View style={styles.chip}>
          <Ionicons name="flash-outline" size={13} color={colors.primary} />
          <Text style={styles.chipText}>{template.difficulty}</Text>
        </View>
        <View style={styles.chip}>
          <Ionicons name="leaf-outline" size={13} color={colors.primary} />
          <Text style={styles.chipText}>+{template.pointsReward} pts</Text>
        </View>
        {proofUrl ? (
          <View style={styles.chip}>
            <Ionicons name="link-outline" size={13} color={colors.primary} />
            <Text style={styles.chipText} numberOfLines={1}>
              Proof attached
            </Text>
          </View>
        ) : null}
      </View>

      {completed ? (
        <View style={styles.completedRow}>
          <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
          <Text style={styles.completedText}>Completed today</Text>
        </View>
      ) : (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mark ${template.title} complete`}
            accessibilityState={{ disabled, busy }}
            disabled={disabled}
            onPress={onComplete}
            style={({ pressed }) => [
              styles.completeButton,
              disabled && styles.disabled,
              pressed && !disabled && styles.pressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.surface} />
            ) : (
              <Text style={styles.completeLabel}>Mark complete</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add proof link for ${template.title}`}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onAddProof}
            style={({ pressed }) => [
              styles.proofButton,
              disabled && styles.disabled,
              pressed && !disabled && styles.pressed,
            ]}
          >
            <Ionicons name="attach-outline" size={16} color={colors.primary} />
            <Text style={styles.proofLabel}>Add proof</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  category: {
    flex: 1,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.primary,
  },
  date: {
    fontSize: 11,
    color: colors.textMuted,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    maxWidth: "100%",
    borderRadius: radius.sm,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.text,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  completeButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  completeLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.surface,
  },
  proofButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  proofLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  completedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  completedText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.8,
  },
});
