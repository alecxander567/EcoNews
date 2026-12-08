import { StyleSheet, View } from "react-native";

import { useServerWakeStore } from "../../stores/serverWake.store";
import { StartupLoading } from "./StartupLoading";

/**
 * Full-screen wait state shown while a suspended API instance is woken after
 * the app returns to the foreground or a request fails. It covers the whole app
 * so the user cannot act on a half-loaded screen.
 */
export function ServerWakeOverlay() {
  const waking = useServerWakeStore((state) => state.waking);

  if (!waking) {
    return null;
  }

  return (
    <View
      style={styles.overlay}
      accessibilityViewIsModal
      importantForAccessibility="yes"
    >
      <StartupLoading />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    elevation: 1000,
  },
});
