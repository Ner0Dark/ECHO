import { sourceFor } from '../lib/sources';
import { usePlayer } from '../store/player';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SquarePlay as Youtube } from 'lucide-react';
import { get, apiFetch, capabilities } from '../lib/api';
import TrackRow from '../components/TrackRow.jsx';

export default function Search() {
  const play = usePlayer(s => s.playTrack);
  const [params] = useSearchParams();
  const fromUrl = params.get('q') || '';
  const [q, setQ] = useState(fromUrl);
  const [tracks, setTracks] = useState([]);
  const [state, setState] = useState('idle'); // idle | loading | done | error
  const [yt, setYt] = useState({ state: 'idle', tracks: [], msg: '' }); // idle | loading | done | error

  useEffect(() => { setQ(fromUrl); }, [fromUrl]);

  useEffect(() => {
    setYt({ state: 'idle', tracks: [], msg: '' });
    if (!q.trim() || /^https?:/i.test(q.trim())) { setTracks([]); setState('idle'); return; }
    setState('loading');
    let live = true;
    const t = setTimeout(() => {
      get(`/api/search?q=${encodeURIComponent(q.trim())}`)
        .then((r) => { if (live) { setTracks(r.data || []); setState('done'); } })
        .catch(() => live && setState('error'));
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  // Só busca no YouTube quando a pessoa pede: cada busca gasta uma das 100 do dia
  const searchYoutube = async () => {
    setYt({ state: 'loading', tracks: [], msg: '' });
    try {
      const r = await apiFetch(`/api/yt-search?q=${encodeURIComponent(q.trim())}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Falha ao buscar no YouTube');
      setYt({ state: 'done', tracks: j.data || [], msg: '' });
    } catch (e) {
      setYt({ state: 'error', tracks: [], msg: e.message });
    }
  };

  const source = sourceFor(q);
  return (
    <div>
      <h1 className="text-3xl mb-5 font-bold">Buscar</h1>
      <input
        autoFocus value={q} onChange={(e) => setQ(e.target.value)} type="search"
        placeholder="Música, artista ou link" aria-label="Buscar músicas"
        className="w-full max-w-lg bg-raise rounded-full px-5 py-3 outline-none focus:ring-2 ring-echo mb-6"
      />
      {/^https?:/i.test(q.trim()) ? (source ? <button className="pill primary" onClick={() => play({id: source.src, external:q.trim(), title:source.name})}>Abrir player do {source.name}</button> : <p>Confira o link público e use o endereço completo.</p>) : state === 'idle' && <p className="text-zinc-400">Cole um link público do YouTube, Spotify ou SoundCloud.</p>}
      {q.trim() && !/^https?:/i.test(q.trim()) && <div className="mb-6">
        <p className="mb-3 text-sm text-zinc-300">Busque na plataforma e cole aqui o link da faixa para ouvir.</p>
        <div className="flex flex-wrap gap-2">
          {[['YouTube','https://www.youtube.com/results?search_query='],['Spotify','https://open.spotify.com/search/'],['SoundCloud','https://soundcloud.com/search/sounds?q=']].map(([name, base]) =>
            <a className="pill" target="_blank" rel="noreferrer" key={name} href={base + encodeURIComponent(q.trim())}>{name} ↗</a>)}
        </div>
      </div>}
      {state === 'loading'  && Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 mb-2 rounded-md bg-raise animate-pulse" />)}
      {state === 'error' && <p className="text-zinc-400">Não foi possível buscar agora. Tente de novo em instantes.</p>}
      {state === 'done' && !tracks.length && <p className="text-zinc-400">Nada encontrado para “{q}” no catálogo principal.</p>}
      {state === 'done' && tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={tracks} n={i + 1} />)}

      {capabilities.youtube && (state === 'done' || state === 'error') && (
        <section className="mt-8">
          {yt.state === 'idle' && (
            <button onClick={searchYoutube} className="flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 font-semibold hover:bg-white/10 active:scale-95 transition">
              <Youtube size={18} /> {tracks.length ? 'Não achou? Buscar no YouTube' : 'Buscar no YouTube'}
            </button>
          )}
          {yt.state === 'loading' && <p className="text-zinc-400">Buscando no YouTube…</p>}
          {yt.state === 'error' && <p className="text-zinc-400">{yt.msg}</p>}
          {yt.state === 'done' && (
            <>
              <h2 className="text-xl font-bold mb-2">Do YouTube</h2>
              {!yt.tracks.length && <p className="text-zinc-400">Nada encontrado no YouTube também.</p>}
              {yt.tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={yt.tracks} n={i + 1} />)}
              {!!yt.tracks.length && <p className="mt-3 text-xs text-zinc-500">Nomes e capas vêm do próprio vídeo e podem não ser exatos. Estas faixas não têm rádio automática.</p>}
            </>
          )}
        </section>
      )}
    </div>
  );
}
