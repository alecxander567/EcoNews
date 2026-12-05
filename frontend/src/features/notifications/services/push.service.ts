import Constants from "expo-constants";
import { Platform } from "react-native";

import type {
  PushPermissionStatus,
  PushPlatform,
} from "../types/notifications";
import { notificationsService } from "./notifications.service";

type NotificationsModule = typeof import("expo-notifications");

let modulePromise: Promise<NotificationsModule | null> | null = null;
let handlerConfigured = false;
let registeredToken: string | null = null;

export type NotificationPayload = {
  notificationId?: string;
  type?: string;
  referenceType?: string;
  referenceId?: string;
};

function supportedPlatform(): boolean {
  return Platform.OS === "android" || Platform.OS === "ios";
}

/**
 * Expo Go dropped remote push support on Android in SDK 53 and cannot issue
 * FCM/APNs device tokens. `appOwnership` is still the only reliable Expo Go
 * discriminator, so use it to avoid loading expo-notifications there at all.
 */
function runningInExpoGo(): boolean {
  return Constants.appOwnership === "expo";
}

async function loadNotifications(): Promise<NotificationsModule | null> {
  if (!supportedPlatform() || runningInExpoGo()) {
    return null;
  }

  if (!modulePromise) {
    modulePromise = import("expo-notifications").catch(() => null);
  }

  return modulePromise;
}

function mapPermission(status: {
  granted: boolean;
  status: string;
}): PushPermissionStatus {
  if (status.granted) {
    return "granted";
  }

  if (status.status === "denied") {
    return "denied";
  }

  if (status.status === "undetermined") {
    return "undetermined";
  }

  return "denied";
}

async function configureForegroundHandler(
  notifications: NotificationsModule,
): Promise<void> {
  if (handlerConfigured) {
    return;
  }

  handlerConfigured = true;

  notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(
  notifications: NotificationsModule,
): Promise<void> {
  if (Platform.OS !== "android") {
    return;
  }

  await notifications.setNotificationChannelAsync("default", {
    name: "EcoNews",
    importance: notifications.AndroidImportance.DEFAULT,
  });
}

export const pushService = {
  isSupported(): boolean {
    return supportedPlatform();
  },

  async getPermissionStatus(): Promise<PushPermissionStatus> {
    const notifications = await loadNotifications();

    if (!notifications) {
      return "unsupported";
    }

    try {
      const permissions = await notifications.getPermissionsAsync();
      return mapPermission(permissions);
    } catch {
      return "unsupported";
    }
  },

  /**
   * Prompts for permission. Callers should treat denial as a normal state and
   * keep the in-app inbox available.
   */
  async requestPermission(): Promise<PushPermissionStatus> {
    const notifications = await loadNotifications();

    if (!notifications) {
      return "unsupported";
    }

    try {
      const permissions = await notifications.requestPermissionsAsync();
      const status = mapPermission(permissions);

      if (status === "granted") {
        await ensureAndroidChannel(notifications);
      }

      return status;
    } catch {
      return "denied";
    }
  },

  /**
   * Registers the device token only when permission is already granted, so app
   * launch never shows an unexpected permission prompt.
   */
  async registerDeviceToken(): Promise<PushPermissionStatus> {
    const notifications = await loadNotifications();

    if (!notifications) {
      return "unsupported";
    }

    await configureForegroundHandler(notifications);

    try {
      const permissions = await notifications.getPermissionsAsync();

      if (!permissions.granted) {
        return mapPermission(permissions);
      }

      await ensureAndroidChannel(notifications);

      const deviceToken = await notifications.getDevicePushTokenAsync();

      if (
        typeof deviceToken.data !== "string" ||
        deviceToken.data.length < 10
      ) {
        return "denied";
      }

      const platform: PushPlatform = Platform.OS === "ios" ? "IOS" : "ANDROID";

      await notificationsService.registerPushToken({
        token: deviceToken.data,
        platform,
      });

      registeredToken = deviceToken.data;
      return "granted";
    } catch {
      // Missing native Firebase/APNs configuration surfaces here. The inbox
      // still works, so report the permission as unavailable rather than crash.
      return "denied";
    }
  },

  async requestPermissionAndRegister(): Promise<PushPermissionStatus> {
    const status = await this.requestPermission();

    if (status !== "granted") {
      return status;
    }

    return this.registerDeviceToken();
  },

  async unregisterDeviceToken(): Promise<void> {
    if (!registeredToken) {
      return;
    }

    const token = registeredToken;
    registeredToken = null;

    try {
      await notificationsService.removePushToken(token);
    } catch {
      // Best effort: a stale token is cleaned up when the provider rejects it.
    }
  },

  /**
   * Subscribes to notification taps, including the tap that launched the app.
   * Returns an unsubscribe function.
   */
  async subscribeToResponses(
    handler: (payload: NotificationPayload) => void,
  ): Promise<() => void> {
    const notifications = await loadNotifications();

    if (!notifications) {
      return () => undefined;
    }

    await configureForegroundHandler(notifications);

    try {
      const lastResponse =
        await notifications.getLastNotificationResponseAsync();
      const lastData = lastResponse?.notification.request.content.data;

      if (lastData) {
        handler(lastData as NotificationPayload);
        await notifications.clearLastNotificationResponseAsync();
      }
    } catch {
      // A missing initial response is not an error.
    }

    const subscription = notifications.addNotificationResponseReceivedListener(
      (response) => {
        handler(
          response.notification.request.content.data as NotificationPayload,
        );
      },
    );

    return () => subscription.remove();
  },
};
