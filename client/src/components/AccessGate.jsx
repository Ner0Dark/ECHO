import { useEffect, useState } from 'react';
import { API, getCode, setCode, capabilities } from '../lib/api';
import Logo from './Logo.jsx';

const check = (c) => fetch(`${API}/api/check`, { headers: { 'x-echo-code': c } }).then(async r => {
  if (!r.ok) return false;
  const { youtube, downloads } = await r.json();
  Object.assign(capabilities, { youtube, downloads });
  return true;
});

export default function AccessGate({ children }) {
  const [state, setState] = useState('loading'); // loading | locked | ok
  const [code, setInput] = useState('');
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    check(getCode()).then((ok) => setState(ok ? 'ok' : 'locked')).catch(() => setState('ok'));
    const lock = () => setState('locked');
    window.addEventListener('echo:locked', lock);
    return () => window.removeEventListener('echo:locked', lock);
  }, []);

  const enter = async () => {
    if (await check(code.trim())) { setCode(code.trim()); setWrong(false); setState('ok'); } else setWrong(true);
  };

  if (state === 'ok') return children;
  if (state === 'loading') return null;
  return (
    <div className="h-screen grid place-items-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-panel p-8 shadow-2xl space-y-5">
        <Logo size={40} />
        <p className="text-zinc-400">Digite o código de acesso que seu amigo te passou.</p>
        <input autoFocus value={code} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enter()}
          placeholder="Código" aria-label="Código de acesso"
          className="w-full rounded-lg bg-raise px-4 py-3 outline-none focus:ring-2 ring-echo" />
        {wrong && <p className="text-sm text-red-400">Código incorreto. Tente de novo.</p>}
        <button onClick={enter} className="w-full rounded-full bg-echo py-3 font-bold hover:brightness-110 active:scale-[.98] transition">Entrar</button>
      </div>
    </div>
  );
}
