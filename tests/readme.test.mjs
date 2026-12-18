import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const md = existsSync('README.md') ? readFileSync('README.md', 'utf8') : '';

test('README existe e descreve o app e como ele funciona', () => {
  assert.ok(md.length > 1500, 'README curto demais ou ausente');
  for (const h of [/^# .*YT Download JAM/m, /^## .*Como funciona/mi, /^## .*Recursos/mi, /^## .*Rodar localmente/mi,
    /^## .*Configura/mi, /^## .*Deploy/mi, /^## .*Limita/mi, /^## .*Estrutura/mi, /^## .*Aviso legal/mi]) {
    assert.match(md, h, `falta a secao ${h}`);
  }
  assert.match(md, /yout\.com/i);
  assert.match(md, /https:\/\/yout-download-jam\.web\.app/);
  assert.match(md, /npm start/);
  assert.match(md, /npm test/);
  assert.match(md, /PWA|instal/i);
});

test('README tem imagens e todas existem no repositorio (PNG valido)', () => {
  const imgs = [...md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(imgs.length >= 3, `precisa de ao menos 3 imagens, tem ${imgs.length}`);
  for (const src of imgs) {
    assert.ok(!/^https?:/.test(src), `imagem deve ser local: ${src}`);
    const f = join(dirname('README.md'), src);
    assert.ok(existsSync(f), `imagem inexistente: ${src}`);
    const b = readFileSync(f);
    assert.equal(b.subarray(1, 4).toString(), 'PNG', `${src} nao e PNG`);
    assert.ok(b.readUInt32BE(16) >= 300 && b.length > 20000, `${src} parece vazia/pequena`);
  }
  for (const img of imgs) assert.match(md, new RegExp(`!\\[[^\\]]+\\]\\(${img.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`), 'imagem sem texto alternativo');
});

test('README nao vaza segredos nem dados pessoais', () => {
  assert.doesNotMatch(md, /AIza[\w-]{20,}/, 'chave de API');
  assert.doesNotMatch(md, /cfut_|cfat_/, 'token Cloudflare');
  assert.doesNotMatch(md, /private_key|BEGIN PRIVATE/, 'chave privada');
  assert.doesNotMatch(md, /\b[0-9a-f]{32}\b/, 'id de conta (32 hex)');
  assert.doesNotMatch(md, /@gmail\.com|@thomsonreuters/i, 'email');
});

test('README cita os arquivos importantes que realmente existem', () => {
  for (const f of ['site/js/convert.js', 'site/js/search.js', 'site/js/player.js', 'worker/index.js', 'site/sw.js', 'firebase.json']) {
    assert.match(md, new RegExp(f.replace('.', '\\.')), `README nao cita ${f}`);
    assert.ok(existsSync(f), `arquivo citado nao existe: ${f}`);
  }
});

test('README mostra a tela do yout.com (passo de download) com legenda explicando o que fazer ali', () => {
  assert.match(md, /!\[[^\]]*yout\.com[^\]]*\]\(docs\/images\/yout-download\.png\)/i);
  assert.match(md, /Format Shift/);
  assert.ok(md.indexOf('yout-download.png') > md.indexOf('## Como funciona'));
  assert.ok(md.indexOf('yout-download.png') < md.indexOf('## Recursos'), 'a imagem fica na secao Como funciona');
});
