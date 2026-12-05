import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());

// ---------- Cache em memória (Deezer) ----------
const cache = new Map();
async function cached(key, fn) {
  if (cache.has(key)) return cache.get(key);
  const data = await fn();
  if (data) cache.set(key, data);
  return data;
}
const deezer = (p) => fetch(`https://api.deezer.com${p}`).then((r) => r.json());

// ---------- Código de acesso ----------
const CODE = process.env.ACCESS_CODE;
const allowed = (req) => !CODE || req.get('x-echo-code') === CODE;
app.get('/api/check', (req, res) => (allowed(req) ? res.json({ ok: true }) : res.status(401).json({ error: 'Código inválido' })));
app.use('/api', (req, res, next) => (allowed(req) ? next() : res.status(401).json({ error: 'Código de acesso inválido' })));

// ---------- Cache permanente das buscas do YouTube (Supabase, opcional) ----------
const SB = process.env.SUPABASE_URL;
const SBK = process.env.SUPABASE_KEY;
const sb = (p, init = {}) =>
  fetch(`${SB}/rest/v1/${p}`, {
    ...init,
    headers: { apikey: SBK, Authorization: `Bearer ${SBK}`, 'Content-Type': 'application/json', ...init.headers },
  });
async function dbGet(key) {
  if (!SB) return null;
  try { const j = await (await sb(`resolve_cache?key=eq.${key}&select=video_id`)).json(); return j[0]?.video_id ?? null; } catch { return null; }
}
async function dbSet(key, video_id) {
  if (!SB) return;
  try { await sb('resolve_cache', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ key, video_id }) }); } catch {}
}

// ---------- Rotas ----------
app.get('/api/chart', async (_, res) => res.json(await cached('chart', () => deezer('/chart'))));

app.get('/api/search', async (req, res) => {
  const q = encodeURIComponent(req.query.q || '');
  res.json(await cached(`s:${q}`, () => deezer(`/search?q=${q}&limit=30`)));
});

app.get('/api/genres', async (_, res) => {
  const g = await cached('genres', () => deezer('/genre'));
  res.json({ data: (g.data || []).filter((x) => x.id !== 0) });
});

app.get('/api/genre/:id', async (req, res) => {
  const id = req.params.id;
  res.json(await cached(`genre:${id}`, async () => {
    const [g, c] = await Promise.all([deezer(`/genre/${id}`), deezer(`/chart/${id}/tracks?limit=50`)]);
    return { name: g.name, tracks: c.data || [] };
  }));
});

app.get('/api/radio', async (req, res) => {
  const id = req.query.artist;
  const data = await cached(`radio:${id}`, async () => {
    const [radio, rel] = await Promise.all([deezer(`/artist/${id}/radio?limit=20`), deezer(`/artist/${id}/related?limit=4`)]);
    const tops = await Promise.all((rel.data || []).map((a) => deezer(`/artist/${a.id}/top?limit=4`)));
    const all = [...(radio.data || []), ...tops.flatMap((t) => t.data || [])];
    const seen = new Set();
    return all.filter((t) => t.album && !seen.has(t.id) && seen.add(t.id)).sort(() => Math.random() - 0.5);
  });
  res.json({ data: data || [] });
});

// kind=clip -> clipe oficial | kind=audio -> só a faixa. Só gasta cota do YouTube se ainda não estiver em cache.
app.get('/api/resolve', async (req, res) => {
  const { title, artist, kind = 'clip' } = req.query;
  const key = crypto.createHash('sha1').update(`${kind}:${artist}-${title}`).digest('hex');
  try {
    let videoId = cache.get(key) ?? (await dbGet(key));
    if (!videoId) {
      const suffix = kind === 'audio' ? 'official audio' : 'official video';
      const q = encodeURIComponent(`${artist} ${title} ${suffix}`);
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&maxResults=1&q=${q}&key=${process.env.YT_KEY}`;
      const j = await fetch(url).then((r) => r.json());
      if (j.error) throw new Error(j.error.message);
      videoId = j.items?.[0]?.id?.videoId ?? null;
      if (videoId) { dbSet(key, videoId); }
    }
    if (videoId) cache.set(key, videoId);
    res.json({ videoId });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------- Entrega o site (client/dist) ----------
const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.use((_, res) => res.sendFile(path.join(dist, 'index.html')));

app.listen(process.env.PORT || 3001, () => console.log('ECHO no ar'));
