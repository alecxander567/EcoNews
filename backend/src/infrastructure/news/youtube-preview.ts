import type { UrlPreviewMetadata } from './news.parser';

const YOUTUBE_HOST = 'youtube.com';
const SHORT_HOST = 'youtu.be';
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;

function baseHostname(url: URL): string {
  return url.hostname
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(/^(www|m|music)\./, '');
}

/**
 * Extracts the video id from a YouTube watch, short, embed, live, or youtu.be
 * URL. Returns null for any other URL, including non-video YouTube pages.
 */
export function youtubeVideoId(url: URL): string | null {
  const host = baseHostname(url);

  if (host === SHORT_HOST) {
    const [candidate] = url.pathname.split('/').filter(Boolean);
    return candidate && VIDEO_ID_PATTERN.test(candidate) ? candidate : null;
  }

  if (host !== YOUTUBE_HOST) {
    return null;
  }

  if (url.pathname === '/watch') {
    const candidate = url.searchParams.get('v');
    return candidate && VIDEO_ID_PATTERN.test(candidate) ? candidate : null;
  }

  const match = /^\/(?:shorts|embed|live)\/([^/?#]+)/.exec(url.pathname);
  const candidate = match?.[1];

  return candidate && VIDEO_ID_PATTERN.test(candidate) ? candidate : null;
}

/** Builds the keyless oEmbed endpoint for a video id. */
export function youtubeOEmbedUrl(videoId: string): string {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  return `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
}

/** Maps a YouTube oEmbed payload to the preview metadata shape. */
export function parseYouTubeOEmbed(payload: unknown): UrlPreviewMetadata | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const title = typeof record.title === 'string' ? record.title : null;
  const publisherName =
    typeof record.author_name === 'string' && record.author_name ? record.author_name : 'YouTube';

  let imageUrl: string | null = null;

  if (typeof record.thumbnail_url === 'string') {
    try {
      imageUrl = new URL(record.thumbnail_url, 'https://www.youtube.com').toString();
    } catch {
      imageUrl = null;
    }
  }

  if (!title && !imageUrl) {
    return null;
  }

  // oEmbed has no description; the caller fills it from the watch page if possible.
  return { title, summary: null, imageUrl, publisherName };
}
