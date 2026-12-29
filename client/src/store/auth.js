import { usePlayer } from './player';
import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { mergeData, canon } from '../lib/merge';
import { useLib } from './library';
import { useTheme } from './theme';
import { useProfile } from './profile';

export const useAuth = create(() => ({ user: null, ready: false, sync: 'idle', syncedAt: null, syncError: null })); // sync: idle | saving | saved | error

const snapshot = () => {
  const l = useLib.getState();
  const { accent, bg, radius, font, appName, updatedAt: themeAt } = useTheme.getState();
  const { avatar, name, updatedAt: profileAt } = useProfile.getState();
  return {
    playlists: l.playlists, likes: l.likes, likesAt: l.likesAt, recents: l.recents, deleted: l.deleted,
    theme: { accent, bg, radius, font, appName, updatedAt: themeAt },
    profile: { avatar, name, updatedAt: profileAt },
  };
};

let applyingRemote = false;
let timer;
let pulledFor = null;
let syncing = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function applyLocal(m) {
  applyingRemote = true;
  useLib.setState({ playlists: m.playlists, likes: m.likes, likesAt: m.likesAt, recents: m.recents, deleted: m.deleted });
  if (m.theme) useTheme.setState(m.theme);
  if (m.profile) useProfile.setState(m.profile);
  applyingRemote = false;
}
function clearLocal() {
  applyingRemote = true;
  useLib.setState({ playlists: [], likes: [], likesAt: 0, recents: [], deleted: {} });
  useProfile.setState({ avatar: null, name: '', updatedAt: 0 });
  applyingRemote = false;
}

// Uma rodada: baixa o que está na nuvem, JUNTA com o que há neste aparelho, atualiza o aparelho e grava o resultado.
async function syncCycle(user) {
  while (syncing) await sleep(150);
  syncing = true;
  useAuth.setState({ sync: 'saving' });
  try {
    const { data: row, error: e1 } = await supabase.from('user_data').select('data').eq('user_id', user.id).maybeSingle();
    if (e1) throw e1;
    const remote = row?.data || null;
    // sem nenhum "await" entre ler os dados locais e aplicar: mudanças feitas durante a espera não se perdem
    const merged = remote ? mergeData(snapshot(), remote) : snapshot();
    applyLocal(merged);
    if (!remote || canon(merged) !== canon(remote)) {
      const { error } = await supabase.from('user_data').upsert({ user_id: user.id, data: merged, updated_at: new Date().toISOString() });
      if (error) throw error;
    }
    useAuth.setState({ sync: 'saved', syncedAt: Date.now(), syncError: null });
    return { error: null };
  } catch (e) {
    console.error('sync:', e?.message || e);
    useAuth.setState({ sync: 'error', syncError: e?.message || String(e) });
    return { error: e };
  } finally {
    syncing = false;
  }
}
export const syncNow = () => { const { user } = useAuth.getState(); return user ? syncCycle(user) : null; };

async function initialSync(user) {
  // Se este aparelho tinha dados de OUTRA conta, não herda: começa limpo
  const owner = localStorage.getItem('echo:owner');
  if (owner && owner !== user.id) clearLocal();
  localStorage.setItem('echo:owner', user.id);
  await syncCycle(user);
}

export function initAuth() {
  if (!supabase) return useAuth.setState({ ready: true });
  // Só libera o app depois de sincronizar (evita mostrar dados antigos por um instante)
  const handle = async (session) => {
    const user = session?.user || null;
    if (!user) { usePlayer.setState({queue:[], index:0, playing:false}); pulledFor = null; useAuth.setState({ user: null, ready: true }); return; }
    if (pulledFor !== user.id) { // o Supabase repete o evento ao voltar para a aba
      pulledFor = user.id;
      await Promise.race([initialSync(user), sleep(6000)]);
    }
    useAuth.setState({ user, ready: true });
  };
  supabase.auth.getSession().then(({ data }) => handle(data.session));
  supabase.auth.onAuthStateChange((evt, session) => { if (evt === 'SIGNED_IN' || evt === 'SIGNED_OUT') handle(session); });

  // Mudou algo neste aparelho: sincroniza em 1,5 s
  const schedule = () => {
    const { user } = useAuth.getState();
    if (!user || applyingRemote) return;
    clearTimeout(timer);
    timer = setTimeout(() => syncCycle(user), 1500);
  };
  useLib.subscribe(schedule);
  useTheme.subscribe(schedule);
  useProfile.subscribe(schedule);

  // Traz o que foi feito em outros aparelhos: ao voltar para a aba e a cada minuto
  const refresh = () => {
    const { user } = useAuth.getState();
    if (user && document.visibilityState === 'visible') syncCycle(user);
  };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  setInterval(refresh, 60_000);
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
// Antes de sair, sincroniza e só então limpa este aparelho (privacidade em aparelho compartilhado)
export const signOut = async () => {
  const { user } = useAuth.getState();
  clearTimeout(timer);
  if (user) {
    const r = await syncCycle(user);
    if (!r.error) clearLocal();
  }
  await supabase.auth.signOut();
};
