const ENDPOINT = 'https://www.googleapis.com/youtube/v3/search';

export function buildSearchUrl(query, key, { maxResults = 12 } = {}) {
  const p = new URLSearchParams({
    part: 'snippet', type: 'video', maxResults: String(maxResults), q: query, key,
  });
  return `${ENDPOINT}?${p}`;
}

function decode(s = '') {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

export function parseResults(json) {
  return (json?.items ?? [])
    .filter((i) => i?.id?.videoId)
    .map((i) => ({
      id: i.id.videoId,
      title: decode(i.snippet?.title),
      channel: decode(i.snippet?.channelTitle),
      thumb: i.snippet?.thumbnails?.medium?.url ?? i.snippet?.thumbnails?.default?.url ?? '',
      publishedAt: i.snippet?.publishedAt ?? '',
    }));
}

export async function searchVideos(query, { key, maxResults, fetchImpl = fetch } = {}) {
  const q = (query ?? '').trim();
  if (!q) return [];
  const res = await fetchImpl(buildSearchUrl(q, key, { maxResults }));
  const json = await res.json();
  if (!res.ok) throw new Error(`YouTube API ${res.status}: ${json?.error?.message ?? 'erro desconhecido'}`);
  return parseResults(json);
}
