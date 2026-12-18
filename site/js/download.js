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

// Comando do yt-dlp (programa gratuito que o usuario roda no proprio computador).
export function buildCommand(video, choice) {
  if (!video || !/^[\w-]{11}$/.test(video.id ?? '')) return '';
  const { format, quality } = normalizeChoice(choice);
  const url = `https://www.youtube.com/watch?v=${video.id}`;
  const out = '-o "%(title)s.%(ext)s"';
  if (format === 'mp4') return `yt-dlp -f "bv*[height<=${quality}]+ba/b[height<=${quality}]" --merge-output-format mp4 ${out} "${url}"`;
  if (format === 'wav') return `yt-dlp -x --audio-format wav ${out} "${url}"`;
  return `yt-dlp -x --audio-format mp3 --audio-quality ${quality}K ${out} "${url}"`;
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
  return `<div class="modal-backdrop" data-action="close-dialog">
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="dl-title" data-id="${video.id}">
    <h2 id="dl-title">Baixar vídeo</h2>
    <p class="modal-video">${escapeHtml(video.title || '')}</p>
    <div class="field">Formato</div>
    <div class="opts">${formats}</div>
    ${quality}
    <div class="field">Comando para colar no Prompt de Comando</div>
    <div class="cmd"><code id="dl-cmd">${escapeHtml(buildCommand(video, c))}</code></div>
    <details class="install">
      <summary>Ainda não tem o yt-dlp?</summary>
      <p>Abra o Prompt de Comando e rode, um de cada vez:</p>
      <code>winget install yt-dlp.yt-dlp</code>
      <code>winget install Gyan.FFmpeg</code>
      <p>Feche e abra o Prompt depois. O ffmpeg é necessário para MP3, WAV e para juntar vídeo e áudio no MP4. Vá até a pasta onde quer salvar o arquivo e cole o comando.</p>
    </details>
    <div class="modal-actions">
      <button type="button" class="btn-sec" data-action="close-dialog">Cancelar</button>
      <button type="button" class="btn-sec" data-action="open-yout" data-id="${video.id}">${ICONS.external}<span>Abrir no yout.com</span></button>
      <button type="button" class="dl" data-action="copy-command" data-id="${video.id}">${ICONS.copy}<span>Copiar comando</span></button>
    </div>
</div>`;
}
