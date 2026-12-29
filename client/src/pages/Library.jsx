import { useOffline } from '../components/Offline.jsx';
import { Link } from 'react-router-dom';
import { Plus, Heart, Music, FolderDown } from 'lucide-react';
import { useLib } from '../store/library';
import { useUI } from '../store/ui';

export default function Library() {
  const {tracks} = useOffline();
  const playlists = useLib((s) => s.playlists);
  const likes = useLib((s) => s.likes);
  const openCreate = useUI((s) => s.openCreate);
  const row = 'flex items-center gap-3 p-2 rounded-lg hover:bg-raise active:bg-raise';
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Biblioteca</h1>
        <button onClick={() => openCreate()} className="flex items-center gap-2 rounded-full bg-echo px-4 py-2 font-semibold active:scale-95 transition"><Plus size={18} /> Nova</button>
      </div>
      <Link to="/downloader" className={row}>
        <span className="w-14 h-14 rounded-md grid place-items-center bg-raise text-echo-soft"><FolderDown size={22}/></span>
        <span><span className="block font-medium">Biblioteca offline</span><span className="block text-sm text-zinc-400">{tracks.length} neste aparelho</span></span>
      </Link>
      <Link to="/liked" className={row}>
        <span className="w-14 h-14 rounded-md grid place-items-center bg-gradient-to-br from-echo to-[var(--tint)]"><Heart size={22} fill="#fff" /></span>
        <span><span className="block font-medium">Músicas curtidas</span><span className="block text-sm text-zinc-400">{likes.length} músicas</span></span>
      </Link>
      {playlists.map((p) => (
        <Link key={p.id} to={`/playlist/${p.id}`} className={row}>
          {p.cover ? <img src={p.cover} alt="" className="w-14 h-14 rounded-md object-cover" /> : <span className="w-14 h-14 rounded-md grid place-items-center bg-raise"><Music size={22} className="text-zinc-500" /></span>}
          <span className="min-w-0"><span className="block font-medium truncate">{p.name}</span><span className="block text-sm text-zinc-400">Playlist · {p.tracks.length}</span></span>
        </Link>
      ))}
      {!playlists.length && <p className="mt-4 text-zinc-400">Crie sua primeira playlist com o botão Nova.</p>}
    </div>
  );
}
