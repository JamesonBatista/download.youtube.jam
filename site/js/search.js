import { YT_FALLBACK_URL } from './config.js';
import { formatDuration, formatViews, normalizeViews } from './format.js';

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

const QUOTA_REASONS = ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded'];

// Cota diaria esgotada. Resposta real da API: HTTP 429 + rateLimitExceeded (versoes antigas usavam 403 + quotaExceeded).
export function isQuotaError(status, json) {
  if (status === 429) return true;
  return status === 403 && (json?.error?.errors ?? []).some((e) => QUOTA_REASONS.includes(e.reason));
}

async function fallbackSearch(q, fetchImpl, fallbackUrl) {
  const res = await fetchImpl(`${fallbackUrl}?${new URLSearchParams({ q })}`);
  if (!res.ok) throw new Error(`Busca de reserva ${res.status}`);
  return ((await res.json()).items ?? []).map((v) => ({ ...v, views: normalizeViews(v.views) }));
}

// Cache de buscas (24h por padrao) para poupar a cota diaria. `storage` = localStorage ou similar.
export function createCache(storage, { ttlMs = 24 * 60 * 60 * 1000, now = Date.now } = {}) {
  const k = (q) => `ytsearch:${q.trim().toLowerCase()}`;
  return {
    get(q) {
      try {
        const e = JSON.parse(storage.getItem(k(q)));
        return e && now() - e.t < ttlMs ? e.v : null;
      } catch { return null; }
    },
    set(q, v) { try { storage.setItem(k(q), JSON.stringify({ t: now(), v })); } catch { /* cheio/indisponivel */ } },
  };
}

export async function searchVideos(query, opts = {}) {
  const q = (query ?? '').trim();
  if (!q) return [];
  const hit = opts.cache?.get(q);
  if (hit) return hit;
  const results = await doSearch(q, opts);
  opts.cache?.set(q, results);
  return results;
}

// Duracao e visualizacoes: 1 chamada em lote (1 unidade de cota) para todos os videos da pagina.
async function addDetails(results, { key, fetchImpl }) {
  if (!results.length) return results;
  try {
    const params = new URLSearchParams({ part: 'contentDetails,statistics', id: results.map((r) => r.id).join(','), key });
    const res = await fetchImpl(`https://www.googleapis.com/youtube/v3/videos?${params}`);
    if (!res.ok) return results;
    const byId = new Map(((await res.json())?.items ?? []).map((i) => [i.id, i]));
    return results.map((r) => {
      const d = byId.get(r.id);
      return d ? { ...r, duration: formatDuration(d.contentDetails?.duration), views: formatViews(d.statistics?.viewCount) } : r;
    });
  } catch { return results; }
}

// preferReserve: tela inicial e categorias usam a busca gratuita (worker) primeiro e so completam
// duracao/visualizacoes na API (1 unidade); a busca da API (100 unidades) fica para o texto digitado.
async function doSearch(q, { key, maxResults, fetchImpl = fetch, fallbackUrl = YT_FALLBACK_URL, preferReserve = false } = {}) {
  if (preferReserve && fallbackUrl) {
    try {
      const reserve = await fallbackSearch(q, fetchImpl, fallbackUrl);
      if (reserve.length) return addDetails(reserve, { key, fetchImpl });
    } catch { /* reserva fora do ar: segue para a API */ }
  }
  const res = await fetchImpl(buildSearchUrl(q, key, { maxResults }));
  const json = await res.json();
  if (res.ok) return addDetails(parseResults(json), { key, fetchImpl });
  // Cota diaria esgotada: usa a busca de reserva sem o usuario perceber.
  if (isQuotaError(res.status, json) && fallbackUrl) return fallbackSearch(q, fetchImpl, fallbackUrl);
  throw new Error(`YouTube API ${res.status}: ${json?.error?.message ?? 'erro desconhecido'}`);
}

// Titulo e canal de um video (1 unidade de cota). Usado ao abrir um link direto do player.
export async function getVideoInfo(id, { key, fetchImpl = fetch } = {}) {
  if (!/^[\w-]{11}$/.test(id ?? '')) return null;
  try {
    const res = await fetchImpl(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: 'snippet,contentDetails,statistics', id, key })}`);
    if (!res.ok) return null;
    const item = (await res.json())?.items?.[0];
    const sn = item?.snippet;
    return sn ? {
      id, title: decode(sn.title), channel: decode(sn.channelTitle), publishedAt: sn.publishedAt ?? '',
      duration: formatDuration(item.contentDetails?.duration), views: formatViews(item.statistics?.viewCount),
    } : null;
  } catch { return null; }
}
