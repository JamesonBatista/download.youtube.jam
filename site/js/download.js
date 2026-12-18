import { convertToYout } from './convert.js';
import { escapeHtml } from './ui.js';
import { ICONS } from './icons.js';

// Opcoes reais do yout.com (conferidas na pagina): MP3 em kbps, MP4 em pixels, WAV sem qualidade.
export const FORMATS = [
  { id: 'mp3', label: 'MP3', hint: 'Áudio', qualities: ['32', '64', '128', '192', '256', '320'], def: '128', unit: ' kbps' },
  { id: 'mp4', label: 'MP4', hint: 'Vídeo', qualities: ['144', '240', '360', '480', '720', '1080'], def: '720', unit: 'p' },
  { id: 'wav', label: 'WAV', hint: 'Áudio sem perdas', qualities: [], def: '', unit: '' },
];

const byId = (id) => FORMATS.find((f) => f.id === id);
export const qualitiesFor = (format) => byId(format)?.qualities ?? [];
export const defaultQuality = (format) => byId(format)?.def ?? '';

export function normalizeChoice(choice) {
  const f = byId(choice?.format) ?? FORMATS[0];
  const q = f.qualities.includes(choice?.quality) ? choice.quality : f.def;
  return { format: f.id, quality: q };
}

// Link final. O yout.com so aceita o video (url) e a playlist (pl); formato e qualidade sao escolhidos la.
export function buildDownloadTarget(video) {
  const url = convertToYout(video);
  return url ? { url } : null;
}

const KEY = 'yt-download-prefs';

export function loadPrefs(storage) {
  try { return normalizeChoice(JSON.parse(storage.getItem(KEY))); } catch { return normalizeChoice(null); }
}

export function savePrefs(storage, choice) {
  try { storage.setItem(KEY, JSON.stringify(normalizeChoice(choice))); } catch { /* sem espaco/indisponivel */ }
}

export function renderDialog(video, choice) {
  if (!video || !/^[\w-]{11}$/.test(video.id ?? '')) return '';
  const c = normalizeChoice(choice);
  const f = byId(c.format);
  const formats = FORMATS.map((o) => `<label class="opt"><input type="radio" name="format" value="${o.id}"${o.id === c.format ? ' checked' : ''}><span class="opt-t">${o.label}</span><span class="opt-h">${o.hint}</span></label>`).join('');
  const quality = f.qualities.length
    ? `<label class="field" for="dl-quality">Qualidade</label>
    <select id="dl-quality" name="quality">${f.qualities.map((q) => `<option value="${q}"${q === c.quality ? ' selected' : ''}>${q}${f.unit}</option>`).join('')}</select>`
    : '<p class="field-note">WAV mantém a qualidade original, sem opções.</p>';
  const pick = f.qualities.length ? `${f.label} • ${c.quality}${f.unit}` : f.label;
  return `<div class="modal-backdrop" data-action="close-dialog">
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="dl-title" data-id="${video.id}">
    <h2 id="dl-title">Baixar vídeo</h2>
    <p class="modal-video">${escapeHtml(video.title || '')}</p>
    <div class="field">Formato</div>
    <div class="opts">${formats}</div>
    ${quality}
    <p class="modal-note">${ICONS.external.replace('class="ico"', 'class="ico sm"')}<span>Você será levado ao <strong>yout.com</strong>. Lá, marque <strong>${escapeHtml(pick)}</strong> e converta. O yout.com não aceita escolher formato pelo link.</span></p>
    <div class="modal-actions">
      <button type="button" class="btn-sec" data-action="close-dialog">Cancelar</button>
      <button type="button" class="dl" data-action="confirm-download" data-id="${video.id}">${ICONS.download}<span>Ir para o download</span></button>
    </div>
  </div>
</div>`;
}
