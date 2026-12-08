import { Link, useLocalSearchParams } from "expo-router";
import { Controller } from "react-hook-form";
import { StyleSheet, Text } from "react-native";

import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import { spacing, useThemedStyles, type ThemeColors } from "../../../theme";
import { AuthField } from "../components/AuthField";
import { AuthScreenLayout } from "../components/AuthScreenLayout";
import { useVerifyResetCodeForm } from "../hooks/useVerifyResetCodeForm";

function readParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}

export function ResetPasswordScreen() {
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{
    email?: string | string[];
    token?: string | string[];
  }>();
  const email = readParam(params.email);
  const { control, submit, isSubmitting, errorMessage } =
    useVerifyResetCodeForm(email);

  return (
    <AuthScreenLayout
      eyebrow="ACCOUNT RECOVERY"
      title="Enter your reset code"
      subtitle="Paste the 6-digit code from the email we sent. It expires in 10 minutes and five wrong attempts invalidate it."
      footer={
        <Link href="/forgot-password" style={styles.link}>
          Send a new code
        </Link>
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
            returnKeyType="next"
          />
        )}
      />

      <Controller
        control={control}
        name="code"
        render={({ field, fieldState }) => (
          <AuthField
            label="6-digit code"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            keyboardType="number-pad"
            maxLength={6}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />

      {errorMessage ? (
        <Text style={styles.formError}>{errorMessage}</Text>
      ) : null}

      <PrimaryButton
        label="Verify code"
        onPress={() => void submit()}
        loading={isSubmitting}
      />

      <Text style={styles.hint}>
        Check your spam folder if the code does not arrive. A new code
        invalidates the previous one.
      </Text>
    </AuthScreenLayout>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    link: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primary,
    },
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
      textAlign: "center",
      paddingVertical: spacing.xs,
    },
    hint: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
      textAlign: "center",
    },
  });
