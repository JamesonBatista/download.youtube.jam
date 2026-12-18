import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { searchVideos, getVideoInfo } = await import('../site/js/search.js');
const { initFirebase, firebaseConfig } = await import('../site/js/firebase.js');

const item = (id, extra = {}) => ({ id, title: 'T' + id, channel: 'C', thumb: '', publishedAt: 'há 1 ano', duration: '', views: '12.000 visualizações', ...extra });
const apiSearch = { ok: true, json: async () => ({ items: [{ id: { videoId: 'aaaaaaaaaaa' }, snippet: { title: 'A', channelTitle: 'C' } }] }) };
const details = { ok: true, json: async () => ({ items: [{ id: 'bbbbbbbbbbb', contentDetails: { duration: 'PT3M57S' }, statistics: { viewCount: '260475996' } }] }) };

test('preferReserve: usa a busca gratuita primeiro e NAO gasta os 100 da busca da API', async () => {
  const calls = [];
  const fetchImpl = async (u) => {
    calls.push(u);
    if (u.startsWith('https://fn.example')) return { ok: true, json: async () => ({ items: [item('bbbbbbbbbbb')] }) };
    if (u.includes('/videos?')) return details;
    return apiSearch;
  };
  const r = await searchVideos('culinaria', { key: 'K', fetchImpl, fallbackUrl: 'https://fn.example', preferReserve: true });
  assert.equal(r[0].id, 'bbbbbbbbbbb');
  assert.ok(!calls.some((u) => u.includes('/search?')), 'nao pode chamar search da API');
  assert.ok(calls.some((u) => u.includes('/videos?')), 'completa duracao/visualizacoes com 1 unidade');
  assert.equal(r[0].duration, '3:57');
  assert.equal(r[0].views, '260 mi de visualizações');
});

test('preferReserve: se a reserva falhar ou vier vazia, cai na API', async () => {
  const mk = (reserve) => async (u) => {
    if (u.startsWith('https://fn.example')) return reserve;
    if (u.includes('/videos?')) return { ok: false, status: 500, json: async () => ({}) };
    return apiSearch;
  };
  for (const reserve of [{ ok: false, status: 502, json: async () => ({}) }, { ok: true, json: async () => ({ items: [] }) }]) {
    const r = await searchVideos('x', { key: 'K', fetchImpl: mk(reserve), fallbackUrl: 'https://fn.example', preferReserve: true });
    assert.equal(r[0].id, 'aaaaaaaaaaa');
  }
  const boom = async (u) => { if (u.startsWith('https://fn.example')) throw new Error('rede'); return u.includes('/videos?') ? details : apiSearch; };
  assert.equal((await searchVideos('y', { key: 'K', fetchImpl: boom, fallbackUrl: 'https://fn.example', preferReserve: true }))[0].id, 'aaaaaaaaaaa');
});

test('sem preferReserve (texto digitado) a API continua em primeiro lugar', async () => {
  const calls = [];
  const fetchImpl = async (u) => { calls.push(u); return u.includes('/videos?') ? details : apiSearch; };
  await searchVideos('rock', { key: 'K', fetchImpl, fallbackUrl: 'https://fn.example' });
  assert.ok(calls[0].includes('/search?'));
  assert.ok(!calls.some((u) => u.startsWith('https://fn.example')));
});

test('app: tela inicial e categorias usam a reserva primeiro; texto digitado usa a API', () => {
  const a = readFileSync('site/js/app.js', 'utf8');
  assert.match(a, /preferReserve:\s*chip !== undefined/);
});

test('CHAMADA REAL (1 unidade de cota): a chave valida o dominio e devolve dados de um video', async (t) => {
  const withOrigin = (url) => fetch(url, { headers: { Referer: 'https://yout-download-jam.web.app/', Origin: 'https://yout-download-jam.web.app' } });
  const raw = await withOrigin('https://www.googleapis.com/youtube/v3/videos?part=snippet&id=dQw4w9WgXcQ&key=' + (await import('../site/js/config.js')).YT_API_KEY);
  if (raw.status === 429) return t.skip('cota diaria da API esgotada hoje (nao e falha do codigo)');
  const info = await getVideoInfo('dQw4w9WgXcQ', { key: (await import('../site/js/config.js')).YT_API_KEY, fetchImpl: withOrigin });
  assert.ok(info, 'a API deve devolver o video');
  assert.equal(info.id, 'dQw4w9WgXcQ');
  assert.ok(info.title.length > 0 && info.channel.length > 0);
});

test('Firebase: inicializa o SDK com a configuracao do projeto, sem login', async () => {
  assert.equal(firebaseConfig.projectId, 'yout-download-jam');
  assert.equal(firebaseConfig.authDomain, 'yout-download-jam.firebaseapp.com');
  let initWith, url;
  const importer = async (u) => { url = u; return { getApps: () => [], initializeApp: (c) => { initWith = c; return { name: '[DEFAULT]' }; } }; };
  const app = await initFirebase({ importer });
  assert.deepEqual(app, { name: '[DEFAULT]' });
  assert.deepEqual(initWith, firebaseConfig);
  assert.match(url, /^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-app\.js$/);
});

test('Firebase: reaproveita app existente e nunca derruba o site se o SDK falhar', async () => {
  const existing = { name: 'ja-existe' };
  assert.equal(await initFirebase({ importer: async () => ({ getApps: () => [existing], initializeApp: () => { throw new Error('nao deveria'); } }) }), existing);
  assert.equal(await initFirebase({ importer: async () => { throw new Error('offline'); } }), null);
  assert.equal(await initFirebase({ importer: async () => ({ getApps: () => [], initializeApp: () => { throw new Error('config ruim'); } }) }), null);
});

test('app.js inicializa o Firebase sem bloquear a tela e sem exigir login', () => {
  const a = readFileSync('site/js/app.js', 'utf8');
  assert.match(a, /initFirebase\(\)/);
  assert.doesNotMatch(a, /signIn|GoogleAuthProvider|getAuth/);
});
