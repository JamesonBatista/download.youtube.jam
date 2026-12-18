import { test } from 'node:test';
import assert from 'node:assert/strict';

const { buildSearchUrl, parseResults, searchVideos } = await import('../site/js/search.js');
const { YT_API_KEY } = await import('../site/js/config.js');

const FAKE = {
  items: [
    { id: { kind: 'youtube#video', videoId: 'abc123' },
      snippet: { title: 'Titulo &amp; Cia', channelTitle: 'Canal X', publishedAt: '2024-01-02T00:00:00Z',
        thumbnails: { medium: { url: 'https://i.ytimg.com/vi/abc123/mqdefault.jpg' } } } },
    { id: { kind: 'youtube#channel', channelId: 'zzz' }, snippet: { title: 'Canal, ignorar' } },
  ],
};

test('buildSearchUrl monta a URL da API com query codificada', () => {
  const u = new URL(buildSearchUrl('musica & rock', 'KEY', { maxResults: 5 }));
  assert.equal(u.origin + u.pathname, 'https://www.googleapis.com/youtube/v3/search');
  assert.equal(u.searchParams.get('q'), 'musica & rock');
  assert.equal(u.searchParams.get('type'), 'video');
  assert.equal(u.searchParams.get('maxResults'), '5');
  assert.equal(u.searchParams.get('key'), 'KEY');
});

test('parseResults traz so videos e decodifica o titulo', () => {
  const r = parseResults(FAKE);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0], {
    id: 'abc123', title: 'Titulo & Cia', channel: 'Canal X',
    thumb: 'https://i.ytimg.com/vi/abc123/mqdefault.jpg', publishedAt: '2024-01-02T00:00:00Z',
  });
});

test('parseResults tolera resposta vazia', () => {
  assert.deepEqual(parseResults({}), []);
});

test('searchVideos com fetch simulado devolve resultados', async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => FAKE });
  const r = await searchVideos('algo', { key: 'K', fetchImpl });
  assert.equal(r[0].id, 'abc123');
});

test('searchVideos com texto vazio nao chama a API', async () => {
  const fetchImpl = async () => { throw new Error('nao deveria chamar'); };
  assert.deepEqual(await searchVideos('   ', { key: 'K', fetchImpl }), []);
});

test('searchVideos lanca erro com a mensagem da API', async () => {
  const fetchImpl = async () => ({ ok: false, status: 403, json: async () => ({ error: { message: 'cota' } }) });
  await assert.rejects(() => searchVideos('x', { key: 'K', fetchImpl }), /403.*cota/);
});

test('CHAMADA REAL: busca videos de verdade (pela API ou, se a cota acabou, pela reserva)', async () => {
  const r = await searchVideos('musica', {
    key: YT_API_KEY, maxResults: 3,
    // a chave e restrita por dominio: simula o site publicado
    fetchImpl: (url) => fetch(url, { headers: { Referer: 'https://yout-download-jam.web.app/', Origin: 'https://yout-download-jam.web.app' } }),
  });
  assert.ok(r.length > 0, 'a API deve devolver videos');
  assert.match(r[0].id, /^[\w-]{11}$/);
  assert.ok(r[0].title.length > 0);
});
