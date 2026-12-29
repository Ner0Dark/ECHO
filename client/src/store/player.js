import { create } from 'zustand';
import { get as api } from '../lib/api';

export const usePlayer = create((set, get) => ({
  queue: [], index: 0, playing: false, progress: 0, duration: 0, volume: 80,
  shuffle: false, repeat: 'off', autoplay: true, // repeat: off | all | one
  current: () => get().queue[get().index],
  playTrack: (track, queue) => {
    const q = queue?.length ? queue : [track];
    set({ queue: q, index: Math.max(0, q.findIndex((t) => t.id === track.id)), playing: true });
  },
  // Músicas parecidas com a que está tocando
  fetchSimilar: async () => {
    const { queue, index } = get();
    const t = queue[index];
    if (!t?.artist?.id) return []; // faixas do YouTube não têm artista na Deezer: sem rádio automática
    try {
      const r = await api(`/api/radio?artist=${t.artist.id}`);
      const ids = new Set(queue.map((x) => x.id));
      return (r.data || []).filter((x) => !ids.has(x.id)).slice(0, 20);
    } catch { return []; }
  },
  next: async () => {
    const { queue, index, shuffle, repeat, autoplay } = get();
    if (!queue.length) return;
    if (shuffle && queue.length > 1) {
      let i;
      do { i = Math.floor(Math.random() * queue.length); } while (i === index);
      return set({ index: i, playing: true });
    }
    if (index < queue.length - 1) return set({ index: index + 1, playing: true });
    if (repeat === 'all') return set({ index: 0, playing: true });
    if (autoplay) {
      const more = await get().fetchSimilar();
      if (get().queue !== queue || get().index !== index) return;
      if (more.length) return set((s) => ({ queue: [...s.queue, ...more], index: s.index + 1, playing: true }));
    }
    set({ playing: false });
  },
  prev: () => set((s) => ({ index: Math.max(0, s.index - 1) })),
  setShuffle: (shuffle) => set({ shuffle }),
  cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),
  setAutoplay: (autoplay) => set({ autoplay }),
  setPlaying: (playing) => set({ playing }),
  setProgress: (progress, duration) => {
    const s = get();
    if (Math.abs(s.progress - progress) < 0.25 && s.duration === duration) return;
    set({ progress, duration });
  },
  setVolume: (volume) => set({ volume }),
}));
