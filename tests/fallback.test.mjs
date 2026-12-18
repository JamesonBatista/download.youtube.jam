import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { parseInnertube, innertubeSearch } = await import('../worker/ytsearch.js');
const { handle } = await import('../worker/handler.js');
const { searchVideos, isQuotaError } = await import('../site/js/search.js');
const SAMPLE = JSON.parse(readFileSync('tests/fixtures/innertube-sample.json', 'utf8'));

test('parseInnertube extrai so videos no mesmo formato da API oficial', () => {
  const r = parseInnertube(SAMPLE);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0], { id: 'fTKqtvXjkvo', title: 'Top Hits & Mais', channel: 'Revive Music',
    thumb: 'https://i.ytimg.com/vi/fTKqtvXjkvo/hq720.jpg', publishedAt: 'há 1 ano',
    duration: '2:29:42', views: '69 mil visualizações' });
  assert.equal(r[1].title, 'Parte dois');
  assert.equal(r[1].thumb, 'a');
});

test('parseInnertube tolera resposta vazia ou estranha', () => {
  assert.deepEqual(parseInnertube({}), []);
  assert.deepEqual(parseInnertube(null), []);
});

test('innertubeSearch faz POST no YouTube e devolve resultados', async () => {
  let call;
  const fetchImpl = async (url, opts) => { call = { url, body: JSON.parse(opts.body) };
    return { ok: true, json: async () => SAMPLE }; };
  const r = await innertubeSearch('rock', { fetchImpl });
  assert.match(call.url, /youtube\.com\/youtubei\/v1\/search/);
  assert.equal(call.body.query, 'rock');
  assert.equal(r.length, 2);
});

test('handler: OPTIONS, sem q, origem proibida e sucesso', async () => {
  const ok = 'https://yout-download-jam.web.app';
  const fetchImpl = async () => ({ ok: true, json: async () => SAMPLE });
  assert.equal((await handle({ method: 'OPTIONS', origin: ok }, fetchImpl)).status, 204);
  assert.equal((await handle({ method: 'GET', origin: ok, q: '' }, fetchImpl)).status, 400);
  assert.equal((await handle({ method: 'GET', origin: 'https://evil.com', q: 'x' }, fetchImpl)).status, 403);
  assert.equal((await handle({ method: 'GET', origin: ok, q: 'x'.repeat(300) }, fetchImpl)).status, 400);
  const r = await handle({ method: 'GET', origin: ok, q: 'rock' }, fetchImpl);
  assert.equal(r.status, 200);
  assert.equal(r.headers['Access-Control-Allow-Origin'], ok);
  assert.equal(r.body.items.length, 2);
});

test('isQuotaError reconhece cota esgotada da API', () => {
  assert.equal(isQuotaError(403, { error: { errors: [{ reason: 'quotaExceeded' }] } }), true);
  assert.equal(isQuotaError(403, { error: { errors: [{ reason: 'dailyLimitExceeded' }] } }), true);
  assert.equal(isQuotaError(403, { error: { message: 'referer blocked' } }), false);
  assert.equal(isQuotaError(200, {}), false);
});

// Resposta REAL da API quando a cota diaria acaba (observada em 2026-12-18): HTTP 429 + rateLimitExceeded.
const realQuota429 = { error: { code: 429, message: "Quota exceeded for quota metric 'Search Queries' and limit 'Search Queries per day' of service 'youtube.googleapis.com'", errors: [{ reason: 'rateLimitExceeded', domain: 'usageLimits' }] } };

test('isQuotaError reconhece a resposta real de cota esgotada (429 rateLimitExceeded)', () => {
  assert.equal(isQuotaError(429, realQuota429), true);
  assert.equal(isQuotaError(429, {}), true);
  assert.equal(isQuotaError(400, realQuota429), false);
  assert.equal(isQuotaError(403, { error: { message: 'referer blocked', errors: [{ reason: 'forbidden' }] } }), false);
});

test('searchVideos: resposta real 429 da cota cai no fallback', async () => {
  const calls = [];
  const fetchImpl = async (url) => { calls.push(url);
    return url.includes('googleapis.com') ? { ok: false, status: 429, json: async () => realQuota429 } : { ok: true, json: async () => ({ items: parseInnertube(SAMPLE) }) }; };
  const r = await searchVideos('rock', { key: 'K', fetchImpl, fallbackUrl: 'https://fn.example/ytSearch' });
  assert.equal(r.length, 2);
  assert.equal(calls.length, 2);
});

const quotaRes = { ok: false, status: 403, json: async () => ({ error: { message: 'cota', errors: [{ reason: 'quotaExceeded' }] } }) };

test('searchVideos: cota esgotada cai no fallback sem erro para o usuario', async () => {
  const calls = [];
  const fetchImpl = async (url) => { calls.push(url);
    return url.includes('googleapis.com') ? quotaRes : { ok: true, json: async () => ({ items: parseInnertube(SAMPLE) }) }; };
  const r = await searchVideos('rock', { key: 'K', fetchImpl, fallbackUrl: 'https://fn.example/ytSearch' });
  assert.equal(r.length, 2);
  assert.equal(r[0].id, 'fTKqtvXjkvo');
  assert.equal(calls.length, 2);
  assert.match(calls[1], /^https:\/\/fn\.example\/ytSearch\?q=rock/);
});

test('searchVideos: outros erros (nao cota) continuam sendo erro', async () => {
  const fetchImpl = async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'ruim' } }) });
  await assert.rejects(() => searchVideos('x', { key: 'K', fetchImpl, fallbackUrl: 'https://fn.example' }), /400/);
});

test('searchVideos: se o fallback tambem falhar, o erro e propagado', async () => {
  const fetchImpl = async (url) => url.includes('googleapis.com') ? quotaRes : { ok: false, status: 500, json: async () => ({}) };
  await assert.rejects(() => searchVideos('x', { key: 'K', fetchImpl, fallbackUrl: 'https://fn.example' }), /500/);
});

test('CHAMADA REAL: busca direta no YouTube (sem API) devolve videos', async () => {
  const r = await innertubeSearch('musica');
  assert.ok(r.length > 0);
  assert.match(r[0].id, /^[\w-]{11}$/);
  assert.ok(r[0].title && r[0].channel && r[0].thumb);
});
