import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImagePlus, X } from 'lucide-react';
import { useUI } from '../store/ui';
import { useLib } from '../store/library';
import { fileToCover } from '../lib/image';

export default function PlaylistModal() {
  const { createOpen, pending, close } = useUI();
  const create = useLib((s) => s.createPlaylist);
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [cover, setCover] = useState(null);
  if (!createOpen) return null;

  const done = () => { setName(''); setCover(null); close(); };
  const save = () => {
    const id = create(name.trim() || 'Minha playlist', cover, pending ? [pending] : []);
    done();
    nav(`/playlist/${id}`, { state: { add: !pending } });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={done}>
      <div className="w-full max-w-md rounded-2xl bg-panel p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold">Nova playlist</h2>
          <button onClick={done} aria-label="Fechar" className="text-zinc-400 hover:text-white"><X /></button>
        </div>
        <div className="flex gap-5 items-center">
          <label className="relative w-36 h-36 shrink-0 rounded-xl bg-raise grid place-items-center cursor-pointer overflow-hidden group hover:ring-2 ring-echo transition">
            {cover ? <img src={cover} alt="" className="w-full h-full object-cover" /> : <ImagePlus size={36} className="text-zinc-500" />}
            <span className="absolute inset-x-0 bottom-0 bg-black/70 text-xs text-center py-1.5 opacity-0 group-hover:opacity-100 transition">Escolher imagem</span>
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => e.target.files[0] && setCover(await fileToCover(e.target.files[0]))} />
          </label>
          <div className="flex-1">
            <label className="text-sm text-zinc-400" htmlFor="pl-name">Nome</label>
            <input id="pl-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()}
              placeholder="Minha playlist" maxLength={60}
              className="mt-1 w-full rounded-lg bg-raise px-3 py-2.5 outline-none focus:ring-2 ring-echo" />
            {pending && <p className="mt-2 text-xs text-zinc-400">Vai começar com “{pending.title}”.</p>}
          </div>
        </div>
        <button onClick={save} className="mt-6 w-full rounded-full bg-echo py-3 font-bold hover:brightness-110 active:scale-[.98] transition">Criar playlist</button>
      </div>
    </div>
  );
}
