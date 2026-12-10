const VALID_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

const ID_RE = /^[a-zA-Z0-9_-]{11}$/;

export interface ParsedYouTubeUrl {
  videoId: string;
  canonicalUrl: string;
}

export function parseYouTubeUrl(rawInput: string): ParsedYouTubeUrl | null {
  const trimmed = rawInput.trim().replace(/^["']+|["']+$/g, '');
  if (!trimmed) return null;

  if (ID_RE.test(trimmed)) {
    return {
      videoId: trimmed,
      canonicalUrl: `https://www.youtube.com/watch?v=${trimmed}`,
    };
  }

  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) return null;
  if (!VALID_HOSTS.has(parsed.hostname.toLowerCase())) return null;

  const host = parsed.hostname.toLowerCase();
  const queryId = parsed.searchParams.get('v');
  if (queryId && ID_RE.test(queryId)) {
    return {
      videoId: queryId,
      canonicalUrl: `https://www.youtube.com/watch?v=${queryId}`,
    };
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' && parts[0] && ID_RE.test(parts[0])) {
    return {
      videoId: parts[0],
      canonicalUrl: `https://www.youtube.com/watch?v=${parts[0]}`,
    };
  }

  if (parts[0] && ['shorts', 'embed', 'live', 'v'].includes(parts[0]) && parts[1] && ID_RE.test(parts[1])) {
    return {
      videoId: parts[1],
      canonicalUrl: `https://www.youtube.com/watch?v=${parts[1]}`,
    };
  }

  return null;
}
