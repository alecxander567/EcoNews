import { useEffect } from "react";
import { AppState } from "react-native";

/**
 * Runs a callback when the app returns to the foreground. Mobile has no DOM
 * focus events, so this is what keeps polled server state fresh after the user
 * unlocks the device or switches back to EcoNews.
 */
export function useAppForeground(onForeground: () => void): void {
  useEffect(() => {
    let previous = AppState.currentState ?? "active";

    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active" && previous.match(/inactive|background/)) {
        onForeground();
      }

      previous = next;
    });

    return () => subscription.remove();
  }, [onForeground]);
}
