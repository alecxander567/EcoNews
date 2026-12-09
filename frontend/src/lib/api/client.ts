import { env } from "../../config/env";
import { requestServerWake } from "./serverWake";
import type { ApiFailure } from "./types";

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Multipart body. When set, `body` is ignored and no JSON content type is sent. */
  form?: FormData;
  signal?: AbortSignal;
  query?: Record<string, string | number | undefined>;
  /** Send the current access token when one exists. Defaults to true. */
  auth?: boolean;
  /** Allow one automatic refresh-and-retry after a 401. Defaults to true. */
  retryOnUnauthorized?: boolean;
}

let accessTokenProvider: () => string | null = () => null;
let refreshAccessToken: (() => Promise<string | null>) | null = null;

/**
 * Wires authentication into the transport layer without importing feature code.
 * The auth feature calls this once during app bootstrap.
 */
export function configureApiAuth(options: {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
}): void {
  accessTokenProvider = options.getAccessToken;
  refreshAccessToken = options.refreshAccessToken;
}

async function send(
  url: string,
  options: RequestOptions,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };

  if (options.body !== undefined && !options.form) {
    headers["Content-Type"] = "application/json";
  }

  if (options.auth !== false && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    return await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.form
        ? options.form
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if ((error as { name?: string } | null)?.name === "AbortError") {
      throw error;
    }
    // The host may be suspended; wake it behind the loading overlay while the
    // caller shows its normal error/retry state.
    void requestServerWake();
    throw new HttpError(
      "Unable to reach EcoNews. Check your connection and try again.",
      0,
      "NETWORK_ERROR",
    );
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const failure = payload as ApiFailure | null;
    throw new HttpError(
      failure?.error?.message ?? `Request failed (${response.status})`,
      response.status,
      failure?.error?.code ?? "HTTP_ERROR",
    );
  }

  return (payload as { data: T }).data;
}

/** Centralized base URL, auth headers, retry, JSON parsing, and error normalization. */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = new URL(`${env.apiUrl}${path}`);

  Object.entries(options.query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const requestUrl = url.toString();
  const canUseToken = options.auth !== false;
  let response = await send(
    requestUrl,
    options,
    canUseToken ? accessTokenProvider() : null,
  );

  // A gateway error from a sleeping host is not an application failure; start
  // waking it so the next attempt succeeds.
  if (response.status === 502) {
    void requestServerWake();
  }

  if (
    response.status === 401 &&
    canUseToken &&
    options.retryOnUnauthorized !== false &&
    refreshAccessToken
  ) {
    let refreshedToken: string | null = null;

    try {
      refreshedToken = await refreshAccessToken();
    } catch {
      refreshedToken = null;
    }

    if (refreshedToken) {
      response = await send(requestUrl, options, refreshedToken);
    }
  }

  return parseResponse<T>(response);
}
