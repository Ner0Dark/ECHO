import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const ACCENTS = ['#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#d97706', '#16a34a', '#0891b2', '#3b82f6'];
export const BGS = {
  night: { label: 'Noturno', ink: '#09090b', panel: '#131318', raise: '#1d1d25', t: [45, 18] },
  amoled: { label: 'AMOLED', ink: '#000000', panel: '#0a0a0a', raise: '#161616', t: [40, 10] },
  graphite: { label: 'Grafite', ink: '#0f1012', panel: '#17181b', raise: '#202226', t: [20, 16] },
  midnight: { label: 'Meia-noite', ink: '#070a12', panel: '#0d1220', raise: '#151b2e', t: [50, 16] },
};
export const RADII = { square: { label: 'Retos', v: [2, 3, 4, 6] }, normal: { label: 'Médios', v: [6, 8, 12, 16] }, round: { label: 'Arredondados', v: [12, 16, 24, 32] } };
export const FONTS = ['Outfit', 'Inter', 'Space Grotesk', 'Sora'];
export const DEFAULT = { accent: '#8b5cf6', bg: 'night', radius: 'normal', font: 'Outfit', appName: 'ECHO' };

function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return [Math.round(((h * 60) + 360) % 360), Math.round(s * 100)];
}

export function applyTheme(t) {
  const el = document.documentElement.style;
  const [h, s] = hexToHsl(t.accent);
  const bg = BGS[t.bg] || BGS.night;
  el.setProperty('--color-echo', t.accent);
  el.setProperty('--color-echo-soft', `hsl(${h} ${Math.min(s, 90)}% 80%)`);
  el.setProperty('--color-ink', bg.ink);
  el.setProperty('--color-panel', bg.panel);
  el.setProperty('--color-raise', bg.raise);
  el.setProperty('--tint', `hsl(${h} ${bg.t[0]}% ${bg.t[1]}%)`);
  el.setProperty('--h', h);
  const r = (RADII[t.radius] || RADII.normal).v;
  ['md', 'lg', 'xl', '2xl'].forEach((k, i) => el.setProperty(`--radius-${k}`, `${r[i]}px`));
  el.setProperty('--font-sans', `'${t.font}', system-ui, sans-serif`);
  if (!document.title.includes(' · ')) document.title = (t.appName || '').trim() || 'ECHO';
}

export const useTheme = create(persist((set) => ({
  ...DEFAULT,
  updatedAt: 0,
  update: (patch) => set({ ...patch, updatedAt: Date.now() }),
  reset: () => set({ ...DEFAULT, updatedAt: Date.now() }),
}), { name: 'echo-theme' }));

export function initTheme() {
  applyTheme(useTheme.getState());
  useTheme.subscribe(applyTheme);
}
