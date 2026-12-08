import { Link } from "expo-router";
import { Controller } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import { spacing, useThemedStyles, type ThemeColors } from "../../../theme";
import { AuthField } from "../components/AuthField";
import { AuthScreenLayout } from "../components/AuthScreenLayout";
import { useSignInForm } from "../hooks/useSignInForm";

export function SignInScreen() {
  const styles = useThemedStyles(createStyles);
  const { control, submit, isSubmitting, errorMessage } = useSignInForm();

  return (
    <AuthScreenLayout
      eyebrow="ECO - CONSCIOUS LIVING"
      title="Welcome back"
      subtitle="Sign in to follow environmental stories and take part in daily action."
      footer={
        <>
          <Text style={styles.footerText}>New to EcoNews?</Text>
          <Link href="/sign-up" style={styles.link}>
            Create an account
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
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />

      <View style={styles.forgotRow}>
        <Link href="/forgot-password" style={styles.link}>
          Forgot password?
        </Link>
      </View>

      {errorMessage ? (
        <Text style={styles.formError}>{errorMessage}</Text>
      ) : null}

      <PrimaryButton
        label="Sign in"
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
    forgotRow: {
      alignItems: "flex-end",
      marginTop: -spacing.xs,
    },
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
      textAlign: "center",
      paddingVertical: spacing.xs,
    },
  });
