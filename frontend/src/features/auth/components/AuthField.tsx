import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";

interface AuthFieldProps extends TextInputProps {
  label: string;
  error?: string;
}

export function AuthField({
  label,
  error,
  style,
  secureTextEntry = false,
  ...inputProps
}: AuthFieldProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPasswordField = secureTextEntry;

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputContainer, error ? styles.inputError : null]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isPasswordField && !isPasswordVisible}
          style={[styles.input, style]}
          {...inputProps}
        />
        {isPasswordField ? (
          <Pressable
            accessibilityHint="Shows or hides the password characters"
            accessibilityLabel={
              isPasswordVisible ? "Hide password" : "Show password"
            }
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setIsPasswordVisible((visible) => !visible)}
            style={({ pressed }) => [
              styles.toggle,
              pressed ? styles.togglePressed : null,
            ]}
          >
            <Ionicons
              color={colors.textMuted}
              name={isPasswordVisible ? "eye-off-outline" : "eye-outline"}
              size={22}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    group: {
      gap: spacing.xs,
    },
    label: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    inputContainer: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    input: {
      flex: 1,
      minHeight: 48,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontSize: 15,
      color: colors.text,
    },
    inputError: {
      borderColor: colors.danger,
    },
    toggle: {
      alignItems: "center",
      justifyContent: "center",
      minWidth: 48,
      minHeight: 48,
      paddingHorizontal: spacing.sm,
    },
    togglePressed: {
      opacity: 0.6,
    },
    error: {
      fontSize: 12,
      color: colors.danger,
    },
  });
