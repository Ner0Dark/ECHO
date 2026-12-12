import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import crypto from 'crypto';
import os from 'os';
import fs from 'fs';
import { spawn } from 'child_process';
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


// ---------- ECHO Downloader (yt-dlp + FFmpeg instalados no servidor) ----------
const YTDLP = process.env.YTDLP_PATH || 'yt-dlp';
const runYtDlp = (args, timeout = 120000) => new Promise((resolve, reject) => {
  const child = spawn(YTDLP, args, { windowsHide: true });
  let stdout = ''; let stderr = '';
  const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Tempo limite excedido ao processar o link.')); }, timeout);
  child.stdout.on('data', (d) => { stdout += d.toString(); });
  child.stderr.on('data', (d) => { stderr += d.toString(); });
  child.on('error', (e) => { clearTimeout(timer); reject(new Error(`Não foi possível iniciar yt-dlp. Instale-o no servidor. (${e.message})`)); });
  child.on('close', (code) => {
    clearTimeout(timer);
    if (code !== 0) return reject(new Error(stderr.slice(-1200) || `yt-dlp encerrou com código ${code}`));
    resolve({ stdout, stderr });
  });
});
const validDownloadUrl = (value) => {
  try {
    const u = new URL(value);
    return ['http:', 'https:'].includes(u.protocol) && !['localhost', '127.0.0.1', '::1'].includes(u.hostname);
  } catch { return false; }
};
const isSpotifyOrDeezer = (value) => {
  const host = new URL(value).hostname.toLowerCase();
  return host === 'spotify.com' || host.endsWith('.spotify.com') || host === 'deezer.com' || host.endsWith('.deezer.com');
};

app.post('/api/downloader/info', express.json({ limit: '16kb' }), async (req, res) => {
  const { url } = req.body || {};
  if (!validDownloadUrl(url)) return res.status(400).json({ error: 'Informe um endereço HTTP ou HTTPS válido.' });
  if (isSpotifyOrDeezer(url)) return res.status(400).json({ error: 'Spotify e Deezer permitem pesquisa e metadados, mas não a extração dos áudios protegidos. Use uma fonte que disponibilize o arquivo para download autorizado.' });
  try {
    const { stdout } = await runYtDlp(['--no-warnings', '--no-playlist', '--skip-download', '--dump-single-json', '--no-check-certificates', url]);
    const data = JSON.parse(stdout);
    res.json({ title: data.title || 'Conteúdo sem título', uploader: data.uploader || data.channel || '', extractor: data.extractor_key || data.extractor || '', thumbnail: data.thumbnail || '', duration: data.duration || null });
  } catch (e) { res.status(422).json({ error: e.message }); }
});

app.post('/api/downloader/download', express.json({ limit: '16kb' }), async (req, res) => {
  const { url, format = 'audio', quality = 'best' } = req.body || {};
  if (!validDownloadUrl(url)) return res.status(400).json({ error: 'Informe um endereço HTTP ou HTTPS válido.' });
  if (isSpotifyOrDeezer(url)) return res.status(400).json({ error: 'Não é possível baixar áudio protegido do Spotify ou Deezer. Utilize arquivos disponibilizados legalmente para download.' });
  if (!['audio', 'video'].includes(format) || !['best', '1080', '720', '480'].includes(quality)) return res.status(400).json({ error: 'Formato ou qualidade inválidos.' });

  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'echo-download-'));
  const output = path.join(dir, '%(title).100B [%(id)s].%(ext)s');
  const args = ['--no-warnings', '--no-playlist', '--no-progress', '--restrict-filenames', '-o', output];
  if (format === 'audio') args.push('-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '0');
  else {
    const cap = quality === 'best' ? '' : `[height<=${quality}]`;
    args.push('-f', cap ? `bv*${cap}+ba/b${cap}` : 'bv*+ba/b', '--merge-output-format', 'mp4');
  }
  args.push(url);
  try {
    await runYtDlp(args, 15 * 60 * 1000);
    const files = await fs.promises.readdir(dir);
    const file = files.map((name) => path.join(dir, name)).find((name) => fs.existsSync(name) && fs.statSync(name).isFile());
    if (!file) throw new Error('O site não retornou um arquivo para download.');
    const stat = await fs.promises.stat(file);
    if (stat.size > 500 * 1024 * 1024) throw new Error('Arquivo maior que o limite de 500 MB.');
    const filename = path.basename(file).replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', format === 'audio' ? 'audio/mpeg' : 'video/mp4');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    const stream = fs.createReadStream(file);
    stream.on('close', () => fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}));
    stream.on('error', () => fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}));
    stream.pipe(res);
  } catch (e) {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
    if (!res.headersSent) res.status(422).json({ error: e.message });
  }
});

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

// kind=clip -> clipe oficial | kind=audio -> só a faixa. Só gasta cot a do YouTube se ainda não estiver em cache.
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
