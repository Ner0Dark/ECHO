import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());

const cache = new Map();
async function cached(key, fn) {
  if (cache.has(key)) return cache.get(key);
  const data = await fn();
  if (data) cache.set(key, data);
  return data;
}
const deezer = (path) => fetch(`https://api.deezer.com${path}`).then((r) => r.json());

app.get('/api/chart', async (_, res) => res.json(await cached('chart', () => deezer('/chart'))));

app.get('/api/search', async (req, res) => {
  const q = encodeURIComponent(req.query.q || '');
  res.json(await cached(`s:${q}`, () => deezer(`/search?q=${q}&limit=30`)));
});

// Estilos musicais
app.get('/api/genres', async (_, res) => {
  const g = await cached('genres', () => deezer('/genre'));
  res.json({ data: (g.data || []).filter((x) => x.id !== 0) });
});

// Mais tocadas de um estilo
app.get('/api/genre/:id', async (req, res) => {
  const id = req.params.id;
  const data = await cached(`genre:${id}`, async () => {
    const [g, c] = await Promise.all([deezer(`/genre/${id}`), deezer(`/chart/${id}/tracks?limit=50`)]);
    return { name: g.name, tracks: c.data || [] };
  });
  res.json(data);
});

// Músicas parecidas: rádio do artista + top de artistas relacionados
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

// kind=clip -> clipe oficial | kind=audio -> só a faixa
app.get('/api/resolve', async (req, res) => {
  const { title, artist, kind = 'clip' } = req.query;
  const suffix = kind === 'audio' ? 'official audio' : 'official video';
  try {
    const videoId = await cached(`r:${kind}:${artist}-${title}`, async () => {
      const q = encodeURIComponent(`${artist} ${title} ${suffix}`);
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&maxResults=1&q=${q}&key=${process.env.YT_KEY}`;
      const j = await fetch(url).then((r) => r.json());
      if (j.error) throw new Error(j.error.message);
      return j.items?.[0]?.id?.videoId ?? null;
    });
    res.json({ videoId });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.use((_, res) => res.sendFile(path.join(dist, 'index.html')));

app.listen(process.env.PORT || 3001, () => console.log('ECHO no ar'));
