import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('site/manifest.webmanifest', 'utf8'));

function pngSize(file) {
  const b = readFileSync(file);
  assert.equal(b.subarray(1, 4).toString(), 'PNG', `${file} nao e PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

test('manifest: app em tela cheia, tema preto, relativo (serve no Firebase e no GitHub Pages)', () => {
  assert.equal(manifest.name, 'YT Download JAM');
  assert.ok(manifest.short_name.length <= 12);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.background_color, '#0f0f0f');
  assert.equal(manifest.theme_color, '#0f0f0f');
  assert.equal(manifest.lang, 'pt-BR');
});

test('manifest: icones 192 e 512 (any) e 512 (maskable) existem com o tamanho declarado', () => {
  const sizes = manifest.icons.map((i) => `${i.sizes}|${i.purpose ?? 'any'}`);
  for (const need of ['192x192|any', '512x512|any', '512x512|maskable']) assert.ok(sizes.includes(need), `falta ${need}`);
  for (const i of manifest.icons) {
    assert.equal(i.type, 'image/png');
    const f = `site/${i.src}`;
    assert.ok(existsSync(f), `falta ${f}`);
    const [w, h] = pngSize(f);
    assert.equal(`${w}x${h}`, i.sizes, i.src);
  }
});

test('icone do iPhone (apple-touch-icon) 180x180', () => {
  assert.deepEqual(pngSize('site/icons/apple-touch-icon.png'), [180, 180]);
});

test('index.html liga manifest, cor do tema, icones e botao de instalar', () => {
  const h = readFileSync('site/index.html', 'utf8');
  assert.match(h, /<link[^>]+rel="manifest"[^>]+href="manifest\.webmanifest"/);
  assert.match(h, /<meta[^>]+name="theme-color"[^>]+content="#0f0f0f"/);
  assert.match(h, /<link[^>]+rel="apple-touch-icon"[^>]+href="icons\/apple-touch-icon\.png"/);
  assert.match(h, /<meta[^>]+name="mobile-web-app-capable"/);
  assert.match(h, /<meta[^>]+name="apple-mobile-web-app-capable"/);
  assert.match(h, /<button[^>]+id="install-btn"[^>]+hidden/);
});

test('app.js registra o service worker e trata o convite de instalacao', () => {
  const a = readFileSync('site/js/app.js', 'utf8');
  assert.match(a, /serviceWorker\.register\('sw\.js'\)/);
  assert.match(a, /beforeinstallprompt/);
  assert.match(a, /appinstalled/);
});

// ---- comportamento real do service worker, simulado ----
function loadSW() {
  const listeners = {};
  const store = new Map();
  const caches = {
    opened: [], deleted: [],
    async open(name) { caches.opened.push(name); return { addAll: async (l) => { store.set(name, l); }, put: async (r, res) => { store.set(`${name}:put`, [r, res]); }, match: async (r) => store.get(`${name}:match:${typeof r === 'string' ? r : r.url}`) }; },
    async keys() { return ['ytdl-shell-v0-antigo', 'ytdl-shell-' + 'ATUAL', 'outro-site']; },
    async delete(k) { caches.deleted.push(k); return true; },
    async match() { return undefined; },
  };
  const self = { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, location: new URL('https://yout-download-jam.web.app/sw.js') };
  const ctx = vm.createContext({ self, caches, URL, Response, fetch: async () => new Response('net'), console });
  vm.runInContext(readFileSync('site/sw.js', 'utf8'), ctx);
  return { listeners, caches, store, ctx, self };
}

test('sw: pre-carrega o shell do app (todos os arquivos existem) ao instalar', async () => {
  const { listeners, store, caches } = loadSW();
  let work;
  listeners.install({ waitUntil: (p) => { work = p; } });
  await work;
  const name = caches.opened[0];
  assert.match(name, /^ytdl-shell-/);
  const shell = store.get(name);
  assert.ok(shell.length >= 10);
  for (const f of shell) {
    const path = f === './' ? 'site/index.html' : `site/${f}`;
    assert.ok(existsSync(path), `shell cita arquivo inexistente: ${f}`);
  }
  assert.ok(shell.includes('index.html') && shell.includes('js/app.js') && shell.includes('css/style.css'));
});

test('sw: ao ativar, apaga so caches antigos deste app', async () => {
  const { listeners, caches } = loadSW();
  let work;
  const cur = (await (async () => { const l = loadSW(); let w; l.listeners.install({ waitUntil: (p) => { w = p; } }); await w; return l.caches.opened[0]; })());
  caches.keys = async () => ['ytdl-shell-v0-antigo', cur, 'cache-de-outro-site'];
  // reabre o SW para o nome atual valer
  const again = loadSW();
  again.caches.keys = caches.keys;
  let w2;
  again.listeners.install({ waitUntil: (p) => { w2 = p; } }); await w2;
  again.listeners.activate({ waitUntil: (p) => { work = p; } });
  await work;
  assert.deepEqual(again.caches.deleted, ['ytdl-shell-v0-antigo']);
});

test('sw: nunca intercepta APIs externas nem requisicoes que nao sao GET', () => {
  const { listeners } = loadSW();
  let answered = 0;
  const ev = (url, method = 'GET') => ({ request: { url, method, mode: 'cors' }, respondWith: () => { answered++; } });
  listeners.fetch(ev('https://www.googleapis.com/youtube/v3/search?q=a'));
  listeners.fetch(ev('https://yt-search.batistadado.workers.dev/?q=a'));
  listeners.fetch(ev('https://www.youtube-nocookie.com/embed/x'));
  listeners.fetch(ev('https://i.ytimg.com/vi/x/a.jpg'));
  listeners.fetch(ev('https://yout-download-jam.web.app/js/app.js', 'POST'));
  assert.equal(answered, 0);
  listeners.fetch(ev('https://yout-download-jam.web.app/js/app.js'));
  assert.equal(answered, 1);
});

test('sw: offline, a navegacao cai no index em cache', async () => {
  const { listeners, caches, ctx } = loadSW();
  ctx.fetch = async () => { throw new Error('offline'); };
  let res;
  const origOpen = caches.open;
  caches.match = async (r) => (String(r.url ?? r).endsWith('index.html') || r === 'index.html' ? new Response('<html>shell</html>') : undefined);
  listeners.fetch({ request: { url: 'https://yout-download-jam.web.app/', method: 'GET', mode: 'navigate' }, respondWith: (p) => { res = p; } });
  const r = await res;
  assert.equal(await r.text(), '<html>shell</html>');
});

test('servidor local e Firebase servem o manifest e nao deixam o sw ficar preso em cache', async () => {
  const fb = JSON.parse(readFileSync('firebase.json', 'utf8'));
  const sw = fb.hosting.headers.find((h) => h.source.includes('sw.js'));
  assert.ok(sw && sw.headers.some((x) => x.key === 'Cache-Control' && /no-cache/.test(x.value)));
  const { startServer } = await import('../scripts/serve.mjs');
  const server = await startServer(0);
  try {
    const { port } = server.address();
    const m = await fetch(`http://127.0.0.1:${port}/manifest.webmanifest`);
    assert.equal(m.status, 200);
    assert.match(m.headers.get('content-type'), /application\/manifest\+json/);
    const s = await fetch(`http://127.0.0.1:${port}/sw.js`);
    assert.equal(s.status, 200);
    assert.match(s.headers.get('content-type'), /javascript/);
    const i = await fetch(`http://127.0.0.1:${port}/icons/icon-512.png`);
    assert.equal(i.headers.get('content-type'), 'image/png');
  } finally { server.close(); }
});

test('no celular o botao de instalar nao fica escondido pelo CSS', () => {
  const css = readFileSync('site/css/style.css', 'utf8');
  assert.doesNotMatch(css, /[,\s]\.spacer\s*\{\s*display:\s*none/, '.spacer escondido no mobile esconde o botao Instalar');
  assert.match(css, /@media\s*\(max-width:\s*600px\)[\s\S]*\.spacer\s*\{[^}]*width:\s*auto/);
});

test('cabecalho no celular nao estoura: busca pode encolher e o botao nao quebra', () => {
  const css = readFileSync('site/css/style.css', 'utf8');
  assert.match(css, /#search-form\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.install\s*\{[^}]*flex:\s*none/);
});

test('todo modulo importado pelo app esta no cache offline do service worker', async () => {
  const { readdirSync } = await import('node:fs');
  const sw = readFileSync('site/sw.js', 'utf8');
  const shell = [...sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];')).matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const files = readdirSync('site/js').filter((f) => f.endsWith('.js'));
  for (const f of files) assert.ok(shell.includes(`js/${f}`), `js/${f} falta no SHELL do sw.js (o app quebraria offline)`);
  for (const f of files) {
    for (const m of readFileSync(`site/js/${f}`, 'utf8').matchAll(/from '\.\/([\w-]+\.js)'/g)) {
      assert.ok(shell.includes(`js/${m[1]}`), `${f} importa ${m[1]}, que nao esta no SHELL`);
    }
  }
});
