import type { PropsWithChildren, ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AppLogo } from "../../../components/ui/AppLogo";
import { Screen } from "../../../components/ui/Screen";
import { spacing, useThemedStyles, type ThemeColors } from "../../../theme";

interface AuthScreenLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  footer: ReactNode;
}

export function AuthScreenLayout({
  eyebrow,
  title,
  subtitle,
  footer,
  children,
}: PropsWithChildren<AuthScreenLayoutProps>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <AppLogo size={76} />

          <View style={styles.header}>
            <Text style={styles.eyebrow}>{eyebrow}</Text>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>

          <View style={styles.form}>{children}</View>

          <View style={styles.footer}>{footer}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
    content: {
      flexGrow: 1,
      justifyContent: "center",
      padding: spacing.xl,
      paddingBottom: spacing.xxl,
      gap: spacing.xl,
    },
    header: {
      gap: spacing.xs,
    },
    eyebrow: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.2,
      color: colors.primary,
    },
    title: {
      fontSize: 30,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
    },
    form: {
      gap: spacing.md,
    },
    footer: {
      alignItems: "center",
      gap: spacing.xs,
    },
  });
