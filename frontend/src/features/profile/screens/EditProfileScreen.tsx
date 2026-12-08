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
import { KeyboardScreen } from "../../../components/ui/KeyboardScreen";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { useEditProfileForm } from "../hooks/useEditProfileForm";

export function EditProfileScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { data: user, isLoading } = useCurrentUser();
  const { control, submit, isSubmitting, errorMessage } = useEditProfileForm(
    user?.profile,
  );

  if (isLoading && !user) {
    return (
      <KeyboardScreen>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your profile…</Text>
        </View>
      </KeyboardScreen>
    );
  }

  return (
    <KeyboardScreen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headline}>Edit profile</Text>
        <Text style={styles.subtitle}>
          Update how other members see you across EcoNews.
        </Text>

        <Controller
          control={control}
          name="displayName"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Display name</Text>
              <TextInput
                value={field.value ?? ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="Your display name"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="words"
                autoComplete="name"
                returnKeyType="next"
                accessibilityLabel="Display name"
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
          name="bio"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Bio</Text>
              <TextInput
                value={field.value ?? ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="Tell the community about yourself"
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={500}
                accessibilityLabel="Bio"
                style={[
                  styles.input,
                  styles.multilineInput,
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
          name="location"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Location</Text>
              <TextInput
                value={field.value ?? ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="City, country"
                placeholderTextColor={colors.textMuted}
                maxLength={160}
                autoCapitalize="words"
                returnKeyType="next"
                accessibilityLabel="Location"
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
          name="websiteUrl"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Website URL</Text>
              <TextInput
                value={field.value ?? ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder="https://example.com"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                maxLength={500}
                returnKeyType="done"
                accessibilityLabel="Website URL"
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
          label="Save changes"
          onPress={() => void submit()}
          loading={isSubmitting}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel profile editing"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.backLabel}>Cancel</Text>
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
    loading: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      padding: spacing.xl,
    },
    loadingText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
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
    multilineInput: {
      minHeight: 120,
      textAlignVertical: "top",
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
  });
