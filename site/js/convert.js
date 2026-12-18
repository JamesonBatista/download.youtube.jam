const ID_RE = /^[\w-]{11}$/;
const LIST_RE = /^[\w-]{2,64}$/;
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'www.youtu.be']);

// Extrai { id, list } de um link do YouTube. Retorna null se nao for um link valido.
export function parseYoutubeUrl(input) {
  if (typeof input !== 'string') return null;
  let text = input.trim();
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[^/]+:\d+/.test(text)) return null; // ex.: javascript:
    text = `https://${text}`;
  }
  let u;
  try { u = new URL(text); } catch { return null; }
  if (!HOSTS.has(u.hostname.toLowerCase())) return null;

  let id = null;
  if (u.hostname.toLowerCase().endsWith('youtu.be')) {
    id = u.pathname.split('/')[1];
  } else if (u.pathname === '/watch') {
    id = u.searchParams.get('v');
  } else {
    const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/);
    id = m ? m[1] : null;
  }
  if (!id || !ID_RE.test(id)) return null;

  const list = u.searchParams.get('list');
  return { id, list: list && LIST_RE.test(list) ? list : null };
}

// Aceita um link do YouTube (string) ou { id, list } e devolve o link do yout.com, ou null.
export function convertToYout(input) {
  let parsed;
  if (input && typeof input === 'object') {
    if (typeof input.id !== 'string' || !ID_RE.test(input.id)) return null;
    parsed = { id: input.id, list: typeof input.list === 'string' && LIST_RE.test(input.list) ? input.list : null };
  } else {
    parsed = parseYoutubeUrl(input);
  }
  if (!parsed) return null;
  const watch = `https://www.youtube.com/watch?v=${parsed.id}`;
  return `https://yout.com/video/?url=${watch}${parsed.list ? `&pl=${parsed.list}` : ''}`;
}
