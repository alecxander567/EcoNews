import { createHash } from 'node:crypto';

const TRACKING_PARAM_PREFIXES = ['utm_'];
const TRACKING_PARAMS = new Set(['fbclid', 'gclid', 'mc_cid', 'mc_eid', 'ref']);

function isTrackingParam(name: string): boolean {
  const key = name.toLowerCase();
  return (
    TRACKING_PARAMS.has(key) || TRACKING_PARAM_PREFIXES.some((prefix) => key.startsWith(prefix))
  );
}

/**
 * Normalizes an external article URL for deduplication. Returns null when the
 * input is not a safe absolute HTTP(S) URL. This helper performs no network
 * access; URL preview fetching and SSRF protection belong to the ingestion phase.
 */
export function normalizeArticleUrl(raw: string): string | null {
  let url: URL;

  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }

  if (url.username || url.password) {
    return null;
  }

  url.hash = '';
  url.hostname = url.hostname.toLowerCase().replace(/\.$/, '');

  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }

  const retainedParams = [...url.searchParams.entries()]
    .filter(([name]) => !isTrackingParam(name))
    .sort(([leftKey, leftValue], [rightKey, rightValue]) => {
      const keyOrder = leftKey.localeCompare(rightKey);
      return keyOrder !== 0 ? keyOrder : leftValue.localeCompare(rightValue);
    });

  url.search = '';
  retainedParams.forEach(([name, value]) => url.searchParams.append(name, value));

  return url.toString();
}

export function hashArticleUrl(normalizedUrl: string): string {
  return createHash('sha256').update(normalizedUrl).digest('hex');
}
