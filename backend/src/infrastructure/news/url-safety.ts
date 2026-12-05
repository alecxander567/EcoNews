import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export type UrlSafetyErrorCode =
  | 'INVALID_URL'
  | 'UNSUPPORTED_PROTOCOL'
  | 'CREDENTIALS_IN_URL'
  | 'BLOCKED_HOST'
  | 'BLOCKED_ADDRESS'
  | 'ADDRESS_RESOLUTION_FAILED';

export class UrlSafetyError extends Error {
  constructor(
    readonly code: UrlSafetyErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'UrlSafetyError';
  }
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata',
  'metadata.google.internal',
  'instance-data',
]);

const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.home.arpa',
  '.invalid',
  '.localdomain',
];

/** IPv4 and IPv6 ranges that are never valid destinations for external fetches. */
export function isBlockedIpAddress(address: string): boolean {
  const version = isIP(address);

  if (version === 4) {
    const octets = address.split('.').map((part) => Number.parseInt(part, 10));

    if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0)) {
      return true;
    }

    const [first, second, third] = octets;

    return (
      first === 0 || // "this" network
      first === 10 || // private
      first === 127 || // loopback
      (first === 100 && second >= 64 && second <= 127) || // carrier-grade NAT
      (first === 169 && second === 254) || // link-local, cloud metadata
      (first === 172 && second >= 16 && second <= 31) || // private
      (first === 192 && second === 168) || // private
      (first === 192 && second === 0 && (third === 0 || third === 2)) || // reserved, TEST-NET-1
      (first === 192 && second === 88 && third === 99) || // 6to4 relay anycast
      (first === 198 && (second === 18 || second === 19)) || // benchmarking
      (first === 198 && second === 51 && third === 100) || // TEST-NET-2
      (first === 203 && second === 0 && third === 113) || // TEST-NET-3
      first >= 224 // multicast and reserved
    );
  }

  if (version === 6) {
    const normalized = address.toLowerCase();

    if (normalized === '::' || normalized === '::1') {
      return true;
    }

    if (normalized.startsWith('::ffff:')) {
      return isBlockedIpAddress(normalized.slice('::ffff:'.length));
    }

    return (
      normalized.startsWith('fe80') || // link-local
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') || // unique local
      normalized.startsWith('ff') || // multicast
      normalized.startsWith('2001:db8') // documentation
    );
  }

  return true;
}

function hostnameWithoutBrackets(hostname: string): string {
  return hostname.replace(/^\[/, '').replace(/\]$/, '');
}

/** Synchronous checks that need no network access. */
export function assertSafeHttpUrl(input: URL): void {
  if (input.protocol !== 'http:' && input.protocol !== 'https:') {
    throw new UrlSafetyError('UNSUPPORTED_PROTOCOL', 'Only HTTP and HTTPS URLs are supported.');
  }

  if (input.username || input.password) {
    throw new UrlSafetyError(
      'CREDENTIALS_IN_URL',
      'URLs with embedded credentials are not allowed.',
    );
  }

  const hostname = hostnameWithoutBrackets(input.hostname.toLowerCase()).replace(/\.$/, '');

  if (!hostname) {
    throw new UrlSafetyError('INVALID_URL', 'The URL must include a host.');
  }

  if (isIP(hostname)) {
    if (isBlockedIpAddress(hostname)) {
      throw new UrlSafetyError(
        'BLOCKED_ADDRESS',
        'Private or reserved network addresses are not allowed.',
      );
    }
    return;
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    BLOCKED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    throw new UrlSafetyError('BLOCKED_HOST', 'Local hostnames are not allowed.');
  }

  if (!hostname.includes('.')) {
    throw new UrlSafetyError('BLOCKED_HOST', 'The URL must use a public hostname.');
  }
}

export type HostAddressResolver = (hostname: string) => Promise<string[]>;

async function defaultResolveHost(hostname: string): Promise<string[]> {
  const addresses = await lookup(hostname, { all: true, verbatim: true });
  return addresses.map((entry) => entry.address);
}

let resolveHostAddresses: HostAddressResolver = defaultResolveHost;

/** Test seam so SSRF checks stay deterministic and offline. */
export function setHostAddressResolver(resolver: HostAddressResolver): void {
  resolveHostAddresses = resolver;
}

export function resetHostAddressResolver(): void {
  resolveHostAddresses = defaultResolveHost;
}

/**
 * Parses and validates an untrusted external URL. DNS results are checked too,
 * so a public hostname that resolves to a private address is rejected.
 */
export async function assertPublicHttpUrl(raw: string | URL): Promise<URL> {
  let url: URL;

  try {
    url = raw instanceof URL ? new URL(raw.toString()) : new URL(raw.trim());
  } catch {
    throw new UrlSafetyError('INVALID_URL', 'Enter a valid absolute HTTP or HTTPS URL.');
  }

  assertSafeHttpUrl(url);

  const hostname = hostnameWithoutBrackets(url.hostname.toLowerCase()).replace(/\.$/, '');

  if (isIP(hostname)) {
    return url;
  }

  let addresses: string[];

  try {
    addresses = await resolveHostAddresses(hostname);
  } catch {
    throw new UrlSafetyError('ADDRESS_RESOLUTION_FAILED', 'The URL host could not be resolved.');
  }

  if (addresses.length === 0) {
    throw new UrlSafetyError('ADDRESS_RESOLUTION_FAILED', 'The URL host could not be resolved.');
  }

  if (addresses.some((address) => isBlockedIpAddress(address))) {
    throw new UrlSafetyError(
      'BLOCKED_ADDRESS',
      'The URL resolves to a private or reserved address.',
    );
  }

  return url;
}
