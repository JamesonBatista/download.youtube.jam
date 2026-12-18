import { innertubeSearch } from './ytsearch.js';

const ALLOWED = [
  'https://yout-download-jam.web.app',
  'https://yout-download-jam.firebaseapp.com',
  'https://jamesonbatista.github.io',
  'http://localhost:3000',
];

export async function handle({ method, origin, q }, fetchImpl = fetch) {
  if (!ALLOWED.includes(origin)) return { status: 403, headers: {}, body: { error: 'origem nao permitida' } };
  const headers = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET', 'Cache-Control': 'public, max-age=300' };
  if (method === 'OPTIONS') return { status: 204, headers, body: null };
  const query = (q ?? '').trim();
  if (!query || query.length > 200) return { status: 400, headers, body: { error: 'consulta invalida' } };
  try {
    return { status: 200, headers, body: { items: await innertubeSearch(query, { fetchImpl }) } };
  } catch (e) {
    return { status: 502, headers, body: { error: 'falha na busca' } };
  }
}
