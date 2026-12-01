import { env } from '../../config/env';
import type { ApiFailure } from './types';

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  query?: Record<string, string | number | undefined>;
}

/** Centralized base URL, headers, JSON parsing and error normalization. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${env.apiUrl}${path}`);

  Object.entries(options.query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if ((error as { name?: string } | null)?.name === 'AbortError') {
      throw error;
    }
    throw new HttpError('Unable to reach EcoNews. Check your connection and try again.', 0, 'NETWORK_ERROR');
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const failure = payload as ApiFailure | null;
    throw new HttpError(
      failure?.error?.message ?? `Request failed (${response.status})`,
      response.status,
      failure?.error?.code ?? 'HTTP_ERROR',
    );
  }

  return (payload as { data: T }).data;
}
