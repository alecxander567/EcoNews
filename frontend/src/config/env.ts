/**
 * Expo inlines `EXPO_PUBLIC_*` variables at build time.
 * Keep secrets out of this file: anything prefixed with EXPO_PUBLIC_ ships in the app bundle.
 */
const DEFAULT_API_URL = 'http://localhost:3000/api/v1';
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const env = {
  apiUrl: (configuredApiUrl || DEFAULT_API_URL).replace(/\/+$/, ''),
};
