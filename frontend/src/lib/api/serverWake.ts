import { env } from "../../config/env";
import { useServerWakeStore } from "../../stores/serverWake.store";

const REQUEST_TIMEOUT_MS = 5_000;
const QUICK_PROBE_TIMEOUT_MS = 2_500;
const RETRY_DELAY_MS = 2_000;
const MAX_WAKE_DURATION_MS = 60_000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One cheap unauthenticated probe. A sleeping host may accept the connection
 * slowly or answer with a gateway error while it boots, so any successful
 * health response counts and every failure is retried by the caller.
 */
async function probeServer(timeoutMs = REQUEST_TIMEOUT_MS): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${env.apiUrl}/health/live`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Keeps a lightweight request in flight until the API answers. Hosting
 * providers may suspend an idle instance; the first request both wakes it and
 * confirms it is ready. The wait is bounded so an offline device still reaches
 * the sign-in screen instead of spinning forever.
 */
export async function wakeServer(): Promise<boolean> {
  const deadline = Date.now() + MAX_WAKE_DURATION_MS;

  while (Date.now() < deadline) {
    if (await probeServer()) {
      return true;
    }

    if (Date.now() + RETRY_DELAY_MS >= deadline) {
      break;
    }

    await delay(RETRY_DELAY_MS);
  }

  return false;
}

let wakePromise: Promise<boolean> | null = null;

/**
 * Wake-on-demand entry point used when the app returns to the foreground or a
 * request fails because the API is unreachable. A quick probe avoids flashing
 * the loading overlay when the server is already awake, and concurrent callers
 * share one wake attempt.
 */
export function requestServerWake(): Promise<boolean> {
  if (wakePromise) {
    return wakePromise;
  }

  wakePromise = (async () => {
    if (await probeServer(QUICK_PROBE_TIMEOUT_MS)) {
      return true;
    }

    useServerWakeStore.getState().begin();

    try {
      return await wakeServer();
    } finally {
      useServerWakeStore.getState().end();
    }
  })().finally(() => {
    wakePromise = null;
  });

  return wakePromise;
}
