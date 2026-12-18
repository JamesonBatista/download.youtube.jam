import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { embedUrl, watchUrl, parseHash, renderWatch, renderRelated } = await import('../site/js/player.js');
const { getVideoInfo } = await import('../site/js/search.js');
const { ICONS } = await import('../site/js/icons.js');

const V = { id: 'FF6mFTPlKHE', title: 'Titulo <b>x</b>', channel: 'Canal & Cia' };

test('embedUrl usa youtube-nocookie com autoplay e sem relacionados externos', () => {
  const u = new URL(embedUrl('FF6mFTPlKHE'));
  assert.equal(u.origin + u.pathname, 'https://www.youtube-nocookie.com/embed/FF6mFTPlKHE');
  assert.equal(u.searchParams.get('autoplay'), '1');
  assert.equal(u.searchParams.get('rel'), '0');
  assert.equal(u.searchParams.get('list'), null);
});

test('embedUrl inclui a playlist quando valida e recusa ids invalidos', () => {
  assert.equal(new URL(embedUrl('FF6mFTPlKHE', 'RDFF6mFTPlKHE')).searchParams.get('list'), 'RDFF6mFTPlKHE');
  assert.equal(new URL(embedUrl('FF6mFTPlKHE', 'a&b=1')).searchParams.get('list'), null);
  assert.equal(embedUrl('"><script>'), '');
  assert.equal(embedUrl('curto'), '');
  assert.equal(watchUrl('FF6mFTPlKHE'), 'https://www.youtube.com/watch?v=FF6mFTPlKHE');
  assert.equal(watchUrl('x'), '');
});

test('parseHash le #v=ID (e lista) e ignora o resto', () => {
  assert.deepEqual(parseHash('#v=FF6mFTPlKHE'), { id: 'FF6mFTPlKHE', list: null });
  assert.deepEqual(parseHash('#v=FF6mFTPlKHE&list=RDFF6mFTPlKHE'), { id: 'FF6mFTPlKHE', list: 'RDFF6mFTPlKHE' });
  for (const bad of ['', '#', '#v=', '#v=curto', '#x=1', '#v="><script>', null, undefined]) {
    assert.equal(parseHash(bad), null, String(bad));
  }
});

test('renderWatch: iframe do player, titulo escapado, Download e link para o YouTube', () => {
  const h = renderWatch(V);
  assert.match(h, /<iframe[^>]+src="https:\/\/www\.youtube-nocookie\.com\/embed\/FF6mFTPlKHE/);
  assert.match(h, /allowfullscreen/);
  assert.ok(!h.includes('<b>x</b>'));
  assert.match(h, /Titulo &lt;b&gt;x&lt;\/b&gt;/);
  assert.match(h, /data-action="download"[^>]*data-id="FF6mFTPlKHE"/);
  assert.match(h, /href="https:\/\/www\.youtube\.com\/watch\?v=FF6mFTPlKHE"/);
  assert.match(h, /<svg/);
});

test('renderWatch sem info ainda mostra o player', () => {
  const h = renderWatch({ id: 'FF6mFTPlKHE' });
  assert.match(h, /<iframe/);
});

test('renderWatch com id invalido nao renderiza player', () => {
  assert.doesNotMatch(renderWatch({ id: '"><x' }), /<iframe/);
});

test('renderRelated tira o video atual, limita e escapa', () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ id: 'abcdefghi' + String(i).padStart(2, '0'), title: 'T<' + i, channel: 'C', thumb: '' }));
  list.push(V);
  const h = renderRelated(list, 'FF6mFTPlKHE', 10);
  assert.equal((h.match(/class="rel"/g) ?? []).length, 10);
  assert.ok(!h.includes('FF6mFTPlKHE'));
  assert.match(h, /T&lt;0/);
  assert.match(h, /href="#v=abcdefghi00"/);
});

test('getVideoInfo busca titulo/canal (1 unidade de cota) e tolera falha', async () => {
  let url;
  const ok = async (u) => { url = u; return { ok: true, json: async () => ({ items: [{ id: 'FF6mFTPlKHE', snippet: { title: 'A &amp; B', channelTitle: 'C' } }] }) }; };
  assert.deepEqual(await getVideoInfo('FF6mFTPlKHE', { key: 'K', fetchImpl: ok }), { id: 'FF6mFTPlKHE', title: 'A & B', channel: 'C', publishedAt: '', duration: '', views: '' });
  assert.match(url, /\/youtube\/v3\/videos\?/);
  assert.match(url, /id=FF6mFTPlKHE/);
  assert.equal(await getVideoInfo('FF6mFTPlKHE', { key: 'K', fetchImpl: async () => ({ ok: false, json: async () => ({}) }) }), null);
  assert.equal(await getVideoInfo('FF6mFTPlKHE', { key: 'K', fetchImpl: async () => { throw new Error('rede'); } }), null);
  assert.equal(await getVideoInfo('ruim', { key: 'K', fetchImpl: ok }), null);
});

test('icones sao SVG e nao ha emojis na interface', () => {
  for (const name of ['logo', 'search', 'download', 'play', 'external']) {
    assert.match(ICONS[name], /^<svg[\s\S]*<\/svg>$/, name);
  }
  for (const f of ['site/index.html', 'site/js/ui.js', 'site/js/player.js', 'site/js/app.js']) {
    const t = readFileSync(f, 'utf8');
    assert.doesNotMatch(t, /[\u{1F300}-\u{1FAFF}\u{2B07}\u{25B6}\u{2190}]/u, `emoji/glifo em ${f}`);
  }
  assert.match(readFileSync('site/index.html', 'utf8'), /<svg/);
});

test('index.html tem a tela de assistir', () => {
  const h = readFileSync('site/index.html', 'utf8');
  assert.match(h, /id="watch-view"/);
  assert.match(h, /id="home-view"/);
});

test('renderWatch avisa o que fazer se o player nao carregar (ex.: pedido de login do YouTube)', () => {
  const h = renderWatch(V);
  assert.match(h, /class="player-hint"[\s\S]*não carregou/i);
  assert.match(h, /login/i);
  assert.ok(h.indexOf('player-hint') > h.indexOf('<iframe'), 'aviso fica abaixo do player');
});
