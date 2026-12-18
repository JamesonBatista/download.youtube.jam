import { test } from 'node:test';
import assert from 'node:assert/strict';

const { convertToYout, parseYoutubeUrl } = await import('../site/js/convert.js');

test('exemplo do cronograma: watch + list + start_radio', () => {
  assert.equal(
    convertToYout('https://www.youtube.com/watch?v=FF6mFTPlKHE&list=RDFF6mFTPlKHE&start_radio=1'),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE&pl=RDFF6mFTPlKHE');
});

test('sem playlist: nao inclui &pl', () => {
  assert.equal(convertToYout('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

test('descarta parametros extras (t, index, start_radio)', () => {
  assert.equal(convertToYout('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&index=3&feature=share'),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

test('youtu.be curto, com e sem list', () => {
  assert.equal(convertToYout('https://youtu.be/dQw4w9WgXcQ?si=abc'),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(convertToYout('https://youtu.be/dQw4w9WgXcQ?list=PL123abc'),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ&pl=PL123abc');
});

test('mobile, music, shorts e embed', () => {
  const out = 'https://yout.com/video/?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  assert.equal(convertToYout('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), out);
  assert.equal(convertToYout('https://music.youtube.com/watch?v=dQw4w9WgXcQ'), out);
  assert.equal(convertToYout('https://www.youtube.com/shorts/dQw4w9WgXcQ'), out);
  assert.equal(convertToYout('https://www.youtube.com/embed/dQw4w9WgXcQ'), out);
});

test('aceita sem https e com espacos', () => {
  assert.equal(convertToYout('  www.youtube.com/watch?v=dQw4w9WgXcQ  '),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

test('aceita id e lista direto (vindos da busca)', () => {
  assert.equal(convertToYout({ id: 'FF6mFTPlKHE', list: 'RDFF6mFTPlKHE' }),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE&pl=RDFF6mFTPlKHE');
  assert.equal(convertToYout({ id: 'FF6mFTPlKHE' }),
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE');
});

test('entradas invalidas retornam null', () => {
  for (const bad of ['', '   ', null, undefined, 42, 'texto qualquer', 'https://vimeo.com/123',
    'https://www.youtube.com/', 'https://www.youtube.com/watch?v=curto',
    'https://www.youtube.com/watch?list=PL123', 'https://evil.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', { id: 'x' }, {}]) {
    assert.equal(convertToYout(bad), null, `deveria ser null: ${JSON.stringify(bad)}`);
  }
});

test('nao deixa injetar parametros pelo list', () => {
  assert.equal(convertToYout('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1%26x%3D2'), 
    'https://yout.com/video/?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

test('parseYoutubeUrl devolve id e list', () => {
  assert.deepEqual(parseYoutubeUrl('https://www.youtube.com/watch?v=FF6mFTPlKHE&list=RDFF6mFTPlKHE'),
    { id: 'FF6mFTPlKHE', list: 'RDFF6mFTPlKHE' });
  assert.equal(parseYoutubeUrl('https://example.com'), null);
});
