import { ICONS } from './icons.js';
import { escapeHtml, safeThumb, metaLine, formatPublished } from './ui.js';

const ID_RE = /^[\w-]{11}$/;
const LIST_RE = /^[\w-]{2,64}$/;

export function embedUrl(id, list) {
  if (!ID_RE.test(id ?? '')) return '';
  const p = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1' });
  if (list && LIST_RE.test(list)) p.set('list', list);
  return `https://www.youtube-nocookie.com/embed/${id}?${p}`;
}

export function watchUrl(id) {
  return ID_RE.test(id ?? '') ? `https://www.youtube.com/watch?v=${id}` : '';
}

export function parseHash(hash) {
  if (typeof hash !== 'string') return null;
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const id = p.get('v');
  if (!id || !ID_RE.test(id)) return null;
  const list = p.get('list');
  return { id, list: list && LIST_RE.test(list) ? list : null };
}

export function renderWatch(v, list) {
  if (!v || !ID_RE.test(v.id ?? '')) return '';
  const id = v.id;
  return `<div class="watch-main">
  <button type="button" class="back" data-action="back">${ICONS.back}<span>Voltar</span></button>
  <div class="player-wrap"><iframe src="${escapeHtml(embedUrl(id, list))}" title="${escapeHtml(v.title || 'Vídeo')}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
  <p class="player-hint">Se o vídeo não carregou ou o YouTube pediu login, o bloqueio vem da sua rede ou do navegador. Use <strong>Assistir no YouTube</strong> abaixo, ou o botão Download.</p>
  <h1 class="wtitle">${escapeHtml(v.title || '')}</h1>
  <p class="wchannel">${escapeHtml(v.channel || '')}</p>${(() => { const m = [v.views, formatPublished(v.publishedAt), v.duration].filter(Boolean).join(' • '); return m ? `\n  <p class="wmeta">${escapeHtml(m)}</p>` : ''; })()}
  <div class="wactions">
    <button type="button" class="dl" data-action="download" data-id="${id}" title="Abrir no yout.com para baixar">${ICONS.download}<span>Download</span></button>
    <a class="ext" href="${escapeHtml(watchUrl(id))}" target="_blank" rel="noopener noreferrer">${ICONS.external}<span>Assistir no YouTube</span></a>
  </div>
</div>`;
}

export function renderRelated(list, currentId, max = 12) {
  return (list ?? [])
    .filter((v) => v && ID_RE.test(v.id ?? '') && v.id !== currentId)
    .slice(0, max)
    .map((v) => {
      const t = safeThumb(v.thumb);
      return `<a class="rel" href="#v=${v.id}" data-id="${v.id}"><span class="rt">${t ? `<img src="${escapeHtml(t)}" alt="" loading="lazy">` : ''}${v.duration ? `<span class="dur">${escapeHtml(v.duration)}</span>` : ''}</span><span class="ri"><span class="rtitle">${escapeHtml(v.title)}</span><span class="rch">${escapeHtml(v.channel)}</span>${metaLine(v) ? `<span class="rch">${escapeHtml(metaLine(v))}</span>` : ''}</span></a>`;
    })
    .join('');
}
