import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { AppLogo } from "../../../components/ui/AppLogo";
import { Screen } from "../../../components/ui/Screen";
import { colors, spacing } from "../../../theme";

export function AuthLoadingScreen() {
  return (
    <Screen>
      <View style={styles.content}>
        <AppLogo size={88} />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.label}>Preparing your session…</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  label: {
    fontSize: 14,
    color: colors.textMuted,
  },
});
