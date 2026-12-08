import type { PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet } from "react-native";
import type { Edge } from "react-native-safe-area-context";

import { Screen } from "./Screen";

interface KeyboardScreenProps {
  edges?: Edge[];
}

/**
 * A Screen that keeps focused inputs above the software keyboard. Use it for
 * form and composer screens; read-only lists do not need it.
 */
export function KeyboardScreen({
  children,
  edges,
}: PropsWithChildren<KeyboardScreenProps>) {
  return (
    <Screen edges={edges}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {children}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
