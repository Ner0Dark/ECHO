// Só devolve endereços de players conhecidos, nunca uma URL arbitrária.
export function sourceFor(input) {
  let u;
  try { u = new URL(input.trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  const host = u.hostname.replace(/^www\./, '');
  const path = u.pathname.replace(/\/$/, '');
  if (host === 'open.spotify.com') {
    const m = path.match(/^\/(?:intl-[a-z]{2}\/)?(track|playlist|album|artist|episode|show)\/([a-zA-Z0-9]{22})$/);
    if (m) return { name: 'Spotify', src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], height: 152 };
  }
  if (['soundcloud.com','m.soundcloud.com'].includes(host) && /^\/[\w-]+\/(?:sets\/)?[\w-]+$/.test(path)) {
    return { name: 'SoundCloud', src: 'https://w.soundcloud.com/player/?color=%238b5cf6&url=' + encodeURIComponent('https://soundcloud.com' + path), height: 166 };
  }
  if (['youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host)) {
    const id = host === 'youtu.be' ? path.slice(1) : path === '/watch' ? u.searchParams.get('v') : path.match(/^\/(?:shorts|embed|live)\/([^/]+)$/)?.[1];
    if (/^[\w-]{11}$/.test(id || '')) return { name: 'YouTube', videoId: id, src: 'https://www.youtube.com/embed/' + id + '?playsinline=1', height: 225 };
    const list = u.searchParams.get('list');
    if (path === '/playlist' && /^[\w-]{10,90}$/.test(list || '')) return { name: 'YouTube', playlistId: list, src: 'https://www.youtube.com/embed/videoseries?list=' + list, height: 225 };
  }
  return null;
}

export function playable(input) {
  const source = sourceFor(input);
  if (!source) return null;
  const id = source.videoId;
  if (!id) return { id: source.src, external: input.trim(), title: source.name };
  const cover = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
  return {
    id: 'yt:' + id, videoId: id, title: 'Vídeo do YouTube', duration: 0,
    artist: { id: null, name: 'YouTube' },
    album: { title: 'YouTube', cover_small: cover, cover_medium: cover, cover_big: cover, cover_xl: cover },
  };
}
