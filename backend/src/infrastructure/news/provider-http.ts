const USER_AGENT = 'EcoNewsBot/1.0 (+https://econews.app; news ingestion)';

export type FetchJsonImpl = typeof fetch;

/** Shared JSON fetch for provider adapters. URLs are never logged because keys travel in query strings. */
export async function fetchJson(
  url: URL,
  timeoutMs: number,
  fetchImpl: FetchJsonImpl = fetch,
): Promise<unknown> {
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'follow',
    credentials: 'omit',
    headers: { accept: 'application/json', 'user-agent': USER_AGENT },
  });

  if (!response.ok) {
    throw new Error(`Provider returned status ${response.status}.`);
  }

  return response.json();
}

export function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function nestedText(value: unknown, key: string): string | null {
  return text(record(value)?.[key]);
}

export function dateValue(value: unknown): Date | null {
  const raw = text(value);

  if (!raw) {
    return null;
  }

  const parsed = new Date(raw);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function clampLimit(requested: number, maximum: number): number {
  return Math.max(1, Math.min(requested, maximum));
}
