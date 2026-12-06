export interface VideoEmbedInfo {
  provider: 'youtube' | 'vimeo';
  videoId: string;
  embedUrl: string;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_REGEX = /^\d{6,12}$/;

/**
 * Parse a user-provided project demo video URL into a strictly whitelisted
 * YouTube or Vimeo embed URL. Rejects arbitrary hosts and non-HTTP(S) schemes.
 */
export function parseVideoEmbedUrl(rawUrl: string | null | undefined): VideoEmbedInfo | null {
  if (!rawUrl || !rawUrl.trim()) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube short link: https://youtu.be/<id>
  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    if (!YOUTUBE_ID_REGEX.test(id)) {
      return null;
    }
    return {
      provider: 'youtube',
      videoId: id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
    };
  }

  // Standard YouTube hosts
  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    let id = parsed.searchParams.get('v') ?? '';
    if (!id) {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live') {
        id = segments[1] ?? '';
      }
    }
    if (!YOUTUBE_ID_REGEX.test(id)) {
      return null;
    }
    return {
      provider: 'youtube',
      videoId: id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
    };
  }

  // Vimeo hosts
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    const id = host === 'player.vimeo.com' && segments[0] === 'video' ? (segments[1] ?? '') : (segments[0] ?? '');
    if (!VIMEO_ID_REGEX.test(id)) {
      return null;
    }
    return {
      provider: 'vimeo',
      videoId: id,
      embedUrl: `https://player.vimeo.com/video/${id}`,
    };
  }

  return null;
}
