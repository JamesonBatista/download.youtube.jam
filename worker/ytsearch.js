// Busca direta no YouTube (sem a API oficial). Usado quando a cota da API acaba.
const ENDPOINT = 'https://www.youtube.com/youtubei/v1/search?prettyPrint=false';
const VIDEOS_ONLY = 'EgIQAQ%3D%3D';

const text = (o) => o?.simpleText ?? o?.runs?.map((r) => r.text).join('') ?? '';

export function parseInnertube(json) {
  const sections = json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ?? [];
  return sections
    .flatMap((s) => s?.itemSectionRenderer?.contents ?? [])
    .map((i) => i?.videoRenderer)
    .filter((v) => v?.videoId)
    .map((v) => ({
      id: v.videoId,
      title: text(v.title),
      channel: text(v.ownerText) || text(v.longBylineText),
      thumb: v.thumbnail?.thumbnails?.[0]?.url ?? '',
      publishedAt: text(v.publishedTimeText),
      duration: text(v.lengthText),
      views: text(v.viewCountText),
    }));
}

export async function innertubeSearch(query, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'accept-language': 'pt-BR' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'pt-BR', gl: 'BR' } },
      query,
      params: VIDEOS_ONLY,
    }),
  });
  if (!res.ok) throw new Error(`YouTube respondeu ${res.status}`);
  return parseInnertube(await res.json());
}
