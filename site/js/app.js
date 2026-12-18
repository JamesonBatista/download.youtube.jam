import { YT_API_KEY } from './config.js';
import { searchVideos, createCache, getVideoInfo } from './search.js';
import { renderGrid, renderMessage, renderSkeleton } from './ui.js';
import { renderWatch, renderRelated, parseHash } from './player.js';
import { renderDialog, buildDownloadTarget, buildCommand, normalizeChoice, loadPrefs, savePrefs } from './download.js';

const CHIPS = [
  ['Tudo', 'músicas e vídeos populares'], ['Música', 'músicas mais ouvidas'], ['Jogos', 'jogos gameplay'],
  ['Filmes', 'trailers de filmes'], ['Notícias', 'notícias de hoje'], ['Esportes', 'melhores momentos esportes'],
  ['Humor', 'vídeos engraçados'], ['Tecnologia', 'tecnologia novidades'], ['Culinária', 'receitas fáceis'],
];

const $ = (id) => document.getElementById(id);
const grid = $('grid');
const cache = createCache(window.localStorage);
const known = new Map(); // id -> { id, title, channel, thumb } dos resultados ja vistos
let lastResults = [];
let watchList = null; // playlist do video aberto no player (vai no link do yout.com)
let inApp = false; // true depois que o usuario abriu um video a partir do app
let current = 0; // descarta respostas antigas se o usuario buscar de novo

function remember(list) { list.forEach((v) => known.set(v.id, v)); }

async function run(query, label) {
  const my = ++current;
  $('heading').textContent = label ?? (query ? `Resultados para "${query}"` : '');
  grid.innerHTML = renderSkeleton(12);
  try {
    const results = await searchVideos(query, { key: YT_API_KEY, cache });
    if (my !== current) return;
    lastResults = results;
    remember(results);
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
  if (parseHash(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  showHome();
  $('q').value = chip === undefined ? query : '';
  mark($('chips'), 'button', (b) => b.dataset.q === chip);
  mark($('side'), 'a', (a) => a.dataset.q === (chip ?? '__'));
  run(query, label);
}

function showHome() {
  $('watch-view').hidden = true;
  $('home-view').hidden = false;
  $('watch-main').innerHTML = ''; // para o video
  document.title = 'YT Download JAM';
  watchList = null;
}

async function showWatch({ id, list }) {
  const my = ++current;
  watchList = list;
  $('home-view').hidden = true;
  $('watch-view').hidden = false;
  window.scrollTo(0, 0);
  let info = known.get(id);
  $('watch-main').innerHTML = renderWatch(info ?? { id }, list);
  $('related').innerHTML = renderRelated(lastResults, id);
  if (!info) {
    info = await getVideoInfo(id, { key: YT_API_KEY });
    if (my !== current) return;
    if (info) { known.set(id, info); $('watch-main').innerHTML = renderWatch(info, list); }
  }
  if (info?.title) document.title = `${info.title} - YT Download JAM`;
  if (!lastResults.length && info?.title) {
    try {
      const rel = await searchVideos(info.title, { key: YT_API_KEY, cache });
      if (my !== current) return;
      lastResults = rel; remember(rel);
      $('related').innerHTML = renderRelated(rel, id);
    } catch { /* relacionados sao opcionais */ }
  }
}

function route() {
  const w = parseHash(location.hash);
  if (w) showWatch(w); else { ++current; showHome(); if (!lastResults.length) go(CHIPS[0][1], { chip: CHIPS[0][1], label: 'Recomendados' }); }
}

$('chips').innerHTML = CHIPS.map(([t, q], i) => `<button type="button" data-q="${q}"${i === 0 ? ' class="on"' : ''}>${t}</button>`).join('');
$('chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.q, { chip: b.dataset.q, label: b.textContent }); });
$('side').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) go(a.dataset.q || CHIPS[0][1], { chip: a.dataset.q || CHIPS[0][1], label: a.textContent }); });
$('search-form').addEventListener('submit', (e) => { e.preventDefault(); const q = $('q').value.trim(); if (q) go(q); });
$('logo').addEventListener('click', (e) => { e.preventDefault(); go(CHIPS[0][1], { chip: CHIPS[0][1], label: 'Recomendados' }); });

// Cartoes: assistir muda o hash (#v=ID); download emite evento para a Etapa 6.
function onAction(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id } = el.dataset;
  if (action === 'watch') { e.preventDefault(); inApp = true; location.hash = `#v=${id}`; }
  else if (action === 'back') { e.preventDefault(); if (inApp) history.back(); else { history.replaceState(null, '', location.pathname + location.search); route(); } }
  else document.dispatchEvent(new CustomEvent(`video:${action}`, { detail: { id } }));
}
grid.addEventListener('click', onAction);
$('watch-view').addEventListener('click', onAction);

window.addEventListener('hashchange', route);
if (parseHash(location.hash)) showWatch(parseHash(location.hash));
else go(CHIPS[0][1], { chip: CHIPS[0][1], label: 'Recomendados' });

// ---- Popup de Download (Etapa 6) ----
const dialogRoot = $('dialog-root');
let dl = null; // { id, choice, opener }

function drawDialog() {
  const v = known.get(dl.id) ?? { id: dl.id, title: '' };
  dialogRoot.innerHTML = renderDialog(v, dl.choice);
}

function openDialog(id, opener) {
  dl = { id, choice: loadPrefs(window.localStorage), opener };
  drawDialog();
  dialogRoot.querySelector('[data-action="confirm-download"]')?.focus();
}

function closeDialog() {
  if (!dl) return;
  dialogRoot.innerHTML = '';
  dl.opener?.focus?.();
  dl = null;
}

document.addEventListener('video:download', (e) => openDialog(e.detail.id, document.activeElement));

dialogRoot.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || !dl) return;
  if (el.dataset.action === 'close-dialog') {
    if (el.classList.contains('modal-backdrop') && e.target !== el) return; // clique dentro do popup
    closeDialog();
  } else if (el.dataset.action === 'copy-command') {
    copyText(buildCommand({ id: dl.id }, dl.choice)).then((ok) => {
      savePrefs(window.localStorage, dl.choice);
      const label = el.querySelector('span');
      if (label) label.textContent = ok ? 'Copiado!' : 'Selecione e copie (Ctrl+C)';
    });
  } else if (el.dataset.action === 'open-yout') {
    const target = buildDownloadTarget({ id: dl.id, list: watchList });
    savePrefs(window.localStorage, dl.choice);
    if (target) window.open(target.url, '_blank', 'noopener,noreferrer');
    closeDialog();
  }
});

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* sem permissao: tenta o metodo antigo */ }
  const code = document.getElementById('dl-cmd');
  if (!code) return false;
  const r = document.createRange(); r.selectNodeContents(code);
  const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
  try { return document.execCommand('copy'); } catch { return false; }
}

dialogRoot.addEventListener('change', (e) => {
  if (!dl) return;
  const t = e.target;
  if (t.name === 'format') dl.choice = normalizeChoice({ format: t.value });
  else if (t.name === 'quality') dl.choice = normalizeChoice({ ...dl.choice, quality: t.value });
  else return;
  drawDialog();
  dialogRoot.querySelector(t.name === 'format' ? `input[value="${dl.choice.format}"]` : '#dl-quality')?.focus();
});

document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDialog(); });
