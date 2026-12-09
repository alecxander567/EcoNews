import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Controller } from "react-hook-form";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import { KeyboardScreen } from "../../../components/ui/KeyboardScreen";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useCategories } from "../hooks/useCategories";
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
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const {
    control,
    watch,
    setValue,
    submit,
    fetchPreview,
    removePreviewImage,
    isPreviewing,
    previewError,
    isSubmitting,
    errorMessage,
    submission,
    isSubmitted,
  } = useSubmitArticleForm();
  const sourceUrl = watch("sourceUrl") ?? "";
  const imageUrl = watch("imageUrl");
  const selectedCategory = watch("categorySlug");
  const { data: categories = [] } = useCategories();
  const {
    data: submissions,
    isPending,
    isError,
    refetch,
  } = useMySubmissions(1, 5);

  return (
    <KeyboardScreen>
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

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fetch story details from the link"
                accessibilityState={{
                  disabled: !sourceUrl.trim() || isPreviewing,
                  busy: isPreviewing,
                }}
                disabled={!sourceUrl.trim() || isPreviewing}
                onPress={() => void fetchPreview(sourceUrl)}
                style={({ pressed }) => [
                  styles.fetchButton,
                  (!sourceUrl.trim() || isPreviewing) && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {isPreviewing ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons
                    name="cloud-download-outline"
                    size={16}
                    color={colors.primary}
                  />
                )}
                <Text style={styles.fetchLabel}>
                  {isPreviewing
                    ? "Fetching details…"
                    : "Fetch title, image & description"}
                </Text>
              </Pressable>

              {previewError ? (
                <Text style={styles.fieldError}>
                  {previewError.message ||
                    "We could not read that page. You can still fill the fields yourself."}
                </Text>
              ) : null}

              {imageUrl ? (
                <View style={styles.previewImageBlock}>
                  <Image
                    source={{ uri: imageUrl }}
                    style={styles.previewImage}
                    resizeMode="cover"
                    accessibilityLabel="Story preview image"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove the preview image"
                    onPress={removePreviewImage}
                    style={({ pressed }) => [
                      styles.removeImage,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={14}
                      color={colors.danger}
                    />
                    <Text style={styles.removeImageLabel}>Remove image</Text>
                  </Pressable>
                </View>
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

        <Controller
          control={control}
          name="summary"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Description (optional)</Text>
              <TextInput
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="A short description of the story"
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={2000}
                accessibilityLabel="Story description"
                style={[
                  styles.input,
                  styles.multiline,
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

        <View style={styles.field}>
          <Text style={styles.label}>Category (optional)</Text>
          <Text style={styles.hint}>
            Choose where this story should appear in the feed filters.
          </Text>
          <View style={styles.categoryRow}>
            {categories.map((category) => {
              const selected = selectedCategory === category.slug;

              return (
                <Pressable
                  key={category.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Category ${category.name}`}
                  onPress={() =>
                    setValue(
                      "categorySlug",
                      selected ? undefined : category.slug,
                    )
                  }
                  style={({ pressed }) => [
                    styles.categoryChip,
                    selected && styles.categoryChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryLabel,
                      selected && styles.categoryLabelActive,
                    ]}
                  >
                    {category.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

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
                {item.proposedImageUrl ? (
                  <Image
                    source={{ uri: item.proposedImageUrl }}
                    style={styles.submissionThumb}
                    resizeMode="cover"
                    accessibilityLabel="Submitted story thumbnail"
                  />
                ) : null}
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
    </KeyboardScreen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
    multiline: {
      minHeight: 96,
      textAlignVertical: "top",
    },
    inputError: {
      borderColor: colors.danger,
    },
    fetchButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      minHeight: 42,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    fetchLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    previewImageBlock: {
      gap: spacing.xs,
    },
    previewImage: {
      width: "100%",
      height: 160,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    removeImage: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: spacing.xs,
      minHeight: 32,
    },
    removeImageLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.danger,
    },
    disabled: {
      opacity: 0.6,
    },
    fieldError: {
      fontSize: 12,
      color: colors.danger,
    },
    hint: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
    },
    categoryRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.xs,
    },
    categoryChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      minHeight: 34,
      justifyContent: "center",
    },
    categoryChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    categoryLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
    },
    categoryLabelActive: {
      color: colors.onPrimary,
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
    submissionThumb: {
      width: 44,
      height: 44,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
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
