import Constants from "expo-constants";

/**
 * Expo inlines `EXPO_PUBLIC_*` variables at build time.
 * Keep secrets out of this file: anything prefixed with EXPO_PUBLIC_ ships in the app bundle.
 */
const API_PORT = 3000;
const DEFAULT_API_URL = `http://localhost:${API_PORT}/api/v1`;

function parseHostname(value: string): string | null {
  try {
    const url = new URL(value.includes("://") ? value : `http://${value}`);
    return url.hostname || null;
  } catch {
    return null;
  }
}

function isLoopbackHost(hostname: string | null): boolean {
  return (
    hostname === null ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1"
  );
}

/**
 * On a physical device, localhost points at the device itself. Expo exposes the
 * development machine through `hostUri`, so use that host for the local API
 * while keeping explicit non-loopback overrides intact.
 */
function resolveDevApiUrl(configuredApiUrl: string | undefined): string | null {
  if (!__DEV__) {
    return null;
  }

  const expoHost = parseHostname(
    Constants.expoConfig?.hostUri ?? Constants.linkingUri ?? "",
  );

  if (!expoHost || isLoopbackHost(expoHost)) {
    return null;
  }

  const configuredHost = configuredApiUrl
    ? parseHostname(configuredApiUrl)
    : null;

  if (configuredApiUrl && !isLoopbackHost(configuredHost)) {
    return null;
  }

  const formattedHost = expoHost.includes(":") ? `[${expoHost}]` : expoHost;
  return `http://${formattedHost}:${API_PORT}/api/v1`;
}

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const env = {
  apiUrl: (
    resolveDevApiUrl(configuredApiUrl) ||
    configuredApiUrl ||
    DEFAULT_API_URL
  ).replace(/\/+$/, ""),
};
