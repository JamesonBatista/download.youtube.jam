import { ICONS } from './icons.js';

const ID_RE = /^[\w-]{11}$/;
const IMG_HOST_RE = /^https:\/\/([a-z0-9-]+\.)?(ytimg\.com|ggpht\.com)\//i;

export function escapeHtml(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function safeThumb(url) {
  return typeof url === 'string' && IMG_HOST_RE.test(url) ? url : '';
}

const plural = (n, un, pl) => `há ${n} ${n === 1 ? un : pl}`;

export function formatPublished(value, now = Date.now()) {
  if (!value) return '';
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value; // ja vem pronto (ex.: "há 1 ano")
  const min = Math.max(0, Math.floor((now - Date.parse(value)) / 60000));
  if (min < 60) return plural(min, 'minuto', 'minutos');
  const h = Math.floor(min / 60);
  if (h < 24) return plural(h, 'hora', 'horas');
  const d = Math.floor(h / 24);
  if (d < 30) return plural(d, 'dia', 'dias');
  if (d < 365) return plural(Math.floor(d / 30), 'mês', 'meses');
  return plural(Math.floor(d / 365), 'ano', 'anos');
}

// "1,2 mi de visualizações • há 1 ano"
export function metaLine(v) {
  return [v?.views, formatPublished(v?.publishedAt)].filter(Boolean).join(' • ');
}

export function renderCard(v) {
  if (!v || !ID_RE.test(v.id ?? '')) return '';
  const id = v.id;
  const thumb = safeThumb(v.thumb);
  const img = thumb ? `<img src="${escapeHtml(thumb)}" alt="" loading="lazy">` : '';
  const meta = metaLine(v);
  const dur = v.duration ? `<span class="dur">${escapeHtml(v.duration)}</span>` : '';
  return `<article class="card">
  <a class="thumb" href="#v=${id}" data-action="watch" data-id="${id}" aria-label="Assistir: ${escapeHtml(v.title)}">${img}${dur}<span class="play">${ICONS.play}</span></a>
  <div class="info">
    <h3 class="title" data-action="watch" data-id="${id}">${escapeHtml(v.title)}</h3>
    <p class="channel">${escapeHtml(v.channel)}</p>
    ${meta ? `<p class="meta">${escapeHtml(meta)}</p>` : ''}
    <button type="button" class="dl" data-action="download" data-id="${id}" title="Abrir no yout.com para baixar">${ICONS.download}<span>Download</span></button>
  </div>
</article>`;
}

export function renderGrid(results) {
  return (results ?? []).map(renderCard).join('');
}

export function renderMessage(kind, text) {
  return `<div class="msg msg-${escapeHtml(kind)}">${escapeHtml(text)}</div>`;
}

export function renderSkeleton(n = 12) {
  return Array.from({ length: n }, () =>
    '<article class="card skeleton"><div class="thumb"></div><div class="info"><div class="line"></div><div class="line short"></div></div></article>').join('');
}
