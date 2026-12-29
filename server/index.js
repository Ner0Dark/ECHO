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
// O YouTube Music usa, para as faixas de álbum, canais automáticos chamados "Artista - Topic" (áudio limpo, sem vinheta).
const pickVideo = (items = [], kind) => {
  if (kind === 'audio') return (items.find((i) => /- topic$/i.test(i.snippet?.channelTitle || '')) || items[0])?.id?.videoId ?? null;
  return items[0]?.id?.videoId ?? null;
};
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
app.get('/api/check', (_, res) => res.json({
  ok: true,
  youtube: Boolean(process.env.YT_KEY),
  downloads: Boolean(CODE || (authUrl && publicKey) || process.env.NODE_ENV !== 'production'),
}));

// Exigir uma sessão válida nas rotas de custo alto quando o login estiver configurado.
const authUrl = process.env.VITE_SUPABASE_URL;
const publicKey = process.env.VITE_SUPABASE_ANON_KEY;
app.use(['/api/downloader', '/api/yt-search', '/api/resolve'], async (req, res, next) => {
  if (!authUrl || !publicKey) {
    if (process.env.NODE_ENV === 'production' && !CODE && req.baseUrl === '/api/downloader') {
      return res.status(403).json({ error: 'Downloads por link exigem login configurado no servidor.' });
    }
    return next();
  }
  const token = req.get('authorization');
  if (!token?.startsWith('Bearer ')) return res.status(401).json({error: 'Entre novamente para continuar.'});
  try {
    const response = await fetch(new URL('/auth/v1/user',authUrl), {
      headers: { apikey: publicKey, Authorization: token },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok || !(await response.json()).id) return res.status(401).json({error:'Sessão inválida. Entre novamente.'});
    next();
  } catch { res.status(503).json({error:'Não foi possível verificar sua sessão.'}); }
});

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
    return u.protocol === 'https:' && !u.username && !u.password && !u.port &&
      ['youtube.com', 'www.youtube.com', 'music.youtube.com', 'm.youtube.com', 'youtu.be',
       'soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'].includes(u.hostname);
  } catch { return false; }
};


app.post('/api/downloader/info', express.json({ limit: '16kb' }), async (req, res) => {
  const { url } = req.body || {};
  if (!validDownloadUrl(url)) return res.status(400).json({ error: 'Use um link HTTPS do YouTube ou SoundCloud.' });
  try {
    const { stdout } = await runYtDlp(['--no-warnings', '--no-playlist', '--skip-download', '--dump-single-json', url]);
    const data = JSON.parse(stdout);
    res.json({ title: data.title || 'Conteúdo sem título', uploader: data.uploader || data.channel || '', extractor: data.extractor_key || data.extractor || '', thumbnail: data.thumbnail || '', duration: data.duration || null });
  } catch (e) { res.status(422).json({ error: e.message }); }
});

app.post('/api/downloader/download', express.json({ limit: '16kb' }), async (req, res) => {
  const { url, format = 'audio', quality = 'best' } = req.body || {};
  if (!validDownloadUrl(url)) return res.status(400).json({ error: 'Use um link HTTPS do YouTube ou SoundCloud.' });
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
// ---------- Busca no YouTube (segunda fonte, para o que a Deezer não tem) ----------
const isoSeconds = (d = '') => { const m = d.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const decode = (s = '') => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
// Transforma um vídeo do YouTube em uma "faixa" no mesmo formato da Deezer. O videoId já vem junto: tocar não gasta outra busca.
function toTrack(item, duration) {
  const sn = item.snippet || {};
  const channel = decode(sn.channelTitle || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
  let title = decode(sn.title || '');
  let artist = channel;
  const m = title.match(/^(.{1,60}?)\s[-–]\s(.+)$/); // "Artista - Música"
  if (m && !/topic$/i.test(sn.channelTitle || '')) { artist = m[1].trim(); title = m[2]; }
  title = title.replace(/\s*[(\[][^)\]]*(official|video|audio|lyrics?|letra|clipe|hd|4k|visuali[sz]er)[^)\]]*[)\]]/gi, '').trim() || decode(sn.title || '');
  const th = sn.thumbnails || {};
  const img = (k) => th[k]?.url;
  return {
    id: `yt:${item.id.videoId}`, videoId: item.id.videoId, title, duration,
    artist: { id: null, name: artist },
    album: { title: 'YouTube', cover_small: img('default'), cover_medium: img('medium'), cover_big: img('high'), cover_xl: img('maxres') || img('high') },
  };
}
app.get('/api/yt-search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  if (!q) return res.status(400).json({ error: 'Busca vazia' });
  try {
    const data = await cached(`yts:${q.toLowerCase()}`, async () => {
      const base = 'https://www.googleapis.com/youtube/v3';
      const j = await (await fetch(`${base}/search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&maxResults=15&q=${encodeURIComponent(q)}&key=${process.env.YT_KEY}`, { signal: AbortSignal.timeout(8000) })).json();
      if (j.error) { const e = new Error(j.error.message); e.quota = j.error.errors?.[0]?.reason === 'quotaExceeded'; throw e; }
      const items = (j.items || []).filter((i) => i.id?.videoId);
      const ids = items.map((i) => i.id.videoId).join(',');
      const det = ids ? await (await fetch(`${base}/videos?part=contentDetails&id=${ids}&key=${process.env.YT_KEY}`, { signal: AbortSignal.timeout(8000) })).json().catch(() => ({})) : {};
      const dur = Object.fromEntries((det.items || []).map((v) => [v.id, isoSeconds(v.contentDetails?.duration)]));
      // tira vídeos muito curtos ou longos demais (shorts, mixes, álbuns completos)
      return items.map((i) => toTrack(i, dur[i.id.videoId] || 0)).filter((t) => t.duration === 0 || (t.duration >= 45 && t.duration <= 900));
    });
    res.json({ data: data || [] });
  } catch (e) {
    console.error('yt-search:', e.message);
    res.status(e.quota ? 429 : 502).json({ error: e.quota ? 'Limite diário do YouTube atingido. Volte amanhã.' : 'Falha ao buscar no YouTube' });
  }
});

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
  const key = crypto.createHash('sha1').update(`${kind}${kind === 'audio' ? ':v2' : ''}:${artist}-${title}`).digest('hex'); // v2: escolha nova no modo só faixa
  let videoId = cget(key) ?? (await dbGet(key));
  if (!videoId) {
    const q = encodeURIComponent(`${artist} ${title} ${kind === 'audio' ? 'topic' : 'official video'}`);
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&maxResults=5&q=${q}&key=${process.env.YT_KEY}`;
    const j = await (await fetch(url, { signal: AbortSignal.timeout(8000) })).json();
    if (j.error) {
      console.error('YouTube:', j.error.message);
      return res.status(502).json({ error: j.error.errors?.[0]?.reason === 'quotaExceeded' ? 'Limite diário do YouTube atingido. Volte amanhã.' : 'Falha ao buscar o vídeo no YouTube' });
    }
    videoId = pickVideo(j.items, kind);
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
