import YouTubeApps from './YouTubeApps.jsx';
import { capabilities } from '../lib/api';
import { useCallback, useEffect, useRef, useState } from 'react';
import { X, SkipBack, SkipForward, ExternalLink } from 'lucide-react';
import { usePlayer } from '../store/player';
import { sourceFor } from '../lib/sources';
import Player from './Player';

const state = usePlayer.getState;
function close() {
  usePlayer.setState({ queue: [], index: 0, playing: false, progress: 0, duration: 0 });
}

function AudioDock({ track }) {
  const ref = useRef(null);
  const [error, warn] = useState('');

  const index = usePlayer(s => s.index);
  const count = usePlayer(s => s.queue.length);
  const previous = useCallback(() => {
    if (!state().index || ref.current.currentTime > 4) ref.current.currentTime = 0;
    else state().prev();
  }, []);
  const next = useCallback(() => {
    const s = state();
    if (s.index + 1 < s.queue.length) usePlayer.setState({ index: s.index + 1, playing: true });
  }, []);
  useEffect(() => {
    let active = true;
    const audio = ref.current;
    const url = track.file ? URL.createObjectURL(track.file) : track.stream;
    audio.src = url;
    const start = () => audio.play().catch(() => {
      if (active) { state().setPlaying(false); warn('Toque em reproduzir ou confira o formato do áudio.'); }
    });
    start();
    const session = navigator.mediaSession;
    const handlers = {
      play: start, pause: () => audio.pause(), nexttrack: next, previoustrack: previous,
      seekto: e => { if (Number.isFinite(e.seekTime)) audio.currentTime = e.seekTime; },
    };
    if (session) {
      if (window.MediaMetadata) session.metadata = new MediaMetadata({ title: track.title, artist: track.by || track.provider || 'Echo • Neste aparelho', artwork: [{src:'/icon-512.png', sizes:'512x512', type:'image/png'}] });
      for (const [action, handler] of Object.entries(handlers)) {
        try { session.setActionHandler(action, handler); } catch { /* ação opcional */ }
      }
    }
    return () => {
      active = false;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (track.file) URL.revokeObjectURL(url);
      if (session) {
        session.metadata = null;
        for (const action of Object.keys(handlers)) {
          try { session.setActionHandler(action, null); } catch { /* navegador sem suporte */ }
        }
      }
    };
  }, [track, next, previous]);
  return <div className="dock local">
    <strong className="truncate">{error || [track.title, track.by, track.provider].filter(Boolean).join(' · ')}</strong>
    <button aria-label="Anterior" onClick={previous}><SkipBack size={19}/></button>
    <audio ref={ref} controls preload="metadata" onError={() => {
      state().setPlaying(false);
      warn('Áudio indisponível. Tente outra faixa.');
    }} onEnded={next} onPause={() => state().setPlaying(false)} onPlay={() => { warn(''); state().setPlaying(true); }}/>
    <button aria-label="Próxima" disabled={index + 1 >= count} onClick={next}><SkipForward size={19}/></button>
    <button aria-label="Fechar player" onClick={close}><X size={18}/></button>
  </div>;
}

export default function Dock() {
  const track = usePlayer(s => s.current());
  const catalog = !capabilities.youtube && /^\d{1,12}$/.test(String(track?.id));
  const source = catalog
    ? { name: 'Deezer', src: 'https://widget.deezer.com/widget/dark/track/' + track.id, height: 300 }
    : track?.external && sourceFor(track.external);
  if (source) return <aside className="dock embed">
    <div className="flex justify-between items-center">
      <a target="_blank" rel="noreferrer" href={catalog ? 'https://www.deezer.com/track/' + track.id : track.external} className="flex items-center gap-2 text-sm">Abrir no {source.name}<ExternalLink size={14}/></a>
      <button aria-label="Fechar player" onClick={close}><X size={18}/></button>
    </div>
    {source.playlistId && <YouTubeApps playlistId={source.playlistId} pause={close}/>}
    {catalog && <p className="text-xs mb-2 text-zinc-300">Prévia do catálogo · {track.title}</p>}
    <iframe key={source.src} title={source.name} src={source.src} width="100%" height={source.height}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen/>
  </aside>;
  if (track?.file || track?.stream) return <AudioDock key={track.id} track={track}/>;
  return track ? <Player/> : null;
}
