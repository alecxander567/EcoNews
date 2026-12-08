import { env } from "../../config/env";

const REQUEST_TIMEOUT_MS = 5_000;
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
async function probeServer(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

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
