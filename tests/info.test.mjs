import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { formatDuration, formatViews } = await import('../site/js/format.js');
const { renderCard } = await import('../site/js/ui.js');
const { renderWatch, renderRelated } = await import('../site/js/player.js');
const { searchVideos, getVideoInfo } = await import('../site/js/search.js');
const { parseInnertube } = await import('../worker/ytsearch.js');

test('formatDuration converte ISO 8601 do YouTube em mm:ss ou h:mm:ss', () => {
  assert.equal(formatDuration('PT4M13S'), '4:13');
  assert.equal(formatDuration('PT1H2M3S'), '1:02:03');
  assert.equal(formatDuration('PT45S'), '0:45');
  assert.equal(formatDuration('PT10M'), '10:00');
  assert.equal(formatDuration('PT2H'), '2:00:00');
  assert.equal(formatDuration('P1DT2H'), '26:00:00');
  for (const bad of ['', 'P0D', 'PT0S', null, undefined, 'abc']) assert.equal(formatDuration(bad), '', String(bad));
});

test('formatViews abrevia como o YouTube em portugues', () => {
  assert.equal(formatViews(0), '0 visualizações');
  assert.equal(formatViews(1), '1 visualização');
  assert.equal(formatViews(950), '950 visualizações');
  assert.equal(formatViews(1200), '1,2 mil visualizações');
  assert.equal(formatViews(12500), '12 mil visualizações');
  assert.equal(formatViews(1250000), '1,2 mi de visualizações');
  assert.equal(formatViews(69443147), '69 mi de visualizações');
  assert.equal(formatViews('350000'), '350 mil visualizações');
  assert.equal(formatViews(2300000000), '2,3 bi de visualizações');
  for (const bad of [undefined, null, '', 'x', -5, NaN]) assert.equal(formatViews(bad), '', String(bad));
});

const V = { id: 'FF6mFTPlKHE', title: 'T', channel: 'C', thumb: '', publishedAt: 'há 1 ano', duration: '3:45', views: '1,2 mi de visualizações' };

test('card mostra duracao na miniatura e visualizacoes + data', () => {
  const h = renderCard(V);
  assert.match(h, /<span class="dur">3:45<\/span>/);
  assert.match(h, /1,2 mi de visualizações • há 1 ano/);
});

test('card sem info continua valido (sem emblema vazio)', () => {
  const h = renderCard({ ...V, duration: '', views: '' });
  assert.doesNotMatch(h, /class="dur"/);
  assert.match(h, /há 1 ano/);
  assert.doesNotMatch(renderCard({ ...V, duration: undefined, views: undefined, publishedAt: '' }), /class="meta"/);
});

test('info e escapada (vem de fora)', () => {
  const h = renderCard({ ...V, duration: '<b>1</b>', views: '<i>x</i>' });
  assert.ok(!h.includes('<b>1</b>') && !h.includes('<i>x</i>'));
});

test('relacionados e player mostram duracao e visualizacoes', () => {
  const rel = renderRelated([V, { ...V, id: 'dQw4w9WgXcQ' }], 'FF6mFTPlKHE');
  assert.match(rel, /class="dur">3:45</);
  assert.match(rel, /1,2 mi de visualizações/);
  const w = renderWatch(V);
  assert.match(w, /class="wmeta"[^>]*>[^<]*1,2 mi de visualizações[^<]*há 1 ano[^<]*3:45/);
});

test('API: a busca traz duracao e visualizacoes com UMA chamada extra (videos.list em lote)', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.includes('/search?')) return { ok: true, json: async () => ({ items: [
      { id: { videoId: 'aaaaaaaaaaa' }, snippet: { title: 'A', channelTitle: 'C' } },
      { id: { videoId: 'bbbbbbbbbbb' }, snippet: { title: 'B', channelTitle: 'C' } }] }) };
    return { ok: true, json: async () => ({ items: [
      { id: 'aaaaaaaaaaa', contentDetails: { duration: 'PT4M13S' }, statistics: { viewCount: '1250000' } },
      { id: 'bbbbbbbbbbb', contentDetails: { duration: 'PT1H2M3S' }, statistics: {} }] }) };
  };
  const r = await searchVideos('x', { key: 'K', fetchImpl });
  assert.equal(calls.length, 2);
  assert.match(calls[1], /\/youtube\/v3\/videos\?/);
  assert.match(calls[1], /part=contentDetails%2Cstatistics/);
  assert.match(calls[1], /id=aaaaaaaaaaa%2Cbbbbbbbbbbb/);
  assert.equal(r[0].duration, '4:13');
  assert.equal(r[0].views, '1,2 mi de visualizações');
  assert.equal(r[1].duration, '1:02:03');
  assert.equal(r[1].views, '');
});

test('API: se a chamada de detalhes falhar, a busca segue sem info', async () => {
  const fetchImpl = async (url) => url.includes('/search?')
    ? { ok: true, json: async () => ({ items: [{ id: { videoId: 'aaaaaaaaaaa' }, snippet: { title: 'A', channelTitle: 'C' } }] }) }
    : { ok: false, status: 500, json: async () => ({}) };
  const r = await searchVideos('x', { key: 'K', fetchImpl });
  assert.equal(r.length, 1);
  assert.equal(r[0].id, 'aaaaaaaaaaa');
  const boom = async (url) => { if (url.includes('/videos?')) throw new Error('rede'); return fetchImpl(url); };
  assert.equal((await searchVideos('y', { key: 'K', fetchImpl: boom })).length, 1);
});

test('busca de reserva (YouTube direto) tambem traz duracao e visualizacoes', () => {
  const r = parseInnertube(JSON.parse(readFileSync('tests/fixtures/innertube-sample.json', 'utf8')));
  assert.equal(r[0].duration, '2:29:42');
  assert.equal(r[0].views, '69 mil visualizações');
  assert.equal(r[1].duration, '');
  assert.equal(r[1].views, '');
});

test('getVideoInfo (link direto do player) traz tambem duracao, visualizacoes e data', async () => {
  const ok = async () => ({ ok: true, json: async () => ({ items: [{ id: 'FF6mFTPlKHE',
    snippet: { title: 'A &amp; B', channelTitle: 'C', publishedAt: '2024-01-02T00:00:00Z' },
    contentDetails: { duration: 'PT3M45S' }, statistics: { viewCount: '1250000' } }] }) });
  assert.deepEqual(await getVideoInfo('FF6mFTPlKHE', { key: 'K', fetchImpl: ok }), {
    id: 'FF6mFTPlKHE', title: 'A & B', channel: 'C', publishedAt: '2024-01-02T00:00:00Z', duration: '3:45', views: '1,2 mi de visualizações' });
});
