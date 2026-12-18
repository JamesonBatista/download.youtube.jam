import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('firebase.json publica a pasta site', () => {
  const c = JSON.parse(readFileSync('firebase.json', 'utf8'));
  assert.equal(c.hosting.public, 'site');
});

test('.firebaserc aponta para o projeto yout-download-jam', () => {
  const c = JSON.parse(readFileSync('.firebaserc', 'utf8'));
  assert.equal(c.projects.default, 'yout-download-jam');
});

test('workflow faz deploy no Firebase Hosting em producao usando o secret', () => {
  const y = readFileSync('.github/workflows/pages.yml', 'utf8');
  assert.match(y, /FirebaseExtended\/action-hosting-deploy@v0/);
  assert.match(y, /FIREBASE_SERVICE_ACCOUNT/);
  assert.match(y, /projectId:\s*yout-download-jam/);
  assert.match(y, /channelId:\s*live/);
});

test('firebase.json declara a pasta functions e o workflow publica a funcao', () => {
  const c = JSON.parse(readFileSync('firebase.json', 'utf8'));
  assert.equal(c.functions.source, 'functions');
  const y = readFileSync('.github/workflows/pages.yml', 'utf8');
  assert.match(y, /deploy --only functions/);
  assert.match(y, /yout-download-jam/);
});
