import { YT_API_KEY } from './config.js';
import { searchVideos, createCache } from './search.js';
import { renderGrid, renderMessage, renderSkeleton } from './ui.js';

const CHIPS = [
  ['Tudo', 'músicas e vídeos populares'], ['Música', 'músicas mais ouvidas'], ['Jogos', 'jogos gameplay'],
  ['Filmes', 'trailers de filmes'], ['Notícias', 'notícias de hoje'], ['Esportes', 'melhores momentos esportes'],
  ['Humor', 'vídeos engraçados'], ['Tecnologia', 'tecnologia novidades'], ['Culinária', 'receitas fáceis'],
];

const $ = (id) => document.getElementById(id);
const grid = $('grid');
const cache = createCache(window.localStorage);
let current = 0; // descarta respostas antigas se o usuario buscar de novo

async function run(query, label) {
  const my = ++current;
  $('heading').textContent = label ?? (query ? `Resultados para "${query}"` : '');
  grid.innerHTML = renderSkeleton(12);
  try {
    const results = await searchVideos(query, { key: YT_API_KEY, cache });
    if (my !== current) return;
    grid.innerHTML = results.length ? renderGrid(results) : renderMessage('empty', 'Nenhum vídeo encontrado.');
  } catch {
    if (my !== current) return;
    grid.innerHTML = renderMessage('error', 'Não foi possível buscar os vídeos agora. Tente novamente em instantes.');
  }
}

function mark(container, sel, pick) {
  container.querySelectorAll(sel).forEach((el) => el.classList.toggle('on', pick(el)));
}

function go(query, { chip, label } = {}) {
  $('q').value = chip === undefined ? query : '';
  mark($('chips'), 'button', (b) => b.dataset.q === chip);
  mark($('side'), 'a', (a) => a.dataset.q === (chip ?? '__'));
  run(query, label);
}

$('chips').innerHTML = CHIPS.map(([t, q], i) => `<button type="button" data-q="${q}"${i === 0 ? ' class="on"' : ''}>${t}</button>`).join('');
$('chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.q, { chip: b.dataset.q, label: b.textContent }); });
$('side').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) go(a.dataset.q || CHIPS[0][1], { chip: a.dataset.q || CHIPS[0][1], label: a.textContent }); });
$('search-form').addEventListener('submit', (e) => { e.preventDefault(); const q = $('q').value.trim(); if (q) go(q); });
$('logo').addEventListener('click', (e) => { e.preventDefault(); go(CHIPS[0][1], { chip: CHIPS[0][1], label: 'Recomendados' }); });

// Ganchos para as proximas etapas (Download = etapa 6, Player = etapa 6.1)
grid.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  if (el.dataset.action === 'watch') e.preventDefault();
  document.dispatchEvent(new CustomEvent(`video:${el.dataset.action}`, { detail: { id: el.dataset.id } }));
});

go(CHIPS[0][1], { chip: CHIPS[0][1], label: 'Recomendados' });
