// Chave restrita por dominio (web.app, firebaseapp.com, github.io, localhost) e somente YouTube Data API v3.
export const YT_API_KEY = 'AIzaSyA8aWOPXRVqiolwZmvH3CLLChvHPBSs2Qs';
// Busca de reserva (quando a cota diaria da API acaba): Cloudflare Worker gratuito que consulta o YouTube.
// Preencha apos o primeiro deploy, ex.: 'https://yt-search.SEU-SUBDOMINIO.workers.dev'. Vazio = reserva desligada.
export const YT_FALLBACK_URL = 'https://yt-search.batistadado.workers.dev';
