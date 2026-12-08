import { Link, useRouter } from "expo-router";
import { Controller } from "react-hook-form";
import { StyleSheet, Text } from "react-native";

import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import { spacing, useThemedStyles, type ThemeColors } from "../../../theme";
import { AuthField } from "../components/AuthField";
import { AuthScreenLayout } from "../components/AuthScreenLayout";
import { useForgotPasswordForm } from "../hooks/useForgotPasswordForm";

export function ForgotPasswordScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { control, submit, isSubmitting, isSent, sentEmail, errorMessage } =
    useForgotPasswordForm();

  if (isSent) {
    return (
      <AuthScreenLayout
        eyebrow="ACCOUNT RECOVERY"
        title="Check your email"
        subtitle="If an account exists for that address, we sent a 6-digit reset code. It expires in 10 minutes and can be used once."
        footer={
          <Link href="/sign-in" style={styles.link}>
            Back to sign in
          </Link>
        }
      >
        <PrimaryButton
          label="Enter reset code"
          onPress={() =>
            router.push({
              pathname: "/reset-password",
              params: { email: sentEmail },
            })
          }
        />
        <Text style={styles.hint}>
          Nothing arrived? Check your spam folder, or request a new code. Five
          wrong attempts invalidate the current code.
        </Text>
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout
      eyebrow="ACCOUNT RECOVERY"
      title="Forgot your password?"
      subtitle="Enter the email on your account and we will send you a link to choose a new password."
      footer={
        <>
          <Text style={styles.footerText}>Remembered it?</Text>
          <Link href="/sign-in" style={styles.link}>
            Back to sign in
          </Link>
        </>
      }
    >
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <AuthField
            label="Email"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />

      {errorMessage ? (
        <Text style={styles.formError}>{errorMessage}</Text>
      ) : null}

      <PrimaryButton
        label="Send reset link"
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
    hint: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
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
