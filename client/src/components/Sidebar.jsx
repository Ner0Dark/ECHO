import { NavLink } from 'react-router-dom';
import { Home, Search, Library, Plus, Heart, Music, Settings, Download } from 'lucide-react';
import Logo from './Logo.jsx';
import { useLib } from '../store/library';
import { useUI } from '../store/ui';
import { useAuth } from '../store/auth';
import Avatar from './Avatar.jsx';

const nav = ({ isActive }) =>
  `flex items-center gap-4 px-3 py-2 rounded-md font-semibold transition-colors ${isActive ? 'bg-white/10 text-echo-soft' : 'text-zinc-400 hover:text-white'}`;
const item = ({ isActive }) =>
  `flex items-center gap-3 p-2 rounded-lg transition-colors ${isActive ? 'bg-raise' : 'hover:bg-raise/60'}`;

export default function Sidebar() {
  const playlists = useLib((s) => s.playlists);
  const likes = useLib((s) => s.likes);
  const user = useAuth((s) => s.user);
  const openCreate = useUI((s) => s.openCreate);

  return (
    <aside className="hidden md:flex flex-col gap-2 min-h-0">
      <div className="bg-panel rounded-xl p-4 flex flex-col gap-3">
        <div className="px-3 pb-2"><Logo /></div>
        <NavLink to="/" end className={nav}><Home size={22} /> Início</NavLink>
        <NavLink to="/search" className={nav}><Search size={22} /> Buscar</NavLink>
        <NavLink to="/downloader" className={nav}><Download size={22} /> Arquivos</NavLink>
        <NavLink to="/settings" className={nav}>{user ? <Avatar size={24} /> : <Settings size={22} />} Ajustes</NavLink>
      </div>
      <div className="bg-panel rounded-xl p-3 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-2 py-1 text-zinc-400 font-semibold">
          <span className="flex items-center gap-3"><Library size={22} /> Sua biblioteca</span>
          <button onClick={() => openCreate()} aria-label="Criar playlist" title="Criar playlist"
            className="p-1.5 rounded-full hover:bg-raise hover:text-white hover:rotate-90 transition"><Plus size={20} /></button>
        </div>
        <div className="mt-2 flex-1 overflow-y-auto space-y-1">
          <NavLink to="/liked" className={item}>
            <span className="w-12 h-12 rounded-md grid place-items-center bg-gradient-to-br from-echo to-[var(--tint)]"><Heart size={20} fill="#fff" /></span>
            <span className="min-w-0"><span className="block font-medium truncate">Músicas curtidas</span><span className="block text-sm text-zinc-400">{likes.length} músicas</span></span>
          </NavLink>
          {playlists.map((p) => (
            <NavLink key={p.id} to={`/playlist/${p.id}`} className={item}>
              {p.cover ? <img src={p.cover} alt="" className="w-12 h-12 rounded-md object-cover" /> : <span className="w-12 h-12 rounded-md grid place-items-center bg-raise"><Music size={20} className="text-zinc-500" /></span>}
              <span className="min-w-0"><span className="block font-medium truncate">{p.name}</span><span className="block text-sm text-zinc-400">Playlist · {p.tracks.length}</span></span>
            </NavLink>
          ))}
          {!playlists.length && <p className="px-2 pt-3 text-sm text-zinc-500">Crie sua primeira playlist com o botão +.</p>}
        </div>
      </div>
    </aside>
  );
}
