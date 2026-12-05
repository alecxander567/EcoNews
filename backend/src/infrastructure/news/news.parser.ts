const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function codePointToString(code: number): string | null {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) {
    return null;
  }

  try {
    return String.fromCodePoint(code);
  } catch {
    return null;
  }
}

/** Decodes the XML entities that appear in feed payloads. Unknown entities are kept. */
export function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    const name = entity.toLowerCase();

    if (name.startsWith('#x')) {
      return codePointToString(Number.parseInt(name.slice(2), 16)) ?? match;
    }

    if (name.startsWith('#')) {
      return codePointToString(Number.parseInt(name.slice(1), 10)) ?? match;
    }

    return NAMED_ENTITIES[name] ?? match;
  });
}

function unwrapCdata(value: string): string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

/** Converts HTML-ish provider text into a short plain-text value. */
export function stripMarkup(value: string): string {
  return decodeXmlEntities(unwrapCdata(value).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function readTag(block: string, tags: string[]): string | null {
  for (const tag of tags) {
    const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(block);

    if (match) {
      return match[1];
    }
  }

  return null;
}

function readAttribute(block: string, tags: string[], attribute: string): string | null {
  for (const tag of tags) {
    const match = new RegExp(`<${tag}\\b[^>]*\\b${attribute}=["']([^"']+)["']`, 'i').exec(block);

    if (match) {
      return match[1];
    }
  }

  return null;
}

function firstImageUrl(block: string, content: string | null): string | null {
  const candidates = [
    readAttribute(block, ['media:content', 'media:thumbnail', 'enclosure'], 'url'),
    readAttribute(content ?? '', ['img'], 'src'),
  ];

  for (const candidate of candidates) {
    if (!candidate) {
      continue;
    }

    const decoded = decodeXmlEntities(candidate).trim();

    if (/^https?:\/\//i.test(decoded)) {
      return decoded;
    }
  }

  return null;
}

function parseDate(value: string | null): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(stripMarkup(value));

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export interface ParsedFeedItem {
  title: string;
  link: string;
  summary: string | null;
  contentExcerpt: string | null;
  imageUrl: string | null;
  publisherName: string | null;
  publishedAt: Date | null;
  externalId: string | null;
}

function parseBlock(block: string, fallbackPublisher: string | null): ParsedFeedItem {
  const link =
    readAttribute(block, ['link'], 'href') ??
    (readTag(block, ['link']) ? stripMarkup(readTag(block, ['link']) ?? '') : null);

  const content = readTag(block, ['content:encoded', 'content']);
  const summary = readTag(block, ['description', 'summary']);

  return {
    title: stripMarkup(readTag(block, ['title']) ?? ''),
    link: link ? decodeXmlEntities(link).trim() : '',
    summary: summary ? stripMarkup(summary) || null : null,
    contentExcerpt: content ? stripMarkup(content) || null : null,
    imageUrl: firstImageUrl(block, content),
    publisherName: stripMarkup(readTag(block, ['source']) ?? '') || fallbackPublisher,
    publishedAt: parseDate(readTag(block, ['pubDate', 'published', 'updated', 'dc:date'])),
    externalId: stripMarkup(readTag(block, ['guid', 'id']) ?? '') || null,
  };
}

/**
 * Parses RSS 2.0 and Atom documents without a third-party dependency. Unknown
 * or malformed items are returned with empty required fields so the ingestion
 * service can count and skip them instead of failing the whole feed.
 */
export function parseFeedItems(xml: string, sourceName: string | null = null): ParsedFeedItem[] {
  const blocks = [
    ...xml.matchAll(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi),
    ...xml.matchAll(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi),
  ].map((match) => match[0]);

  return blocks.map((block) => parseBlock(block, sourceName));
}

const OG_PROPERTY_PATTERN = /<meta\b[^>]*>/gi;

function readMetaContent(html: string, key: string, attribute: 'property' | 'name'): string | null {
  for (const tag of html.match(OG_PROPERTY_PATTERN) ?? []) {
    const keyMatch = new RegExp(`\\b${attribute}=["']${key}["']`, 'i').exec(tag);

    if (!keyMatch) {
      continue;
    }

    const contentMatch = /\bcontent=["']([\s\S]*?)["']/i.exec(tag);

    if (contentMatch) {
      return decodeXmlEntities(contentMatch[1]).trim() || null;
    }
  }

  return null;
}

function absoluteUrl(value: string | null, base: URL): string | null {
  if (!value) {
    return null;
  }

  try {
    const resolved = new URL(value, base);
    return resolved.protocol === 'http:' || resolved.protocol === 'https:'
      ? resolved.toString()
      : null;
  } catch {
    return null;
  }
}

function truncate(value: string | null, max: number): string | null {
  if (!value) {
    return null;
  }

  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

export interface UrlPreviewMetadata {
  title: string | null;
  summary: string | null;
  imageUrl: string | null;
  publisherName: string | null;
}

/** Extracts Open Graph / HTML metadata from a fetched article page. */
export function extractUrlPreviewMetadata(html: string, pageUrl: URL): UrlPreviewMetadata {
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? null;
  const title =
    readMetaContent(html, 'og:title', 'property') ??
    truncate(stripMarkup(titleTag ?? '') || null, 500);

  const summary = truncate(
    readMetaContent(html, 'og:description', 'property') ??
      readMetaContent(html, 'description', 'name') ??
      readMetaContent(html, 'twitter:description', 'name'),
    2000,
  );

  const imageUrl = absoluteUrl(
    readMetaContent(html, 'og:image', 'property') ?? readMetaContent(html, 'twitter:image', 'name'),
    pageUrl,
  );

  const publisherName = truncate(
    readMetaContent(html, 'og:site_name', 'property') ?? pageUrl.hostname.replace(/^www\./, ''),
    200,
  );

  return { title, summary, imageUrl, publisherName };
}
