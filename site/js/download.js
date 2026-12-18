import { convertToYout } from './convert.js';

// Download: leva ao yout.com no video certo (e na playlist, se houver). O usuario escolhe o formato la.
export function buildDownloadTarget(video) {
  const url = convertToYout(video);
  return url ? { url } : null;
}
