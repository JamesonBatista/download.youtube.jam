// Duracao ISO 8601 ("PT1H2M3S") -> "1:02:03" ou "4:13". Vazio se nao houver duracao (ex.: transmissao ao vivo).
export function formatDuration(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? '');
  if (!m) return '';
  const [d, h, min, s] = [m[1], m[2], m[3], m[4]].map((x) => Number(x ?? 0));
  const total = d * 86400 + h * 3600 + min * 60 + s;
  if (!total) return '';
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hh ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
}

// 1250000 -> "1,2 mi de visualizações" (estilo do YouTube em portugues). Vazio se nao for um numero valido.
export function formatViews(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return '';
  if (n === 1) return '1 visualização';
  const units = [[1e9, 'bi de'], [1e6, 'mi de'], [1e3, 'mil']];
  for (const [size, label] of units) {
    if (n >= size) {
      const tenths = Math.floor(n / (size / 10)); // uma casa decimal, truncada
      const v = tenths >= 100 ? Math.floor(tenths / 10) : tenths / 10;
      const txt = Number.isInteger(v) ? String(v) : String(v).replace('.', ',');
      return `${txt} ${label} visualizações`;
    }
  }
  return `${Math.floor(n)} visualizações`;
}

// Texto de visualizacoes da busca de reserva ("260.475.996 visualizações") -> mesmo formato da API ("260 mi de visualizações").
export function normalizeViews(text) {
  const m = /^(\d{1,3}(?:\.\d{3})*)\s+visualiza/i.exec(text ?? '');
  return m ? formatViews(Number(m[1].replace(/\./g, ''))) : (text ?? '');
}
