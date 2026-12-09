import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Perfil da pessoa: foto escolhida (imagem pequena em texto) e nome de exibição. Vai junto na sincronização.
export const useProfile = create(persist((set) => ({
  avatar: null,
  name: '',
  update: (patch) => set(patch),
  reset: () => set({ avatar: null, name: '' }),
}), { name: 'echo-profile' }));
