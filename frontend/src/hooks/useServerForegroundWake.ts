import { useCallback, useRef } from "react";

import { requestServerWake } from "../lib/api/serverWake";
import { useAppForeground } from "./useAppForeground";

const FOREGROUND_WAKE_THROTTLE_MS = 20_000;

/**
 * When the app returns to the foreground, make sure the API is awake before the
 * user starts interacting. A quick health probe runs first, so nothing is shown
 * when the server is already up.
 */
export function useServerForegroundWake(enabled = true): void {
  const lastRequestAt = useRef(0);

  const handleForeground = useCallback(() => {
    if (!enabled) {
      return;
    }

    const now = Date.now();

    if (now - lastRequestAt.current < FOREGROUND_WAKE_THROTTLE_MS) {
      return;
    }

    lastRequestAt.current = now;
    void requestServerWake();
  }, [enabled]);

  useAppForeground(handleForeground);
}
