import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('arquivos essenciais existem', () => {
  for (const f of ['site/index.html', 'scripts/serve.mjs', '.github/workflows/pages.yml']) {
    assert.ok(existsSync(f), `faltando: ${f}`);
  }
});

test('servidor local serve o index com tema preto', async () => {
  const { startServer } = await import('../scripts/serve.mjs');
  const server = await startServer(0);
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    const html = await res.text();
    assert.match(html, /<title>.*Download.*<\/title>/i);
    const css = await fetch(`http://127.0.0.1:${port}/css/style.css`);
    assert.equal(css.status, 200);
    assert.match(css.headers.get('content-type'), /text\/css/);
    assert.match(await css.text(), /#0f0f0f/i);
    const js = await fetch(`http://127.0.0.1:${port}/js/app.js`);
    assert.match(js.headers.get('content-type'), /javascript/);
    const nf = await fetch(`http://127.0.0.1:${port}/nao-existe`);
    assert.equal(nf.status, 404);
  } finally {
    server.close();
  }
});

test('workflow publica a pasta site no GitHub Pages e roda os testes', () => {
  const y = readFileSync('.github/workflows/pages.yml', 'utf8');
  assert.match(y, /deploy-pages/);
  assert.match(y, /path:\s*site/);
  assert.match(y, /npm test/);
});
