import { Camera, LogOut, Trash2 } from 'lucide-react';
import Avatar from './Avatar.jsx';
import { useProfile } from '../store/profile';
import { useUI } from '../store/ui';
import { useAuth, signOut, syncNow } from '../store/auth';
import { fileToCover } from '../lib/image';

// Traduz o erro do Supabase para algo que dá para resolver
const explain = (m = '') => {
  const t = m.toLowerCase();
  if (t.includes('permission denied')) return 'A tabela user_data precisa ser liberada para a API. Rode o comando GRANT no SQL Editor do Supabase.';
  if (t.includes('schema cache') || t.includes('does not exist') || t.includes('relation')) return 'A tabela user_data não existe neste projeto do Supabase. Rode o SQL no SQL Editor.';
  if (t.includes('row-level security') || t.includes('policy')) return 'Faltam as regras (policies) da tabela user_data. Rode o SQL no SQL Editor.';
  if (t.includes('api key') || t.includes('apikey') || t.includes('jwt')) return 'A chave do Supabase no site está incorreta ou é de outro projeto.';
  if (t.includes('failed to fetch') || t.includes('network')) return 'Sem conexão com o Supabase. Confira a internet e a VITE_SUPABASE_URL.';
  return m;
};

const btn = 'flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20 transition cursor-pointer';

export default function ProfileCard({ user }) {
  const p = useProfile();
  const showToast = useUI((s) => s.showToast);
  const sync = useAuth((s) => s.sync);
  const syncError = useAuth((s) => s.syncError);
  const meta = user.user_metadata || {};

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { p.update({ avatar: await fileToCover(f, 192) }); showToast('Foto atualizada'); }
    catch { showToast('Escolha uma imagem válida'); }
  };

  return (
    <div className="rounded-xl bg-raise p-5 max-w-xl space-y-5">
      <div className="flex items-center gap-5">
        <label className="relative group shrink-0 cursor-pointer rounded-full overflow-hidden" title="Trocar foto">
          <Avatar size={88} />
          <span className="absolute inset-0 grid place-items-center bg-black/55 opacity-0 group-hover:opacity-100 transition"><Camera size={24} /></span>
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        <div className="min-w-0 flex-1">
          <label htmlFor="display-name" className="text-xs text-zinc-400">Nome de exibição</label>
          <input id="display-name" value={p.name} maxLength={30} onChange={(e) => p.update({ name: e.target.value })}
            placeholder={meta.full_name || user.email.split('@')[0]}
            className="w-full rounded-lg bg-ink px-3 py-2 outline-none focus:ring-2 ring-echo" />
          <p className="mt-1.5 text-sm text-zinc-400 truncate">{user.email}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <label className={btn}><Camera size={16} /> Trocar foto<input type="file" accept="image/*" className="hidden" onChange={onFile} /></label>
        {p.avatar && <button onClick={() => p.update({ avatar: null })} className={btn}><Trash2 size={16} /> Remover foto</button>}
        <button onClick={signOut} className={btn}><LogOut size={16} /> Sair</button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" role="status">
        {sync === 'error' ? (
          <>
            <span className="text-red-400">Não foi possível salvar na nuvem.{syncError ? ` ${explain(syncError)}` : ''}</span>
            <button onClick={syncNow} className="underline hover:text-white transition">Tentar de novo</button>
          </>
        ) : (
          <>
            <span className="text-echo-soft">{sync === 'saving' ? 'Sincronizando…' : sync === 'saved' ? 'Tudo sincronizado com a sua conta ✓' : 'Foto, nome, playlists, curtidas e visual ficam na sua conta.'}</span>
            <button onClick={syncNow} className="underline text-zinc-400 hover:text-white transition">Sincronizar agora</button>
          </>
        )}
      </div>
    </div>
  );
}
