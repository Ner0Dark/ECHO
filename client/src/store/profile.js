import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Perfil da pessoa: foto (imagem pequena em texto) e nome de exibição. updatedAt serve para a sincronização.
export const useProfile = create(persist((set) => ({
  avatar: null,
  name: '',
  updatedAt: 0,
  update: (patch) => set({ ...patch, updatedAt: Date.now() }),
  reset: () => set({ avatar: null, name: '', updatedAt: Date.now() }),
}), { name: 'echo-profile' }));
