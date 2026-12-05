import { useParams, useNavigate } from 'react-router-dom';
import { Play, Shuffle, Trash2, Camera, Heart } from 'lucide-react';
import { useLib } from '../store/library';
import { usePlayer } from '../store/player';
import { fileToCover } from '../lib/image';
import TrackRow from '../components/TrackRow.jsx';

export default function Playlist({ liked }) {
  const { id } = useParams();
  const nav = useNavigate();
  const lib = useLib();
  const playTrack = usePlayer((s) => s.playTrack);
  const pl = liked ? { id: 'liked', name: 'Músicas curtidas', tracks: lib.likes } : lib.playlists.find((p) => p.id === id);
  if (!pl) return <p className="text-zinc-400">Playlist não encontrada.</p>;

  const play = (shuffle) => {
    if (!pl.tracks.length) return;
    usePlayer.setState({ shuffle });
    const t = shuffle ? pl.tracks[Math.floor(Math.random() * pl.tracks.length)] : pl.tracks[0];
    playTrack(t, pl.tracks);
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 sm:gap-6 mb-8">
        <label className={`relative w-44 h-44 sm:w-48 sm:h-48 shrink-0 rounded-xl overflow-hidden bg-raise grid place-items-center shadow-2xl group ${liked ? '' : 'cursor-pointer'}`}>
          {liked ? <span className="w-full h-full grid place-items-center bg-gradient-to-br from-echo to-[var(--tint)]"><Heart size={64} fill="#fff" /></span>
            : pl.cover ? <img src={pl.cover} alt="" className="w-full h-full object-cover" /> : <Camera size={40} className="text-zinc-500" />}
          {!liked && (
            <>
              <span className="absolute inset-0 bg-black/60 grid place-items-center opacity-0 group-hover:opacity-100 transition text-sm font-semibold"><Camera className="mb-1" />Trocar imagem</span>
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => e.target.files[0] && lib.updatePlaylist(pl.id, { cover: await fileToCover(e.target.files[0]) })} />
            </>
          )}
        </label>
        <div className="min-w-0 w-full">
          <p className="text-sm text-zinc-300">Playlist</p>
          {liked ? <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">{pl.name}</h1> : (
            <input key={pl.id} defaultValue={pl.name} maxLength={60} aria-label="Nome da playlist"
              onBlur={(e) => lib.updatePlaylist(pl.id, { name: e.target.value.trim() || pl.name })}
              className="w-full bg-transparent text-3xl sm:text-5xl font-extrabold tracking-tight outline-none rounded-md px-1 -ml-1 hover:bg-white/5 focus:bg-white/10" />
          )}
          <p className="mt-2 text-zinc-300">{pl.tracks.length} músicas</p>
        </div>
      </div>

      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => play(false)} disabled={!pl.tracks.length} aria-label="Tocar" className="w-14 h-14 rounded-full bg-echo grid place-items-center hover:scale-105 active:scale-95 transition disabled:opacity-40"><Play size={26} fill="#fff" className="ml-0.5" /></button>
        <button onClick={() => play(true)} disabled={!pl.tracks.length} aria-label="Aleatório" title="Tocar aleatório" className="text-zinc-300 hover:text-white disabled:opacity-40 transition"><Shuffle size={26} /></button>
        {!liked && <button onClick={() => { lib.deletePlaylist(pl.id); nav('/'); }} aria-label="Excluir playlist" title="Excluir playlist" className="text-zinc-400 hover:text-red-400 transition"><Trash2 size={22} /></button>}
      </div>

      {pl.tracks.length ? pl.tracks.map((t, i) => (
        <TrackRow key={t.id} track={t} queue={pl.tracks} n={i + 1} onRemove={liked ? undefined : () => lib.removeFromPlaylist(pl.id, t.id)} />
      )) : <p className="text-zinc-400">Vazia por enquanto. Use o + ao lado de qualquer música para adicionar aqui.</p>}
    </div>
  );
}
