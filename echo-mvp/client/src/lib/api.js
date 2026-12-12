// No site publicado a API fica no mesmo endereço; no seu PC, na porta 3001.
export const API = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:3001');
export const getCode = () => localStorage.getItem('echo:code') || '';
export const setCode = (c) => localStorage.setItem('echo:code', c);
export const apiFetch = (path) => fetch(API + path, { headers: { 'x-echo-code': getCode() } });
export const get = (path) =>
  apiFetch(path).then((r) => {
    if (r.status === 401) { window.dispatchEvent(new Event('echo:locked')); throw new Error('locked'); }
    if (!r.ok) throw new Error(`http ${r.status}`);
    return r.json();
  });
export const fmt = (s = 0) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
