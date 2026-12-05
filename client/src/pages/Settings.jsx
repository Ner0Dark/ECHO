import { LogOut, RotateCcw, Check } from 'lucide-react';
import { useTheme, ACCENTS, BGS, RADII, FONTS } from '../store/theme';
import { useAuth, signOut } from '../store/auth';
import AuthForm from '../components/AuthForm.jsx';
import { supabase } from '../lib/supabase';

const Section = ({ title, hint, children }) => (
  <section className="mb-8">
    <h2 className="text-lg font-bold">{title}</h2>
    {hint && <p className="text-sm text-zinc-400 mb-3">{hint}</p>}
    <div className={hint ? '' : 'mt-3'}>{children}</div>
  </section>
);
const opt = (on) => `rounded-xl border px-4 py-3 text-left transition ${on ? 'border-echo bg-echo/15' : 'border-white/10 hover:bg-raise'}`;

export default function Settings() {
  const t = useTheme();
  const user = useAuth((s) => s.user);
  const meta = user?.user_metadata || {};

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-6">Ajustes</h1>

      <Section title="Conta">
        {!supabase ? (
          <p className="text-zinc-400">O login ainda não foi configurado neste site.</p>
        ) : user ? (
          <div className="flex items-center gap-4 rounded-xl bg-raise p-4">
            {meta.avatar_url ? <img src={meta.avatar_url} alt="" referrerPolicy="no-referrer" className="w-14 h-14 rounded-full" /> : <span className="w-14 h-14 rounded-full bg-echo grid place-items-center text-xl font-bold">{(meta.full_name || user.email || '?')[0].toUpperCase()}</span>}
            <div className="min-w-0 flex-1">
              <p className="font-semibold truncate">{meta.full_name || user.email.split('@')[0]}</p>
              <p className="text-sm text-zinc-400 truncate">{user.email}</p>
              <p className="text-xs text-echo-soft mt-1">Playlists, curtidas e visual sincronizados</p>
            </div>
            <button onClick={signOut} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20 transition"><LogOut size={16} /> Sair</button>
          </div>
        ) : (
          <AuthForm />
        )}
      </Section>

      <Section title="Cor de destaque" hint="Muda botões, destaques e o brilho do fundo.">
        <div className="flex flex-wrap items-center gap-3">
          {ACCENTS.map((c) => (
            <button key={c} onClick={() => t.update({ accent: c })} aria-label={`Cor ${c}`} style={{ background: c }}
              className="w-10 h-10 rounded-full grid place-items-center hover:scale-110 transition">
              {t.accent === c && <Check size={18} className="text-white" />}
            </button>
          ))}
          <label className="flex items-center gap-2 text-sm text-zinc-400 ml-2">
            Outra cor
            <input type="color" value={t.accent} onChange={(e) => t.update({ accent: e.target.value })} className="w-10 h-10 rounded-full bg-transparent cursor-pointer" />
          </label>
        </div>
      </Section>

      <Section title="Fundo">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(BGS).map(([k, b]) => (
            <button key={k} onClick={() => t.update({ bg: k })} className={opt(t.bg === k)}>
              <span className="flex gap-1 mb-2">{[b.ink, b.panel, b.raise].map((c) => <span key={c} style={{ background: c }} className="h-6 flex-1 rounded border border-white/10" />)}</span>
              <span className="text-sm font-semibold">{b.label}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Cantos">
        <div className="grid grid-cols-3 gap-3">
          {Object.entries(RADII).map(([k, r]) => (
            <button key={k} onClick={() => t.update({ radius: k })} className={opt(t.radius === k)}>
              <span style={{ borderRadius: r.v[2] }} className="block h-8 mb-2 bg-echo/70" />
              <span className="text-sm font-semibold">{r.label}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Fonte">
        <div className="grid grid-cols-2 gap-3">
          {FONTS.map((f) => (
            <button key={f} onClick={() => t.update({ font: f })} className={opt(t.font === f)} style={{ fontFamily: `'${f}', sans-serif` }}>
              <span className="block text-lg font-bold">{f}</span>
              <span className="text-sm text-zinc-400">Sua música, em eco.</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Nome do site">
        <input value={t.appName} maxLength={16} onChange={(e) => t.update({ appName: e.target.value || 'ECHO' })} aria-label="Nome do site"
          className="w-full max-w-xs rounded-lg bg-raise px-4 py-2.5 outline-none focus:ring-2 ring-echo" />
      </Section>

      <button onClick={t.reset} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20 transition"><RotateCcw size={16} /> Restaurar visual padrão</button>
    </div>
  );
}
