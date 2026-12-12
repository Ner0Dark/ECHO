import { useEffect, useState } from 'react';
import { Plus, Check, X } from 'lucide-react';
import { get, fmt } from '../lib/api';
import { useLib } from '../store/library';
import { useUI } from '../store/ui';

// Painel para adicionar músicas sem sair da playlist: busca, ou sugestões parecidas com o que já está nela
export default function AddSongs({ pid, liked, tracks, onClose }) {
  const add = useLib((s) => s.addToPlaylist);
  const toggleLike = useLib((s) => s.toggleLike);
  const showToast = useUI((s) => s.showToast);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [state, setState] = useState('idle'); // idle | loading | done | error
  const seed = tracks[0]?.artist?.id;

  useEffect(() => {
    const query = q.trim();
    if (!query && !seed) { setResults([]); setState('idle'); return; }
    let live = true;
    setState('loading');
    const url = query ? `/api/search?q=${encodeURIComponent(query)}` : `/api/radio?artist=${seed}`;
    const t = setTimeout(() => {
      get(url)
        .then((r) => { if (live) { setResults((r.data || []).filter((x) => x.album).slice(0, 20)); setState('done'); } })
        .catch(() => live && setState('error'));
    }, query ? 400 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q, seed]);

  const toggle = (t, has) => {
    if (liked) { toggleLike(t); showToast(has ? 'Removida das curtidas' : 'Adicionada às curtidas'); }
    else if (!has) { add(pid, t); showToast('Adicionada à playlist'); }
  };

  return (
    <div className="mb-6 rounded-xl bg-raise/60 p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold">{liked ? 'Curtir músicas' : 'Adicionar músicas'}</h2>
        <button onClick={onClose} aria-label="Fechar" className="text-zinc-400 hover:text-white transition"><X size={20} /></button>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus type="search" aria-label="Buscar músicas para adicionar"
        placeholder="Buscar músicas ou artistas" className="w-full rounded-full bg-ink px-4 py-2.5 outline-none focus:ring-2 ring-echo mb-3" />
      {!q.trim() && state === 'done' && <p className="text-xs text-zinc-400 mb-2">Sugestões parecidas com esta playlist</p>}
      {state === 'idle' && <p className="text-sm text-zinc-400">Busque uma música ou artista para adicionar.</p>}
      {state === 'loading' && <p className="text-sm text-zinc-400">Buscando…</p>}
      {state === 'error' && <p className="text-sm text-zinc-400">Não foi possível buscar agora.</p>}
      {state === 'done' && !results.length && <p className="text-sm text-zinc-400">Nada encontrado.</p>}
      <div className="max-h-96 overflow-y-auto">
        {state === 'done' && results.map((t) => {
          const has = tracks.some((x) => x.id === t.id);
          return (
            <div key={t.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-raise">
              <img src={t.album?.cover_small} alt="" className="w-10 h-10 rounded shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{t.title}</p>
                <p className="truncate text-sm text-zinc-400">{t.artist?.name}</p>
              </div>
              <span className="hidden sm:block text-sm text-zinc-400 tabular-nums">{fmt(t.duration)}</span>
              <button onClick={() => toggle(t, has)} disabled={has && !liked} aria-label={has ? 'Já adicionada' : 'Adicionar'}
                className={`w-9 h-9 rounded-full grid place-items-center transition ${has ? 'bg-echo text-white' : 'border border-white/20 hover:bg-white/10'} disabled:cursor-default`}>
                {has ? <Check size={18} /> : <Plus size={18} />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
