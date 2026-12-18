import { handle } from './handler.js';

// Cloudflare Worker: busca de reserva no YouTube (plano gratuito: 100 mil requisicoes/dia).
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const r = await handle({
      method: request.method,
      origin: request.headers.get('Origin'),
      q: url.searchParams.get('q'),
    });
    return new Response(r.body === null ? null : JSON.stringify(r.body), {
      status: r.status,
      headers: { ...r.headers, 'content-type': 'application/json; charset=utf-8' },
    });
  },
};
