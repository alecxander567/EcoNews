import { Link, useLocalSearchParams } from "expo-router";
import { Controller } from "react-hook-form";
import { StyleSheet, Text } from "react-native";

import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import { spacing, useThemedStyles, type ThemeColors } from "../../../theme";
import { AuthField } from "../components/AuthField";
import { AuthScreenLayout } from "../components/AuthScreenLayout";
import { useResetPasswordForm } from "../hooks/useResetPasswordForm";

function readToken(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}

export function NewPasswordScreen() {
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = readToken(params.token);
  const { control, submit, isSubmitting, isSuccess, goToSignIn, errorMessage } =
    useResetPasswordForm(token);

  if (!token) {
    return (
      <AuthScreenLayout
        eyebrow="ACCOUNT RECOVERY"
        title="This session expired"
        subtitle="Reset sessions last 10 minutes. Request a new code to continue."
        footer={
          <Link href="/sign-in" style={styles.link}>
            Back to sign in
          </Link>
        }
      >
        <Link href="/forgot-password" style={styles.primaryLink}>
          Request a new code
        </Link>
      </AuthScreenLayout>
    );
  }

  if (isSuccess) {
    return (
      <AuthScreenLayout
        eyebrow="ACCOUNT RECOVERY"
        title="Password updated"
        subtitle="Your password has been changed and every other session was signed out. Sign in with your new password."
        footer={<Text style={styles.footerText}>EcoNews</Text>}
      >
        <PrimaryButton label="Sign in" onPress={goToSignIn} />
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout
      eyebrow="ACCOUNT RECOVERY"
      title="Choose a new password"
      subtitle="Use at least 8 characters. This reset session works once."
      footer={
        <Link href="/sign-in" style={styles.link}>
          Back to sign in
        </Link>
      }
    >
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <AuthField
            label="New password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field, fieldState }) => (
          <AuthField
            label="Confirm new password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />

      {errorMessage ? (
        <Text style={styles.formError}>{errorMessage}</Text>
      ) : null}

      <PrimaryButton
        label="Update password"
        onPress={() => void submit()}
        loading={isSubmitting}
      />
    </AuthScreenLayout>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    footerText: {
      fontSize: 13,
      color: colors.textMuted,
    },
    link: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primary,
    },
    primaryLink: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.primary,
      textAlign: "center",
    },
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
      textAlign: "center",
      paddingVertical: spacing.xs,
    },
  });
