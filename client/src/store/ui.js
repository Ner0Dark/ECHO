import { create } from 'zustand';

export const useUI = create((set) => ({
  createOpen: false,
  pending: null, // faixa a adicionar na playlist nova
  openCreate: (track = null) => set({ createOpen: true, pending: track }),
  close: () => set({ createOpen: false, pending: null }),
}));
