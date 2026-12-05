import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { useLib } from './library';
import { useTheme } from './theme';

export const useAuth = create(() => ({ user: null, ready: false }));

const snapshot = () => {
  const l = useLib.getState();
  const { accent, bg, radius, font, appName } = useTheme.getState();
  return { playlists: l.playlists, likes: l.likes, recents: l.recents, theme: { accent, bg, radius, font, appName } };
};
let applyingRemote = false;
let timer;
let pulledFor = null;

const push = (user) => supabase.from('user_data').upsert({ user_id: user.id, data: snapshot(), updated_at: new Date().toISOString() });

// Ao entrar: se já existe conta na nuvem, ela vale; senão sobe o que está neste aparelho
async function pull(user) {
  const { data } = await supabase.from('user_data').select('data').eq('user_id', user.id).maybeSingle();
  if (data?.data) {
    const d = data.data;
    applyingRemote = true;
    useLib.setState({ playlists: d.playlists || [], likes: d.likes || [], recents: d.recents || [] });
    if (d.theme) useTheme.setState(d.theme);
    applyingRemote = false;
  } else await push(user);
}

export function initAuth() {
  if (!supabase) return useAuth.setState({ ready: true });
  const handle = async (session) => {
    const user = session?.user || null;
    useAuth.setState({ user, ready: true });
    if (!user) { pulledFor = null; return; }
    if (pulledFor === user.id) return; // o Supabase repete o evento ao voltar para a aba
    pulledFor = user.id;
    try { await pull(user); } catch (e) { console.error('sync:', e); }
  };
  supabase.auth.getSession().then(({ data }) => handle(data.session));
  supabase.auth.onAuthStateChange((evt, session) => { if (evt === 'SIGNED_IN' || evt === 'SIGNED_OUT') handle(session); });
  const schedule = () => {
    const { user } = useAuth.getState();
    if (!user || applyingRemote) return;
    clearTimeout(timer);
    timer = setTimeout(() => push(user).catch((e) => console.error('sync:', e)), 1500);
  };
  useLib.subscribe(schedule);
  useTheme.subscribe(schedule);
}

export const signInGoogle = () => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
export const signIn = async (email, password) => {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return { error };
};
export const signUp = async (name, email, password) => {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
  if (error) return { error };
  if (data.user && data.user.identities?.length === 0) return { error: { message: 'already registered' } };
  return { needsConfirm: !data.session };
};
// Antes de sair, guarda tudo na nuvem e limpa este aparelho (privacidade em aparelho compartilhado)
export const signOut = async () => {
  const { user } = useAuth.getState();
  clearTimeout(timer);
  if (user) {
    try {
      const { error } = await push(user);
      if (!error) {
        applyingRemote = true;
        useLib.setState({ playlists: [], likes: [], recents: [] });
        applyingRemote = false;
      }
    } catch { /* sem internet: mantém os dados locais */ }
  }
  await supabase.auth.signOut();
};
