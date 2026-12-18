import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const SAMPLE = JSON.parse(readFileSync('tests/fixtures/innertube-sample.json', 'utf8'));
const { default: worker } = await import('../worker/index.js');
const { createCache, searchVideos } = await import('../site/js/search.js');

test('worker (Cloudflare) responde a busca com CORS para o dominio do app', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => SAMPLE });
  try {
    const req = new Request('https://x.workers.dev/?q=rock', { headers: { Origin: 'https://yout-download-jam.web.app' } });
    const res = await worker.fetch(req);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://yout-download-jam.web.app');
    assert.equal((await res.json()).items.length, 2);
    const bad = await worker.fetch(new Request('https://x.workers.dev/?q=rock', { headers: { Origin: 'https://evil.com' } }));
    assert.equal(bad.status, 403);
    const pre = await worker.fetch(new Request('https://x.workers.dev/', { method: 'OPTIONS', headers: { Origin: 'https://yout-download-jam.web.app' } }));
    assert.equal(pre.status, 204);
  } finally { globalThis.fetch = orig; }
});

test('projeto 100% gratis: wrangler + workflow Cloudflare, sem Cloud Functions', () => {
  assert.ok(existsSync('worker/wrangler.toml'));
  assert.ok(!existsSync('functions'));
  const y = readFileSync('.github/workflows/pages.yml', 'utf8');
  assert.match(y, /cloudflare\/wrangler-action@v3/);
  assert.match(y, /CLOUDFLARE_API_TOKEN/);
  assert.doesNotMatch(y, /--only functions/);
  assert.equal(JSON.parse(readFileSync('firebase.json', 'utf8')).functions, undefined);
});

function fakeStorage() { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; }
const okRes = { ok: true, json: async () => ({ items: [{ id: { videoId: 'abcdefghijk' }, snippet: { title: 'T', channelTitle: 'C' } }] }) };

test('cache: segunda busca igual nao chama a API (poupa cota)', async () => {
  let n = 0;
  const fetchImpl = async (u) => { if (u.includes('/search?')) n++; return okRes; };
  const cache = createCache(fakeStorage());
  const a = await searchVideos('Rock ', { key: 'K', fetchImpl, cache });
  const b = await searchVideos('rock', { key: 'K', fetchImpl, cache });
  assert.equal(n, 1);
  assert.deepEqual(a, b);
});

test('cache: expira apos o TTL e nao guarda erros', async () => {
  let n = 0, now = 1000;
  const fetchImpl = async (u) => { if (u.includes('/search?')) n++; return okRes; };
  const cache = createCache(fakeStorage(), { ttlMs: 500, now: () => now });
  await searchVideos('x', { key: 'K', fetchImpl, cache });
  now += 600;
  await searchVideos('x', { key: 'K', fetchImpl, cache });
  assert.equal(n, 2);
  const bad = async () => ({ ok: false, status: 400, json: async () => ({}) });
  const c2 = createCache(fakeStorage());
  await assert.rejects(() => searchVideos('y', { key: 'K', fetchImpl: bad, cache: c2, fallbackUrl: '' }));
  assert.equal(c2.get('y'), null);
});

test('config aponta a busca de reserva para o worker publicado', async () => {
  const { YT_FALLBACK_URL } = await import('../site/js/config.js');
  assert.equal(YT_FALLBACK_URL, 'https://yt-search.batistadado.workers.dev');
});

test('CHAMADA REAL: worker publicado devolve videos para o dominio do app', async () => {
  const { YT_FALLBACK_URL } = await import('../site/js/config.js');
  const res = await fetch(`${YT_FALLBACK_URL}/?q=musica`, { headers: { Origin: 'https://yout-download-jam.web.app' } });
  assert.equal(res.status, 200);
  const { items } = await res.json();
  assert.ok(items.length > 0);
  assert.match(items[0].id, /^[\w-]{11}$/);
});
