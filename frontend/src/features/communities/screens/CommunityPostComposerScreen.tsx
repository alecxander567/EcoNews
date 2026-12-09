import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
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
import { useCommunity } from "../hooks/useCommunities";
import { useCommunityPostForm } from "../hooks/useCommunityPostForm";
import type { CommunityPost } from "../types/communities";

export function CommunityPostComposerScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");

  const community = useCommunity(communityId);
  const [submitted, setSubmitted] = useState<CommunityPost | null>(null);
  const {
    control,
    watch,
    submit,
    fetchPreview,
    removePreviewImage,
    isPreviewing,
    previewError,
    isSubmitting,
    errorMessage,
  } = useCommunityPostForm(communityId, setSubmitted);
  const sourceUrl = watch("sourceUrl") ?? "";
  const imageUrl = watch("imageUrl");

  if (submitted) {
    const isPending = submitted.status === "PENDING";

    return (
      <KeyboardScreen>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.success}>
            <Ionicons
              name={isPending ? "time-outline" : "checkmark-circle-outline"}
              size={44}
              color={isPending ? colors.textMuted : colors.secondary}
            />
            <Text style={styles.successTitle}>
              {isPending ? "Awaiting review" : "Post published"}
            </Text>
            <Text style={styles.successText}>
              {isPending
                ? "Moderators in this community must approve your post before other members see it."
                : "Your post is now visible to everyone in this community."}
            </Text>
            <PrimaryButton
              label="Back to community"
              onPress={() => router.back()}
            />
          </View>
        </ScrollView>
      </KeyboardScreen>
    );
  }

  return (
    <KeyboardScreen>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.headline}>New community post</Text>
        <Text style={styles.subtitle}>
          {community.data
            ? community.data.requiresPostApproval
              ? "Member posts are reviewed by moderators before publishing."
              : `Share something with ${community.data.name}.`
            : "Share something with your community."}
        </Text>

        <Controller
          control={control}
          name="sourceUrl"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Source link (optional)</Text>
              <TextInput
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="https://publisher.com/story"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                accessibilityLabel="Source link"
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
                    accessibilityLabel="Post preview image"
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
          name="title"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Title (optional)</Text>
              <TextInput
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="A short headline"
                placeholderTextColor={colors.textMuted}
                maxLength={240}
                accessibilityLabel="Post title"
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
          name="content"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Post</Text>
              <TextInput
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="What would you like to share?"
                placeholderTextColor={colors.textMuted}
                maxLength={10000}
                multiline
                accessibilityLabel="Post content"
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

        {errorMessage ? (
          <Text style={styles.formError}>{errorMessage}</Text>
        ) : null}

        <PrimaryButton
          label="Submit post"
          onPress={() => void submit()}
          loading={isSubmitting}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to community"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.backLabel}>Back to community</Text>
        </Pressable>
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
      minHeight: 180,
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
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    success: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      paddingVertical: spacing.xxl,
    },
    successTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    successText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: "center",
      marginBottom: spacing.md,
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
  });
