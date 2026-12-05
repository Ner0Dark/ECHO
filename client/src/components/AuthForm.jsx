import { useState } from 'react';
import { signIn, signUp, signInGoogle } from '../store/auth';

// O botão do Google só aparece quando VITE_GOOGLE_LOGIN=true (depois de configurar o Google no Supabase)
const googleOn = import.meta.env.VITE_GOOGLE_LOGIN === 'true';

const GoogleG = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
);

const friendly = (m = '') => {
  const t = m.toLowerCase();
  if (t.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if (t.includes('already')) return 'Este e-mail já tem conta. Entre com a sua senha.';
  if (t.includes('at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (t.includes('not confirmed')) return 'Confirme seu e-mail pelo link que enviamos.';
  if (t.includes('rate limit')) return 'Muitas tentativas. Espere alguns minutos.';
  if (t.includes('valid email') || t.includes('invalid email')) return 'Digite um e-mail válido.';
  return 'Algo deu errado. Tente de novo.';
};

const field = 'w-full rounded-lg bg-ink px-4 py-2.5 outline-none focus:ring-2 ring-echo';

export default function AuthForm() {
  const [mode, setMode] = useState('in'); // in = entrar | up = criar conta
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setInfo(''); setBusy(true);
    const r = mode === 'in' ? await signIn(email.trim(), password) : await signUp(name.trim(), email.trim(), password);
    setBusy(false);
    if (r.error) setErr(friendly(r.error.message));
    else if (r.needsConfirm) setInfo('Enviamos um link de confirmação para o seu e-mail. Abra-o e depois volte aqui para entrar.');
  };

  return (
    <form onSubmit={submit} className="rounded-xl bg-raise p-5 space-y-3 max-w-md">
      {googleOn && (
        <>
          <button type="button" onClick={signInGoogle} className="w-full flex items-center justify-center gap-3 rounded-full bg-white py-2.5 font-semibold text-zinc-800 hover:bg-zinc-100 active:scale-[.98] transition">
            <GoogleG /> Continuar com Google
          </button>
          <div className="flex items-center gap-3 text-xs text-zinc-500"><span className="h-px flex-1 bg-white/10" />ou com e-mail<span className="h-px flex-1 bg-white/10" /></div>
        </>
      )}
      <p className="text-zinc-300">{mode === 'in' ? 'Entre para usar suas playlists em qualquer aparelho.' : 'Crie sua conta para guardar playlists, curtidas e o seu visual.'}</p>
      {mode === 'up' && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" aria-label="Nome" autoComplete="name" maxLength={40} className={field} />}
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" aria-label="E-mail" autoComplete="email" className={field} />
      <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Senha (mínimo 6 caracteres)" aria-label="Senha"
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className={field} />
      {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
      {info && <p role="status" className="text-sm text-echo-soft">{info}</p>}
      <button disabled={busy} className="w-full rounded-full bg-echo py-2.5 font-bold hover:brightness-110 active:scale-[.98] transition disabled:opacity-60">
        {busy ? 'Aguarde…' : mode === 'in' ? 'Entrar' : 'Criar conta'}
      </button>
      <button type="button" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); setInfo(''); }} className="w-full text-sm text-zinc-400 hover:text-white transition">
        {mode === 'in' ? 'Ainda não tem conta? Criar conta' : 'Já tem conta? Entrar'}
      </button>
    </form>
  );
}
