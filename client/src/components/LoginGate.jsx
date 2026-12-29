import YouTubeApps from './YouTubeApps.jsx';
import { useState } from 'react';
import { sourceFor } from '../lib/sources';

function QuickVideo() {
  const [link, change] = useState('');
  const [video, show] = useState(null);
  const source = sourceFor(link);
  const valid = source?.name === 'YouTube';
  return <section className="space-y-3">
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (valid) show(source); }}>
      <h2 className="text-lg font-bold">Ouvir YouTube sem entrar</h2>
      <div className="flex gap-2">
        <input type="url" required placeholder="Cole o link do YouTube" aria-label="Link do YouTube"
          className="min-w-0 flex-1 rounded-xl bg-raise px-3" value={link} onChange={e => change(e.target.value)}/>
        <button className="pill primary" disabled={!valid}>Tocar</button>
      </div>
      {link && !valid && <p className="text-sm text-rose-200">Cole um link completo do YouTube ou YouTube Music.</p>}
    </form>
    {valid && <YouTubeApps videoId={source.videoId} playlistId={source.playlistId} pause={() => show(null)}/>}
    {video && <>
      <iframe title="YouTube" className="w-full aspect-video min-h-[200px] rounded-xl" src={video.src + '&autoplay=1'}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen/>
      <button className="pill" onClick={() => show(null)}>Fechar vídeo</button>
    </>}
  </section>;
}
import { useAuth } from '../store/auth';
import { supabase } from '../lib/supabase';
import AuthForm from './AuthForm.jsx';
import Logo from './Logo.jsx';

// Exige login para entrar. Sem o Supabase configurado não há como logar, então o site abre normalmente.
export default function LoginGate({ children }) {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  if (!supabase || user) return children;
  if (!ready) return <div className="h-dvh grid place-items-center"><div className="w-10 h-10 rounded-full bg-echo/40 animate-pulse" aria-label="Carregando" /></div>;
  return (
    <div className="login h-dvh overflow-y-auto">
      <div className="min-h-full grid place-items-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="flex justify-center"><Logo size={44} /></div>
          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight">Sua música no Echo</h1>
            <p className="mt-1 text-zinc-400">Entre para buscar por nome e salvar suas playlists.</p>
          </div>
          <QuickVideo/>
          <AuthForm />
        </div>
      </div>
    </div>
  );
}
