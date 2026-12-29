import { playable, sourceFor } from '../lib/sources';
import { usePlayer } from '../store/player';
import { Play } from 'lucide-react';
import { Files } from '../components/Studio.jsx';
import { useState } from 'react';
import { Download, Link2, Music2, Video, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiFetch, capabilities } from '../lib/api';

function describeFailure(err) {
  if (err instanceof TypeError || err instanceof SyntaxError) return navigator.onLine
    ? 'O servidor não respondeu. Aguarde alguns segundos e tente novamente.'
    : 'Você está offline. Reconecte-se e tente novamente.';
  if (/sign in|bot|forbidden|unavailable|private video|403|copyright|restricted/i.test(err.message))
    return 'A plataforma não liberou este arquivo. Você ainda pode tentar ouvir pelo player oficial.';
  if (/yt-dlp|ERROR:|ffmpeg/i.test(err.message))
    return 'O servidor não conseguiu preparar o arquivo. Se o vídeo for seu, use a opção de download do YouTube Studio.';
  return err.message;
}

const sources = [
  { name: 'YouTube', note: 'Conteúdo próprio ou com permissão de download' },
  { name: 'SoundCloud', note: 'Faixas disponibilizadas para download' },
  { name: 'ECHO', note: 'Arquivos próprios e autorizados' },
  { name: 'Spotify / Deezer', note: 'Pesquisa e metadados; sem extração do áudio protegido' },
];

export default function Downloader() {
  const [url, setUrl] = useState('');
  const [format, setFormat] = useState('audio');
  const [quality, setQuality] = useState('best');
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const play = usePlayer(s => s.playTrack);
  const source = sourceFor(url);
  async function inspect(e) {
    e.preventDefault();
    setBusy(true); setError(''); setInfo(null); setMessage('');
    try {
      const response = await apiFetch('/api/downloader/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível analisar esse link.');
      setInfo(data);
    } catch (err) { setError(describeFailure(err)); }
    finally { setBusy(false); }
  }

  async function download() {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await apiFetch('/api/downloader/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, format, quality }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Falha no download.');
      }
      const blob = await response.blob();
      if (!blob.size || response.headers.get('content-type')?.includes('text/html')) throw new Error('Arquivo inválido. Tente novamente mais tarde.');
      const disposition = response.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="?([^";]+)"?/i);
      const filename = match?.[1] || `echo-download.${format === 'audio' ? 'mp3' : 'mp4'}`;
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      setMessage('Download preparado. Confira a pasta de downloads do navegador.');
    } catch (err) { setError(describeFailure(err)); }
    finally { setBusy(false); }
  }

  return (
    <section className="max-w-4xl mx-auto space-y-7">
      <header>
        <p className="text-xs uppercase tracking-[.25em] text-echo-soft font-bold">ECHO / BIBLIOTECA</p>
        <h1 className="text-3xl md:text-4xl font-extrabold mt-2">Arquivos e downloads</h1>
        <p className="text-zinc-400 mt-2">Seus conteúdos autorizados, em um só lugar.</p>
      </header>
      <Files/>
      {!capabilities.downloads ? <section className="files space-y-3">
        <h2 className="text-xl font-bold">Downloads por link</h2>
        <p className="text-zinc-300">Aguardando a configuração do login no servidor. Você pode importar arquivos autorizados e exportar sua biblioteca em ZIP.</p>
      </section> : <>
      <h2 className="text-xl font-bold">Download autorizado por link</h2>

      <form onSubmit={inspect} className="bg-panel border border-white/5 rounded-2xl p-4 md:p-6 space-y-4">
        <label className="block text-sm font-semibold" htmlFor="download-url">Link do conteúdo</label>
        <div className="flex gap-2 bg-raise rounded-xl p-2">
          <Link2 className="text-zinc-400 shrink-0 self-center ml-2" size={20} />
          <input id="download-url" type="url" disabled={busy} required value={url} onChange={(e) => { setUrl(e.target.value); setInfo(null); setError(''); setMessage(''); }}
            placeholder="Link do YouTube ou SoundCloud"
            className="min-w-0 flex-1 bg-transparent outline-none text-sm py-2 placeholder:text-zinc-500" />
        </div>
        {source && <button type="button" className="pill primary" onClick={() => { setError(''); play(playable(url)); }}>
          <Play size={16}/> Tocar no Echo
        </button>}
        {source?.name === 'YouTube' && <p className="text-sm text-zinc-300">
          O player reproduz o vídeo online. O link não garante um arquivo para download.
          Se o vídeo é seu, você também pode baixá-lo no <a className="underline text-echo-soft" href="https://studio.youtube.com/" target="_blank" rel="noreferrer">YouTube Studio</a>.
        </p>}
        <button disabled={busy} className="w-full sm:w-auto px-6 py-3 rounded-xl bg-echo hover:bg-violet-500 disabled:opacity-50 font-bold flex items-center justify-center gap-2">
          {busy ? <Loader2 className="animate-spin" size={18}/> : <Link2 size={18}/>} Verificar download
        </button>
        {busy && <p role="status" className="text-sm text-zinc-300">{info ? 'Preparando o arquivo…' : 'Verificando o link…'}</p>}
      </form>

      {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200 flex gap-2"><AlertCircle size={20} className="shrink-0"/>{error}</div>}
      {message && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-200 flex gap-2"><CheckCircle2 size={20}/>{message}</div>}

      {info && <div className="bg-panel border border-white/5 rounded-2xl p-4 md:p-6 space-y-5">
        <div className="flex gap-4 items-center">
          {info.thumbnail && <img src={info.thumbnail} alt="" className="w-24 h-24 rounded-xl object-cover bg-raise"/>}
          <div className="min-w-0"><h2 className="font-bold text-lg line-clamp-2">{info.title}</h2>
            <p className="text-sm text-zinc-400 mt-1">{info.uploader || info.extractor || 'Fonte compatível'}</p>
            {info.duration && <p className="text-xs text-zinc-500 mt-1">{Math.floor(info.duration / 60)}:{String(Math.floor(info.duration % 60)).padStart(2,'0')}</p>}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <button type="button" onClick={() => setFormat('audio')} className={`rounded-xl p-4 border flex items-center gap-3 ${format === 'audio' ? 'border-echo bg-echo/10' : 'border-white/10 bg-raise'}`}><Music2/> <span className="font-semibold">Áudio MP3</span></button>
          <button type="button" onClick={() => setFormat('video')} className={`rounded-xl p-4 border flex items-center gap-3 ${format === 'video' ? 'border-echo bg-echo/10' : 'border-white/10 bg-raise'}`}><Video/> <span className="font-semibold">Vídeo MP4</span></button>
        </div>
        <div>
          <label className="text-sm text-zinc-400 block mb-2" htmlFor="quality">Qualidade</label>
          <select id="quality" value={quality} onChange={(e) => setQuality(e.target.value)} className="w-full bg-raise rounded-xl p-3 outline-none">
            <option value="best">Melhor disponível</option>
            <option value="1080">Até 1080p</option>
            <option value="720">Até 720p</option>
            <option value="480">Até 480p</option>
          </select>
        </div>
        <button type="button" onClick={download} disabled={busy} className="w-full rounded-xl bg-echo hover:bg-violet-500 disabled:opacity-50 p-4 font-bold flex items-center justify-center gap-2">
          {busy ? <Loader2 className="animate-spin"/> : <Download/>} {busy ? 'Preparando arquivo...' : 'Baixar conteúdo'}
        </button>
        <p className="text-xs text-zinc-500">Use somente conteúdos próprios, licenciados ou cujo download tenha sido autorizado. O navegador iniciará o salvamento quando o arquivo estiver pronto.</p>
      </div>}

      <div className="bg-panel rounded-2xl p-5 space-y-3">
        <h3 className="font-bold">Fontes e integrações</h3>
        <div className="flex justify-between gap-3 py-2 text-sm">
          <a href="https://lucida.to/" target="_blank" rel="noopener noreferrer" className="text-echo-soft underline">Lucida ↗</a>
          <span className="text-zinc-400 text-right">Site externo · abre em outra aba</span>
        </div>
        {sources.map((source) => <div key={source.name} className="flex justify-between gap-3 py-2 border-b border-white/5 last:border-0">
          <span className="font-medium text-sm">{source.name}</span><span className="text-xs text-zinc-500 text-right">{source.note}</span>
        </div>)}
        <p className="text-xs text-zinc-500">Spotify e Deezer podem ser usados para pesquisa e identificação de faixas. O ECHO não extrai nem contorna a proteção dos áudios do catálogo desses serviços.</p>
      </div>
      </>}
    </section>
  );
}
