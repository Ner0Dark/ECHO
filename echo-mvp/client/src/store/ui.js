import { create } from 'zustand';

let timer;
export const useUI = create((set) => ({
  createOpen: false,
  pending: null,
  toast: null,
  openCreate: (track = null) => set({ createOpen: true, pending: track }),
  close: () => set({ createOpen: false, pending: null }),
  showToast: (msg) => {
    set({ toast: msg });
    clearTimeout(timer);
    timer = setTimeout(() => set({ toast: null }), 2200);
  },
}));
