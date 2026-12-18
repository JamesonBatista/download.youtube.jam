import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { FORMATS, qualitiesFor, defaultQuality, normalizeChoice, buildDownloadTarget, buildCommand, renderDialog, loadPrefs, savePrefs } =
  await import('../site/js/download.js');

const V = { id: 'FF6mFTPlKHE', title: 'Musica <b>x</b> & "y"', channel: 'Canal' };

function fakeStorage(init = {}) { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; }

test('formatos e qualidades espelham as opcoes reais do yout.com', () => {
  assert.deepEqual(FORMATS.map((f) => f.id), ['mp3', 'mp4', 'wav']);
  assert.deepEqual(qualitiesFor('mp3'), ['32', '64', '128', '192', '256', '320']);
  assert.deepEqual(qualitiesFor('mp4'), ['144', '240', '360', '480', '720', '1080']);
  assert.deepEqual(qualitiesFor('wav'), []);
  assert.deepEqual(qualitiesFor('xyz'), []);
  assert.equal(defaultQuality('mp3'), '128');
  assert.equal(defaultQuality('mp4'), '720');
  assert.equal(defaultQuality('wav'), '');
});

test('normalizeChoice corrige escolhas invalidas', () => {
  assert.deepEqual(normalizeChoice(undefined), { format: 'mp3', quality: '128' });
  assert.deepEqual(normalizeChoice({ format: 'mp4', quality: '1080' }), { format: 'mp4', quality: '1080' });
  assert.deepEqual(normalizeChoice({ format: 'mp4', quality: '999' }), { format: 'mp4', quality: '720' });
  assert.deepEqual(normalizeChoice({ format: 'mp3', quality: '720' }), { format: 'mp3', quality: '128' });
  assert.deepEqual(normalizeChoice({ format: 'wav', quality: '320' }), { format: 'wav', quality: '' });
  assert.deepEqual(normalizeChoice({ format: 'exe', quality: '1' }), { format: 'mp3', quality: '128' });
});

test('buildDownloadTarget gera o link do yout.com no formato definido no cronograma', () => {
  assert.equal(buildDownloadTarget({ id: 'FF6mFTPlKHE', list: 'RDFF6mFTPlKHE' }).url,
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE&pl=RDFF6mFTPlKHE');
  assert.equal(buildDownloadTarget({ id: 'FF6mFTPlKHE' }).url,
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE');
  assert.equal(buildDownloadTarget({ id: 'ruim' }), null);
  assert.equal(buildDownloadTarget(null), null);
});

test('buildCommand gera o comando do yt-dlp para cada formato e qualidade', () => {
  const U = 'https://www.youtube.com/watch?v=FF6mFTPlKHE';
  assert.equal(buildCommand(V, { format: 'mp3', quality: '192' }),
    `yt-dlp -x --audio-format mp3 --audio-quality 192K -o "%(title)s.%(ext)s" "${U}"`);
  assert.equal(buildCommand(V, { format: 'mp4', quality: '1080' }),
    `yt-dlp -f "bv*[height<=1080]+ba/b[height<=1080]" --merge-output-format mp4 -o "%(title)s.%(ext)s" "${U}"`);
  assert.equal(buildCommand(V, { format: 'wav' }),
    `yt-dlp -x --audio-format wav -o "%(title)s.%(ext)s" "${U}"`);
  assert.equal(buildCommand(V, undefined), `yt-dlp -x --audio-format mp3 --audio-quality 128K -o "%(title)s.%(ext)s" "${U}"`);
});

test('buildCommand recusa id invalido (nada de injecao no terminal)', () => {
  assert.equal(buildCommand({ id: 'x"; rm -rf /' }, {}), '');
  assert.equal(buildCommand({ id: 'curto' }, {}), '');
  assert.equal(buildCommand(null, {}), '');
});

test('renderDialog: acessivel, titulo escapado, formatos, comando e botoes', () => {
  const h = renderDialog(V, { format: 'mp4', quality: '1080' });
  assert.match(h, /role="dialog"/);
  assert.match(h, /aria-modal="true"/);
  assert.ok(!h.includes('<b>x</b>'));
  assert.match(h, /Musica &lt;b&gt;x&lt;\/b&gt;/);
  for (const f of ['mp3', 'mp4', 'wav']) assert.match(h, new RegExp(`name="format"[^>]*value="${f}"`));
  assert.match(h, /value="mp4"[^>]*checked/);
  assert.match(h, /<option value="1080" selected>/);
  assert.match(h, /<code[^>]*id="dl-cmd"[^>]*>yt-dlp -f &quot;bv\*\[height&lt;=1080\]/);
  assert.match(h, /data-action="copy-command"/);
  assert.match(h, /data-action="open-yout"[^>]*data-id="FF6mFTPlKHE"/);
  assert.match(h, /data-action="close-dialog"/);
  assert.match(h, /winget install yt-dlp\.yt-dlp/);
  assert.match(h, /winget install Gyan\.FFmpeg/);
});

test('renderDialog: WAV nao tem seletor de qualidade; id invalido nao renderiza', () => {
  const wav = renderDialog(V, { format: 'wav' });
  assert.doesNotMatch(wav, /<select/);
  assert.match(wav, /value="wav"[^>]*checked/);
  assert.equal(renderDialog({ id: '"><x', title: 'a' }, {}), '');
});

test('preferencias: salva e recupera; lixo vira o padrao', () => {
  const st = fakeStorage();
  assert.deepEqual(loadPrefs(st), { format: 'mp3', quality: '128' });
  savePrefs(st, { format: 'mp4', quality: '480' });
  assert.deepEqual(loadPrefs(st), { format: 'mp4', quality: '480' });
  assert.deepEqual(loadPrefs(fakeStorage({ 'yt-download-prefs': '{nao-json' })), { format: 'mp3', quality: '128' });
  assert.doesNotThrow(() => savePrefs({ setItem() { throw new Error('cheio'); } }, { format: 'mp3', quality: '128' }));
});

test('index.html e CSS tem a camada do popup', () => {
  assert.match(readFileSync('site/index.html', 'utf8'), /id="dialog-root"/);
  const c = readFileSync('site/css/style.css', 'utf8');
  assert.match(c, /\.modal/);
  assert.match(c, /\.modal-backdrop/);
});
