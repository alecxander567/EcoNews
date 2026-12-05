import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { pushService } from "../services/push.service";
import type { PushPermissionStatus } from "../types/notifications";
import { notificationTarget } from "../utils/notificationDisplay";

/**
 * Registers the device token when signed in and removes it on sign-out.
 * Registration never prompts; the notification center exposes that action.
 */
export function usePushRegistration(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    void pushService.registerDeviceToken();

    return () => {
      void pushService.unregisterDeviceToken();
    };
  }, [enabled]);
}

/** Opens the relevant screen when a push notification is tapped. */
export function useNotificationDeepLinks(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    let active = true;
    let unsubscribe: () => void = () => undefined;

    void pushService
      .subscribeToResponses((payload) => {
        if (!active) {
          return;
        }

        const target = notificationTarget(payload);

        if (target) {
          router.push(target);
        }
      })
      .then((cleanup) => {
        if (active) {
          unsubscribe = cleanup;
        } else {
          cleanup();
        }
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [enabled]);
}

/**
 * Exposes the OS permission state for the notification center. The screen can
 * request permission and retry token registration in one action.
 */
export function usePushPermissionState() {
  const [status, setStatus] = useState<PushPermissionStatus>("checking");
  const [isRequesting, setIsRequesting] = useState(false);

  const refresh = useCallback(async () => {
    const next = await pushService.getPermissionStatus();

    if (next === "granted") {
      // Permission may have been granted in system settings while the app was
      // backgrounded, so retry the idempotent token registration here.
      await pushService.registerDeviceToken();
    }

    setStatus(next);
    return next;
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const requestPermission = useCallback(async () => {
    setIsRequesting(true);

    try {
      const next = await pushService.requestPermissionAndRegister();
      setStatus(next);
      return next;
    } finally {
      setIsRequesting(false);
    }
  }, []);

  return { status, isRequesting, refresh, requestPermission };
}
