import { useState } from 'react';
import { Play, Heart, Plus, Check, X } from 'lucide-react';
import { usePlayer } from '../store/player';
import { useLib } from '../store/library';
import { useUI } from '../store/ui';
import { fmt } from '../lib/api';

function AddMenu({ track, onClose }) {
  const playlists = useLib((s) => s.playlists);
  const add = useLib((s) => s.addToPlaylist);
  const openCreate = useUI((s) => s.openCreate);
  const showToast = useUI((s) => s.showToast);
  const item = 'w-full flex items-center justify-between gap-2 rounded-md px-3 py-2 hover:bg-white/10 text-left';
  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div className="absolute right-2 top-full z-40 mt-1 w-60 max-h-72 overflow-y-auto rounded-xl bg-raise p-2 shadow-2xl text-sm">
        <button onClick={() => { openCreate(track); onClose(); }} className={`${item} font-semibold text-echo-soft`}><span className="flex items-center gap-2"><Plus size={16} /> Nova playlist</span></button>
        {playlists.map((p) => (
          <button key={p.id} onClick={() => { add(p.id, track); showToast(`Adicionada a ${p.name}`); onClose(); }} className={item}>
            <span className="truncate">{p.name}</span>
            {p.tracks.some((t) => t.id === track.id) && <Check size={16} className="text-echo shrink-0" />}
          </button>
        ))}
      </div>
    </>
  );
}

export default function TrackRow({ track, queue, n, onRemove }) {
  const { playTrack, current } = usePlayer();
  const active = current()?.id === track.id;
  const liked = useLib((s) => s.likes.some((t) => t.id === track.id));
  const toggleLike = useLib((s) => s.toggleLike);
  const showToast = useUI((s) => s.showToast);
  const [menu, setMenu] = useState(false);
  const act = 'md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 hover:text-white transition';

  return (
    <div className="group relative grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-2 px-1 sm:px-3 py-2 rounded-md hover:bg-raise">
      <button aria-label={"Reproduzir " + track.title} onClick={() => playTrack(track, queue)} className={`text-center ${active ? 'text-echo' : 'text-zinc-500'}`}>{track.videoId ? <Play size={16} fill="currentColor"/> : n}</button>
      <button aria-label={"Tocar " + track.title + " · " + track.artist.name} onClick={() => playTrack(track, queue)} className="flex items-center gap-3 min-w-0 text-left">
        <img src={track.album?.cover_small} alt="" className="w-11 h-11 rounded shrink-0 object-cover" />
        <span className="min-w-0">
          <span className={`block truncate font-medium ${active ? 'text-echo-soft' : ''}`}>{track.title}</span>
          <span className="block truncate text-sm text-zinc-400">{track.artist.name}</span>
        </span>
      </button>
      <div className="flex items-center gap-3 text-zinc-400">
        <button onClick={() => { toggleLike(track); showToast(liked ? "Removida das curtidas" : "Adicionada às curtidas"); }} aria-label="Curtir" className={liked ? 'text-echo' : act}><Heart size={18} fill={liked ? 'currentColor' : 'none'} /></button>
        <button onClick={() => setMenu(true)} aria-label="Adicionar à playlist" className={act}><Plus size={18} /></button>
        {onRemove && <button onClick={onRemove} aria-label="Remover da playlist" className={act}><X size={18} /></button>}
        <span className="hidden sm:block text-sm tabular-nums w-10 text-right">{fmt(track.duration)}</span>
      </div>
      {menu && <AddMenu track={track} onClose={() => setMenu(false)} />}
    </div>
  );
}
