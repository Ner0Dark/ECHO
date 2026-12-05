import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1); // IP real do visitante atrás do Render
app.disable('x-powered-by');
app.use(cors());
app.use((_, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // O player do YouTube precisa receber a origem da página (evita o erro 153)
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---------- Cache em memória com validade e limite de tamanho ----------
const cache = new Map();
const HOUR = 3600_000;
const cget = (k) => {
  const e = cache.get(k);
  if (!e) return undefined;
  if (e.exp < Date.now()) { cache.delete(k); return undefined; }
  return e.v;
};
const cset = (k, v, ttl = HOUR) => {
  if (cache.size >= 2000) cache.delete(cache.keys().next().value);
  cache.set(k, { v, exp: Date.now() + ttl });
};
async function cached(key, fn, ttl) {
  const hit = cget(key);
  if (hit !== undefined) return hit;
  const v = await fn();
  if (v) cset(key, v, ttl);
  return v;
}

const deezer = async (p) => {
  const j = await (await fetch(`https://api.deezer.com${p}`, { signal: AbortSignal.timeout(8000) })).json();
  if (j.error) throw new Error(j.error.message || 'Erro na Deezer');
  return j;
};
const none = () => ({ data: [] });
const num = (v) => (/^\d{1,12}$/.test(String(v)) ? String(v) : null);
// Garante que um erro numa rota vire resposta JSON, e não derrube o servidor
const h = (fn) => (req, res) => fn(req, res).catch((e) => { console.error(e.message); res.status(502).json({ error: 'Falha ao consultar o catálogo' }); });

app.get('/healthz', (_, res) => res.send('ok'));

// ---------- Código de acesso (com limite de tentativas erradas) ----------
const CODE = process.env.ACCESS_CODE;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const fails = new Map();
const guard = (req, res, next) => {
  if (!CODE) return next();
  const f = fails.get(req.ip);
  const recent = f && Date.now() - f.t < 60_000;
  if (recent && f.n >= 10) return res.status(429).json({ error: 'Muitas tentativas. Espere um minuto.' });
  if (crypto.timingSafeEqual(sha(req.get('x-echo-code') || ''), sha(CODE))) { fails.delete(req.ip); return next(); }
  fails.set(req.ip, { n: (recent ? f.n : 0) + 1, t: Date.now() });
  res.status(401).json({ error: 'Código de acesso inválido' });
};
app.use('/api', guard);
app.get('/api/check', (_, res) => res.json({ ok: true }));

// ---------- Cache permanente das buscas do YouTube (Supabase, opcional) ----------
const SB = process.env.SUPABASE_URL;
const SBK = process.env.SUPABASE_KEY || '';
const sb = (p, init = {}) =>
  fetch(`${SB}/rest/v1/${p}`, {
    ...init,
    signal: AbortSignal.timeout(5000),
    headers: {
      apikey: SBK,
      ...(SBK.startsWith('eyJ') ? { Authorization: `Bearer ${SBK}` } : {}), // chaves novas (sb_secret_) usam só o apikey
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
async function dbGet(key) {
  if (!SB) return null;
  try { const j = await (await sb(`resolve_cache?key=eq.${key}&select=video_id`)).json(); return j[0]?.video_id ?? null; } catch { return null; }
}
async function dbSet(key, video_id) {
  if (!SB) return;
  try { await sb('resolve_cache', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ key, video_id }) }); } catch { /* o cache é opcional */ }
}

// ---------- Rotas ----------
app.get('/api/chart', h(async (_, res) => res.json(await cached('chart', () => deezer('/chart')))));

app.get('/api/search', h(async (req, res) => {
  const q = encodeURIComponent(String(req.query.q || '').slice(0, 100));
  res.json(await cached(`s:${q}`, () => deezer(`/search?q=${q}&limit=30`)));
}));

app.get('/api/genres', h(async (_, res) => {
  const g = await cached('genres', () => deezer('/genre'), 24 * HOUR);
  res.json({ data: (g.data || []).filter((x) => x.id !== 0) });
}));

app.get('/api/genre/:id', h(async (req, res) => {
  const id = num(req.params.id);
  if (!id) return res.status(400).json({ error: 'Estilo inválido' });
  res.json(await cached(`genre:${id}`, async () => {
    const [g, c] = await Promise.all([deezer(`/genre/${id}`), deezer(`/chart/${id}/tracks?limit=50`)]);
    return { name: g.name, tracks: c.data || [] };
  }));
}));

app.get('/api/radio', h(async (req, res) => {
  const id = num(req.query.artist);
  if (!id) return res.status(400).json({ error: 'Artista inválido' });
  const data = await cached(`radio:${id}`, async () => {
    const [radio, rel] = await Promise.all([deezer(`/artist/${id}/radio?limit=20`).catch(none), deezer(`/artist/${id}/related?limit=4`).catch(none)]);
    const tops = await Promise.all((rel.data || []).map((a) => deezer(`/artist/${a.id}/top?limit=4`).catch(none)));
    const all = [...(radio.data || []), ...tops.flatMap((t) => t.data || [])];
    const seen = new Set();
    return all.filter((t) => t.album && t.artist && !seen.has(t.id) && seen.add(t.id)).sort(() => Math.random() - 0.5);
  });
  res.json({ data: data || [] });
}));

// kind=clip -> clipe oficial | kind=audio -> só a faixa. Só gasta cota do YouTube se ainda não estiver em cache.
app.get('/api/resolve', h(async (req, res) => {
  const title = String(req.query.title || '').slice(0, 200);
  const artist = String(req.query.artist || '').slice(0, 200);
  const kind = req.query.kind === 'audio' ? 'audio' : 'clip';
  if (!title || !artist) return res.status(400).json({ error: 'Faixa inválida' });
  const key = crypto.createHash('sha1').update(`${kind}:${artist}-${title}`).digest('hex');
  let videoId = cget(key) ?? (await dbGet(key));
  if (!videoId) {
    const q = encodeURIComponent(`${artist} ${title} ${kind === 'audio' ? 'official audio' : 'official video'}`);
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&maxResults=1&q=${q}&key=${process.env.YT_KEY}`;
    const j = await (await fetch(url, { signal: AbortSignal.timeout(8000) })).json();
    if (j.error) {
      console.error('YouTube:', j.error.message);
      return res.status(502).json({ error: j.error.errors?.[0]?.reason === 'quotaExceeded' ? 'Limite diário do YouTube atingido. Volte amanhã.' : 'Falha ao buscar o vídeo no YouTube' });
    }
    videoId = j.items?.[0]?.id?.videoId ?? null;
    if (videoId) dbSet(key, videoId);
  }
  if (videoId) cset(key, videoId, 7 * 24 * HOUR);
  res.json({ videoId });
}));

app.use('/api', (_, res) => res.status(404).json({ error: 'Rota não encontrada' }));
app.use((err, _req, res, _next) => { console.error(err.message); res.status(500).json({ error: 'Erro interno' }); });

// ---------- Entrega o site (client/dist) ----------
const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist, {
  setHeaders: (res, p) => res.setHeader('Cache-Control', p.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache'),
}));
app.use((req, res) => {
  if (path.extname(req.path)) return res.status(404).end(); // arquivo que não existe (não devolve a página inicial)
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(dist, 'index.html'));
});

process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e?.message || e));
app.listen(process.env.PORT || 3001, () => console.log('ECHO no ar'));
