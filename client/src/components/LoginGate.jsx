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
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full grid place-items-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="flex justify-center"><Logo size={44} /></div>
          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight">Entre para ouvir</h1>
            <p className="mt-1 text-zinc-400">Suas playlists e o seu visual ficam guardados na sua conta.</p>
          </div>
          <AuthForm />
        </div>
      </div>
    </div>
  );
}
