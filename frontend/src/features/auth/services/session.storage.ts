import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const REFRESH_TOKEN_KEY = "econews.auth.refreshToken";

/**
 * Web is not a target client yet. Keeping the refresh token in memory there
 * avoids putting a long-lived secret into browser storage by accident.
 */
let webRefreshToken: string | null = null;

export const sessionStorage = {
  async getRefreshToken(): Promise<string | null> {
    if (Platform.OS === "web") {
      return webRefreshToken;
    }
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  },

  async setRefreshToken(token: string): Promise<void> {
    if (Platform.OS === "web") {
      webRefreshToken = token;
      return;
    }
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },

  async clearRefreshToken(): Promise<void> {
    if (Platform.OS === "web") {
      webRefreshToken = null;
      return;
    }
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  },
};
