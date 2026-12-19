export interface ParsedProductMedia {
  isVideo: boolean;
  src: string;
  poster?: string;
}

const BARE_WIX_VIDEO_STATIC_RE =
  /^https:\/\/static\.wixstatic\.com\/media\/([a-f0-9]+_[a-f0-9]{32})$/i;
const WIX_VIDEO_PROTOCOL_RE = /^wix:video:\/\/v1\/([^/]+)/i;
const WIX_VIDEO_CDN_ID_RE =
  /^https:\/\/video\.wixstatic\.com\/video\/([a-f0-9]+_[a-f0-9]{32})\//i;
const VIDEO_FILE_EXT_RE = /\.(mp4|webm|mov|m4v)(?:$|\?)/i;

function extractPosterFromHash(hash: string): string | undefined {
  if (!hash) return undefined;
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  for (const part of clean.split('&')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 'poster' && val) {
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return undefined;
}

function inferWixVideoPoster(url: string): string | undefined {
  const match = url.match(WIX_VIDEO_CDN_ID_RE);
  if (match?.[1]) {
    return `https://static.wixstatic.com/media/${match[1]}f000.jpg`;
  }
  return undefined;
}

/**
 * Parses a product `media` entry into a normalized image or playable MP4 video
 * with an optional JPEG poster frame.
 */
export function parseProductMediaItem(rawUrl: string): ParsedProductMedia {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { isVideo: false, src: '' };
  }

  const hashIdx = trimmed.indexOf('#');
  const base = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx);
  const hash = hashIdx === -1 ? '' : trimmed.slice(hashIdx + 1);
  const hashPoster = extractPosterFromHash(hash);

  const wixProtoMatch = base.match(WIX_VIDEO_PROTOCOL_RE);
  if (wixProtoMatch?.[1]) {
    const videoId = wixProtoMatch[1];
    return {
      isVideo: true,
      src: `https://video.wixstatic.com/video/${videoId}/480p/mp4/file.mp4`,
      poster: hashPoster || `https://static.wixstatic.com/media/${videoId}f000.jpg`
    };
  }

  const bareVideoMatch = base.match(BARE_WIX_VIDEO_STATIC_RE);
  if (bareVideoMatch?.[1]) {
    const videoId = bareVideoMatch[1];
    return {
      isVideo: true,
      src: `https://video.wixstatic.com/video/${videoId}/480p/mp4/file.mp4`,
      poster: hashPoster || `https://static.wixstatic.com/media/${videoId}f000.jpg`
    };
  }

  if (
    base.includes('video.wixstatic.com/') ||
    VIDEO_FILE_EXT_RE.test(base)
  ) {
    return {
      isVideo: true,
      src: base,
      poster: hashPoster || inferWixVideoPoster(base)
    };
  }

  return {
    isVideo: false,
    src: base
  };
}

/**
 * Returns the first static image URL in `media` (or a video's JPEG poster frame
 * when a product only has video media), falling back to `fallback`.
 */
export function getPrimaryProductImage(
  media: string[] | undefined,
  fallback = ''
): string {
  if (!Array.isArray(media) || media.length === 0) {
    return fallback;
  }

  let firstVideoPoster = '';
  for (const raw of media) {
    const parsed = parseProductMediaItem(raw);
    if (!parsed.src) continue;
    if (!parsed.isVideo) {
      return parsed.src;
    }
    if (!firstVideoPoster && parsed.poster) {
      firstVideoPoster = parsed.poster;
    }
  }

  return firstVideoPoster || fallback;
}

/**
 * Returns all valid static image URLs for a product (converting any video entry
 * to its JPEG poster frame) for SEO JSON-LD, Merchant Feeds, and Image Sitemaps.
 */
export function getProductImageUrls(media: string[] | undefined): string[] {
  if (!Array.isArray(media) || media.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const images: string[] = [];

  for (const raw of media) {
    const parsed = parseProductMediaItem(raw);
    const candidate = parsed.isVideo ? parsed.poster || '' : parsed.src;
    if (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      images.push(candidate);
    }
  }

  return images;
}
