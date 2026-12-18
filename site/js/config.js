// Chave restrita por dominio (web.app, firebaseapp.com, github.io, localhost) e somente YouTube Data API v3.
export const YT_API_KEY = 'AIzaSyA8aWOPXRVqiolwZmvH3CLLChvHPBSs2Qs';
// Busca de reserva (quando a cota diaria da API acaba): Cloud Function que consulta o YouTube diretamente.
export const YT_FALLBACK_URL = 'https://us-central1-yout-download-jam.cloudfunctions.net/ytSearch';
