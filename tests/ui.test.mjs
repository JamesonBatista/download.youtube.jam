import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { escapeHtml, safeThumb, formatPublished, renderCard, renderGrid, renderMessage, renderSkeleton } =
  await import('../site/js/ui.js');

const V = { id: 'FF6mFTPlKHE', title: 'Musica <b>x</b> & "y"', channel: 'Canal <i>', thumb: 'https://i.ytimg.com/vi/FF6mFTPlKHE/mqdefault.jpg', publishedAt: 'há 1 ano' };

test('escapeHtml neutraliza HTML vindo de fora', () => {
  assert.equal(escapeHtml(`<img src=x onerror="a()">&'`), '&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;');
});

test('safeThumb so aceita imagens https do YouTube', () => {
  assert.equal(safeThumb('https://i.ytimg.com/vi/x/hq.jpg'), 'https://i.ytimg.com/vi/x/hq.jpg');
  assert.equal(safeThumb('https://yt3.ggpht.com/a.jpg'), 'https://yt3.ggpht.com/a.jpg');
  assert.equal(safeThumb('http://i.ytimg.com/a.jpg'), '');
  assert.equal(safeThumb('https://evil.com/a.jpg'), '');
  assert.equal(safeThumb('javascript:alert(1)'), '');
  assert.equal(safeThumb('https://i.ytimg.com.evil.com/a.jpg'), '');
});

test('formatPublished: ISO vira relativo em pt-BR; texto pronto passa direto', () => {
  const now = Date.parse('2026-12-18T12:00:00Z');
  assert.equal(formatPublished('2026-12-15T12:00:00Z', now), 'há 3 dias');
  assert.equal(formatPublished('2024-12-18T12:00:00Z', now), 'há 2 anos');
  assert.equal(formatPublished('2026-12-18T11:00:00Z', now), 'há 1 hora');
  assert.equal(formatPublished('há 1 ano', now), 'há 1 ano');
  assert.equal(formatPublished('', now), '');
});

test('renderCard escapa texto, traz botao Download e acao de assistir', () => {
  const h = renderCard(V);
  assert.ok(!h.includes('<b>x</b>') && !h.includes('<i>'), 'HTML do titulo nao pode passar cru');
  assert.match(h, /Musica &lt;b&gt;x&lt;\/b&gt; &amp; &quot;y&quot;/);
  assert.match(h, /data-action="download"[^>]*data-id="FF6mFTPlKHE"|data-id="FF6mFTPlKHE"[^>]*data-action="download"/);
  assert.match(h, /data-action="watch"/);
  assert.match(h, /<img[^>]+src="https:\/\/i\.ytimg\.com/);
  assert.match(h, /Download/);
});

test('renderCard recusa id invalido (evita injecao)', () => {
  assert.equal(renderCard({ ...V, id: '"><script>' }), '');
  assert.equal(renderCard({ ...V, id: 'curto' }), '');
});

test('renderGrid junta cards e ignora invalidos', () => {
  const h = renderGrid([V, { ...V, id: 'x' }, { ...V, id: 'dQw4w9WgXcQ' }]);
  assert.equal((h.match(/class="card"/g) ?? []).length, 2);
});

test('renderMessage e renderSkeleton', () => {
  assert.match(renderMessage('empty', 'Nada <x>'), /class="msg msg-empty"[\s\S]*Nada &lt;x&gt;/);
  assert.equal((renderSkeleton(6).match(/class="card skeleton"/g) ?? []).length, 6);
});

test('index.html: estrutura estilo YouTube, tema preto e modulo app.js', () => {
  const h = readFileSync('site/index.html', 'utf8');
  assert.match(h, /<form[^>]+id="search-form"/);
  assert.match(h, /<input[^>]+id="q"/);
  assert.match(h, /id="grid"/);
  assert.match(h, /id="chips"/);
  assert.match(h, /<link[^>]+css\/style\.css/);
  assert.match(h, /<script[^>]+type="module"[^>]+js\/app\.js/);
  assert.match(h, /name="viewport"/);
});

test('style.css: tema preto unico, grade responsiva e header fixo', () => {
  const c = readFileSync('site/css/style.css', 'utf8');
  assert.match(c, /#0f0f0f/i);
  assert.match(c, /position:\s*sticky/);
  assert.match(c, /@media\s*\(max-width/);
  assert.match(c, /grid-template-columns:\s*repeat\(auto-fill/);
  assert.doesNotMatch(c, /background:\s*#fff\b/i);
});
