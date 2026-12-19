import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const slim = (t) => {
  const a = t.album || {};
  return {
    id: t.id, title: t.title, duration: t.duration, videoId: t.videoId, // videoId: faixas achadas no YouTube já sabem qual vídeo tocar
    artist: { id: t.artist?.id, name: t.artist?.name || '' },
    album: { title: a.title || '', cover_small: a.cover_small, cover_medium: a.cover_medium, cover_big: a.cover_big, cover_xl: a.cover_xl },
  };
};

const now = () => Date.now();
const touch = (s, id, fn) => s.playlists.map((p) => (p.id === id ? { ...fn(p), updatedAt: now() } : p));

export const useLib = create(
  persist(
    (set) => ({
      playlists: [], likes: [], likesAt: 0, recents: [], deleted: {},
      createPlaylist: (name, cover, tracks = []) => {
        const id = crypto.randomUUID();
        set((s) => ({ playlists: [...s.playlists, { id, name, cover, tracks: tracks.map(slim), updatedAt: now() }] }));
        return id;
      },
      updatePlaylist: (id, patch) => set((s) => ({ playlists: touch(s, id, (p) => ({ ...p, ...patch })) })),
      deletePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id), deleted: { ...s.deleted, [id]: now() } })),
      addToPlaylist: (id, track) =>
        set((s) => ({ playlists: s.playlists.map((p) => (p.id === id && !p.tracks.some((t) => t.id === track.id) ? { ...p, tracks: [...p.tracks, slim(track)], updatedAt: now() } : p)) })),
      removeFromPlaylist: (id, tid) => set((s) => ({ playlists: touch(s, id, (p) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== tid) })) })),
      toggleLike: (track) =>
        set((s) => ({
          likes: s.likes.some((t) => t.id === track.id) ? s.likes.filter((t) => t.id !== track.id) : [slim(track), ...s.likes],
          likesAt: now(),
        })),
      pushRecent: (track) => set((s) => ({ recents: [slim(track), ...s.recents.filter((t) => t.id !== track.id)].slice(0, 30) })),
    }),
    { name: 'echo-library' }
  )
);
