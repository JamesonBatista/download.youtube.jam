import { onRequest } from 'firebase-functions/v2/https';
import { handle } from './handler.js';

export const ytSearch = onRequest({ region: 'us-central1', maxInstances: 5 }, async (req, res) => {
  const r = await handle({ method: req.method, origin: req.get('origin'), q: req.query.q });
  res.set(r.headers);
  if (r.body === null) return res.status(r.status).end();
  res.status(r.status).json(r.body);
});
