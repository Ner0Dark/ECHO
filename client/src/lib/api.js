import { supabase } from './supabase';
// No site publicado a API fica no mesmo endereço; no seu PC, na porta 3001.
export const API = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:3001');
export const getCode = () => localStorage.getItem('echo:code') || '';
export const setCode = (c) => localStorage.setItem('echo:code', c);
export async function apiFetch(path, options = {}) {
  const headers = { ...options.headers, 'x-echo-code': getCode() };
  if (supabase && /^\/api\/(downloader\/|yt-search|open-audio|resolve)/.test(path)) {
    const { data } = await supabase.auth.getSession();
    if (data.session) headers.Authorization = 'Bearer ' + data.session.access_token;
  }
  return fetch(API + path, { ...options, headers });
}
export const get = (path) =>
  apiFetch(path).then((r) => {
    if (r.status === 401) { window.dispatchEvent(new Event('echo:locked')); throw new Error('locked'); }
    if (!r.ok) throw new Error(`http ${r.status}`);
    return r.json();
  });
export const fmt = (s = 0) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const capabilities = { youtube: false, downloads: false };
