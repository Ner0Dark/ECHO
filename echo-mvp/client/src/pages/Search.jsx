import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { get } from '../lib/api';
import TrackRow from '../components/TrackRow.jsx';

export default function Search() {
  const [params] = useSearchParams();
  const fromUrl = params.get('q') || '';
  const [q, setQ] = useState(fromUrl);
  const [tracks, setTracks] = useState([]);
  const [state, setState] = useState('idle'); // idle | loading | done | error

  useEffect(() => { setQ(fromUrl); }, [fromUrl]);

  useEffect(() => {
    if (!q.trim()) { setTracks([]); setState('idle'); return; }
    setState('loading');
    let live = true;
    const t = setTimeout(() => {
      get(`/api/search?q=${encodeURIComponent(q.trim())}`)
        .then((r) => { if (live) { setTracks(r.data || []); setState('done'); } })
        .catch(() => live && setState('error'));
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  return (
    <div>
      <input
        autoFocus value={q} onChange={(e) => setQ(e.target.value)} type="search"
        placeholder="O que você quer ouvir?" aria-label="Buscar músicas"
        className="w-full max-w-lg bg-raise rounded-full px-5 py-3 outline-none focus:ring-2 ring-echo mb-6"
      />
      {state === 'idle' && <p className="text-zinc-400">Busque por músicas, artistas ou álbuns.</p>}
      {state === 'loading' && Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 mb-2 rounded-md bg-raise animate-pulse" />)}
      {state === 'error' && <p className="text-zinc-400">Não foi possível buscar agora. Tente de novo em instantes.</p>}
      {state === 'done' && !tracks.length && <p className="text-zinc-400">Nada encontrado para “{q}”.</p>}
      {state === 'done' && tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={tracks} n={i + 1} />)}
    </div>
  );
}
