import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mod = await import('../site/js/download.js');
const { buildDownloadTarget } = mod;

test('buildDownloadTarget gera o link do yout.com no formato definido no cronograma', () => {
  assert.equal(buildDownloadTarget({ id: 'FF6mFTPlKHE', list: 'RDFF6mFTPlKHE' }).url,
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE&pl=RDFF6mFTPlKHE');
  assert.equal(buildDownloadTarget({ id: 'FF6mFTPlKHE' }).url,
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE');
});

test('buildDownloadTarget recusa video invalido', () => {
  assert.equal(buildDownloadTarget({ id: 'ruim' }), null);
  assert.equal(buildDownloadTarget({ id: '"><script>' }), null);
  assert.equal(buildDownloadTarget(null), null);
  assert.equal(buildDownloadTarget(undefined), null);
});

test('sem popup: o download vai direto ao yout.com (nada de comando nem formato na tela)', () => {
  assert.equal(mod.renderDialog, undefined);
  assert.equal(mod.buildCommand, undefined);
  assert.doesNotMatch(readFileSync('site/index.html', 'utf8'), /dialog-root/);
  assert.doesNotMatch(readFileSync('site/css/style.css', 'utf8'), /\.modal/);
  const app = readFileSync('site/js/app.js', 'utf8');
  assert.match(app, /video:download/);
  assert.match(app, /window\.open\(target\.url, '_blank', 'noopener,noreferrer'\)/);
  assert.doesNotMatch(app, /yt-dlp|renderDialog|copyText/);
});

test('botoes de Download explicam para onde levam', () => {
  const ui = readFileSync('site/js/ui.js', 'utf8');
  const pl = readFileSync('site/js/player.js', 'utf8');
  assert.match(ui, /data-action="download"[^>]*title="[^"]*yout\.com/);
  assert.match(pl, /data-action="download"[^>]*title="[^"]*yout\.com/);
});
