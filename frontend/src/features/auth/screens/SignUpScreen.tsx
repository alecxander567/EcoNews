import { Link } from "expo-router";
import { Controller } from "react-hook-form";
import { StyleSheet, Text } from "react-native";

import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import { spacing, useThemedStyles, type ThemeColors } from "../../../theme";
import { AuthField } from "../components/AuthField";
import { AuthScreenLayout } from "../components/AuthScreenLayout";
import { useSignUpForm } from "../hooks/useSignUpForm";

export function SignUpScreen() {
  const styles = useThemedStyles(createStyles);
  const { control, submit, isSubmitting, errorMessage } = useSignUpForm();

  return (
    <AuthScreenLayout
      eyebrow="JOIN THE COMMUNITY"
      title="Create your account"
      subtitle="Follow reliable environmental news, share ideas, and build greener habits."
      footer={
        <>
          <Text style={styles.footerText}>Already have an account?</Text>
          <Link href="/sign-in" style={styles.link}>
            Sign in
          </Link>
        </>
      }
    >
      <Controller
        control={control}
        name="displayName"
        render={({ field, fieldState }) => (
          <AuthField
            label="Display name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
          />
        )}
      />

      <Controller
        control={control}
        name="username"
        render={({ field, fieldState }) => (
          <AuthField
            label="Username"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
          />
        )}
      />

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
        name="password"
        render={({ field, fieldState }) => (
          <AuthField
            label="Password"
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
        label="Create account"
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
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
      textAlign: "center",
      paddingVertical: spacing.xs,
    },
  });
