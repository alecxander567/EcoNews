import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Controller } from "react-hook-form";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import { Screen } from "../../../components/ui/Screen";
import { colors, radius, spacing } from "../../../theme";
import { useMySubmissions } from "../hooks/useSubmissions";
import { useSubmitArticleForm } from "../hooks/useSubmitArticleForm";
import type { SubmissionStatus } from "../types/interactions";
import { formatDate } from "../utils/format";

const statusLabels: Record<SubmissionStatus, string> = {
  PENDING: "In review",
  APPROVED: "Published",
  REJECTED: "Not accepted",
};

export function SubmitArticleScreen() {
  const {
    control,
    submit,
    isSubmitting,
    errorMessage,
    submission,
    isSubmitted,
  } = useSubmitArticleForm();
  const {
    data: submissions,
    isPending,
    isError,
    refetch,
  } = useMySubmissions(1, 5);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headline}>Submit a story</Text>
        <Text style={styles.subtitle}>
          Share a trusted environmental article from another publisher. A
          moderator will review it before it appears in the feed.
        </Text>

        {isSubmitted && submission ? (
          <View style={styles.success}>
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={colors.primary}
            />
            <Text style={styles.successText}>
              Submitted for review. Your story is now{" "}
              {statusLabels[submission.status].toLowerCase()}.
            </Text>
          </View>
        ) : null}

        <Controller
          control={control}
          name="sourceUrl"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Article URL</Text>
              <TextInput
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="https://publisher.com/story"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                accessibilityLabel="Article URL"
                style={[
                  styles.input,
                  fieldState.error ? styles.inputError : null,
                ]}
              />
              {fieldState.error?.message ? (
                <Text style={styles.fieldError}>
                  {fieldState.error.message}
                </Text>
              ) : null}
            </View>
          )}
        />

        <Controller
          control={control}
          name="proposedTitle"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Proposed title (optional)</Text>
              <TextInput
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="A clearer headline"
                placeholderTextColor={colors.textMuted}
                maxLength={500}
                accessibilityLabel="Proposed title"
                style={[
                  styles.input,
                  fieldState.error ? styles.inputError : null,
                ]}
              />
              {fieldState.error?.message ? (
                <Text style={styles.fieldError}>
                  {fieldState.error.message}
                </Text>
              ) : null}
            </View>
          )}
        />

        {errorMessage ? (
          <Text style={styles.formError}>{errorMessage}</Text>
        ) : null}

        <PrimaryButton
          label="Submit for review"
          onPress={() => void submit()}
          loading={isSubmitting}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to feed"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.backLabel}>Back to feed</Text>
        </Pressable>

        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitle}>Your recent submissions</Text>
        </View>

        {isPending ? (
          <ActivityIndicator color={colors.primary} />
        ) : isError ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry loading submissions"
            onPress={() => void refetch()}
            style={styles.retry}
          >
            <Text style={styles.retryLabel}>
              Unable to load submissions. Try again.
            </Text>
          </Pressable>
        ) : !submissions?.items.length ? (
          <Text style={styles.empty}>
            You have not submitted any stories yet.
          </Text>
        ) : (
          <View style={styles.submissionList}>
            {submissions.items.map((item) => (
              <View key={item.id} style={styles.submission}>
                <View style={styles.submissionBody}>
                  <Text style={styles.submissionTitle} numberOfLines={2}>
                    {item.proposedTitle ?? item.sourceUrl}
                  </Text>
                  <Text style={styles.submissionMeta}>
                    {formatDate(item.createdAt)} · {statusLabels[item.status]}
                  </Text>
                </View>
                {item.status === "PENDING" ? (
                  <Ionicons
                    name="time-outline"
                    size={18}
                    color={colors.textMuted}
                  />
                ) : item.status === "APPROVED" ? (
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={colors.primary}
                  />
                ) : (
                  <Ionicons
                    name="close-circle-outline"
                    size={18}
                    color={colors.danger}
                  />
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  headline: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
  },
  success: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.accent,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.danger,
  },
  fieldError: {
    fontSize: 12,
    color: colors.danger,
  },
  formError: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.danger,
  },
  backButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  backLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  recentHeader: {
    marginTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  retry: {
    paddingVertical: spacing.md,
  },
  retryLabel: {
    fontSize: 13,
    color: colors.primary,
  },
  empty: {
    fontSize: 13,
    color: colors.textMuted,
  },
  submissionList: {
    gap: spacing.sm,
  },
  submission: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  submissionBody: {
    flex: 1,
    gap: spacing.xs,
  },
  submissionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  submissionMeta: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
