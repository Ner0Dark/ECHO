import YouTubeApps from './YouTubeApps.jsx';
import { useEffect, useRef, useState } from "react";
import {
  Play, Pause, SkipBack, SkipForward, Volume1, Volume2, VolumeX, Maximize2, Minimize2, Bluetooth,
  X, Clapperboard, Music, Settings, Shuffle, Repeat, Repeat1, Sparkles, Check, ChevronDown,
} from "lucide-react";
import { usePlayer } from "../store/player";
import { useLib } from "../store/library";
import { useTheme } from "../store/theme";
import { apiFetch, fmt } from "../lib/api";

const Q = { highres: "4K+", hd2160: "4K", hd1440: "1440p", hd1080: "1080p", hd720: "720p", large: "480p", medium: "360p", small: "240p", tiny: "144p" };

const QP = {
  auto: ["Automática", 0], "360": ["360p", 640], "480": ["480p", 854],
  "720": ["720p (HD)", 1280], "1080": ["1080p (Full HD)", 1920], "2160": ["4K (máxima)", 3840],
};

function Slider({ value, max, onChange, label, className = "" }) {
  const pct = max ? (value / max) * 100 : 0;
  return (
    <input type="range" min="0" max={max || 1} step="any" value={value} onChange={(e) => onChange(+e.target.value)}
      aria-label={label} className={`echo-range ${className}`} style={{ "--p": `${pct}%` }} />
  );
}

const Seg = ({ value, onChange, options, label }) => (
  <div className="flex rounded-full bg-raise p-1" role="group" aria-label={label}>
    {options.map(([v, Icon, t]) => (
      <button key={v} onClick={() => onChange(v)} title={t} aria-label={t} aria-pressed={value === v}
        className={`p-2 rounded-full transition ${value === v ? "bg-echo text-white" : "text-zinc-400 hover:text-white"}`}>
        <Icon size={16} />
      </button>
    ))}
  </div>
);

export default function Player() {
  const yt = useRef(null);
  const box = useRef(null);
  const host = useRef(null);
  const lastVol = useRef(80);
  const hideTimer = useRef(null);
  const fellBack = useRef(false);
  const loadRef = useRef(null);
  const sourceRef = useRef("clip");
  const reqId = useRef(0);
  const [resolved, setResolved] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [fs, setFs] = useState(false);
  const [ctl, setCtl] = useState(true);
  const [pop, setPop] = useState(null);
  const [quality, setQuality] = useState("");
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const h = () => setIsMobile(m.matches);
    m.addEventListener("change", h);
    return () => m.removeEventListener("change", h);
  }, []);
  const [source, setSource] = useState(() => (localStorage.getItem("echo:source") === "audio" ? "audio" : "clip"));
  const s = usePlayer();
  const track = s.current();
  sourceRef.current = source;

  const pick = (key, set) => (v) => { set(v); localStorage.setItem(key, v); };

  // Qualidade: o YouTube escolhe a resolução pelo tamanho interno do player.
  // Aumentamos esse tamanho e reduzimos na tela com scale(), assim ele pede a resolução escolhida.
  const [qpref, setQpref] = useState(() => (localStorage.getItem("echo:q") in QP ? localStorage.getItem("echo:q") : "auto"));
  const [dim, setDim] = useState({ w: 320, h: 180 });
  const firstQ = useRef(true);
  const setQ = (v) => { setQpref(v); localStorage.setItem("echo:q", v); };
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setDim({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (firstQ.current) { firstQ.current = false; return; }
    const p = yt.current;
    const id = p?.getVideoData?.().video_id;
    if (!id) return;
    const t = setTimeout(() => {
      const args = { videoId: id, startSeconds: p.getCurrentTime() };
      usePlayer.getState().playing ? p.loadVideoById(args) : p.cueVideoById(args);
    }, 250);
    return () => clearTimeout(t);
  }, [qpref]);
  const pw = qpref === "auto" ? dim.w : QP[qpref][1];
  const ph = qpref === "auto" ? dim.h : (pw * 9) / 16;
  const k = Math.min(dim.w / pw, dim.h / ph) || 1;
  const wrapStyle = { width: pw, height: ph, transformOrigin: "0 0", transform: `translate(${(dim.w - pw * k) / 2}px, ${(dim.h - ph * k) / 2}px) scale(${k})` };

  loadRef.current = (kind) => {
    const t = usePlayer.getState().current();
    if (!t || !yt.current?.loadVideoById) return;
    if (t.videoId) { // faixa vinda da busca no YouTube: toca direto, sem gastar outra busca
      setError(""); setQuality(""); ++reqId.current;
      yt.current.loadVideoById(t.videoId);
      return;
    }
    setError(""); setQuality("");
    const req = ++reqId.current; // ignora respostas antigas se a pessoa pular rápido
    apiFetch(`/api/resolve?title=${encodeURIComponent(t.title)}&artist=${encodeURIComponent(t.artist.name)}&kind=${kind}`)
      .then((r) => r.json())
      .then((d) => {
        if (req !== reqId.current) return;
        if (d.error) throw new Error(d.error);
        if (!d.videoId) throw new Error("Nenhum vídeo encontrado para esta faixa");
        setResolved({ track: t.id, videoId: d.videoId });
        yt.current.loadVideoById(d.videoId);
      })
      .catch((e) => {
        if (req !== reqId.current) return;
        setError(e.message === "Failed to fetch" ? "Sem conexão com o servidor" : e.message);
        usePlayer.getState().setPlaying(false);
      });
  };

  useEffect(() => {
    const create = () => {
      if (yt.current) return;
      if (!host.current) return;
      const mount = document.createElement("div");
      host.current.replaceChildren(mount);
      yt.current = new window.YT.Player(mount, {
        width: "100%", height: "100%",
        playerVars: { origin: window.location.origin, controls: 1, playsinline: 1, rel: 0, disablekb: 1, modestbranding: 1 },
        events: {
          onReady: () => setReady(true),
          onAutoplayBlocked: () => {
            usePlayer.getState().setPlaying(false);
            setError("Toque no ▶ do vídeo para iniciar.");
          },
          onPlaybackQualityChange: (e) => setQuality(e.data),
          onError: () => {
            if (sourceRef.current === "clip" && !fellBack.current && !usePlayer.getState().current()?.videoId) { fellBack.current = true; loadRef.current("audio"); }
            else { usePlayer.getState().setPlaying(false); setError("Vídeo indisponível. Escolha outro resultado."); }
          },
          onStateChange: (e) => {
            if (e.data === 0) {
              const st = usePlayer.getState();
              if (st.repeat === "one" || (st.repeat === "all" && st.queue.length === 1)) { yt.current.seekTo(0, true); yt.current.playVideo(); }
              else st.next();
            }
            if (e.data === 1) { setError(""); usePlayer.getState().setPlaying(true); }
            if (e.data === 2) usePlayer.getState().setPlaying(false);
          },
        },
      });
    };
    const fail = () => {
      setError("Não foi possível carregar o YouTube. Confira a conexão e tente novamente.");
      usePlayer.getState().setPlaying(false);
    };
    window.addEventListener("echo:yt-error", fail);
    if (window.YT?.Player) create();
    else {
      window.onYouTubeIframeAPIReady = create;
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.onerror = () => {
          tag.remove();
          window.dispatchEvent(new Event("echo:yt-error"));
        };
        tag.src = "https://www.youtube.com/iframe_api";
        document.body.appendChild(tag);
      }
    }
    return () => {
      ++reqId.current;
      window.removeEventListener("echo:yt-error", fail);
      if (window.onYouTubeIframeAPIReady === create) delete window.onYouTubeIframeAPIReady;
      yt.current?.destroy?.();
      yt.current = null;
      clearTimeout(hideTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!track || !ready) return;
    fellBack.current = false;
    loadRef.current(source);
  }, [track?.id, ready, source]);

  useEffect(() => {
    if (!track) return;
    useLib.getState().pushRecent(track);
    document.title = `${track.title} · ${useTheme.getState().appName.trim() || "ECHO"}`;
  }, [track?.id]);

  useEffect(() => {
    const t = setInterval(() => {
      if (yt.current?.getCurrentTime) s.setProgress(yt.current.getCurrentTime() || 0, yt.current.getDuration() || 0);
    }, 400);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { yt.current?.setVolume?.(s.volume); }, [s.volume, ready]);

  useEffect(() => {
    const h = () => setFs(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);
  const toggleFs = () => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen());
  const wake = () => { setCtl(true); clearTimeout(hideTimer.current); hideTimer.current = setTimeout(() => setCtl(false), 2500); };

  useEffect(() => {
    if (!("mediaSession" in navigator) || !track) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title, artist: track.artist.name, album: track.album.title,
      artwork: [{ src: track.album.cover_big, sizes: "500x500", type: "image/jpeg" }],
    });
    const st = usePlayer.getState;
    navigator.mediaSession.setActionHandler("play", () => yt.current?.playVideo());
    navigator.mediaSession.setActionHandler("pause", () => yt.current?.pauseVideo());
    navigator.mediaSession.setActionHandler("previoustrack", () => st().prev());
    navigator.mediaSession.setActionHandler("nexttrack", () => st().next());
    return () => {
      navigator.mediaSession.metadata = null;
      for (const action of ["play","pause","nexttrack","previoustrack"]) navigator.mediaSession.setActionHandler(action, null);
    };
  }, [track?.id]);

  const toggle = () => track && (s.playing ? yt.current?.pauseVideo?.() : yt.current?.playVideo?.());
  const seek = (v) => yt.current?.seekTo(v, true);
  const toggleMute = () => {
    if (s.volume > 0) { lastVol.current = s.volume; s.setVolume(0); } else s.setVolume(lastVol.current || 80);
  };
  // Atalhos: espaço = play/pause, Shift+setas = faixa, M = mudo
  useEffect(() => {
    const onKey = (e) => {
      if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return;
      if (e.code === "Space") { e.preventDefault(); toggle(); }
      else if (e.shiftKey && e.code === "ArrowRight") usePlayer.getState().next();
      else if (e.shiftKey && e.code === "ArrowLeft") usePlayer.getState().prev();
      else if (e.key === "m") toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const maxQuality = () => { setPop(null); setTimeout(toggleFs, 50); };
  const VolIcon = s.volume === 0 ? VolumeX : s.volume < 50 ? Volume1 : Volume2;
  const side = (on) => `transition hover:scale-110 ${on ? "text-echo" : "text-zinc-400 hover:text-white"}`;

  const place = isMobile
    ? sheet ? `left-4 right-4 top-16 z-[70] aspect-video min-h-[200px]` : "right-2 bottom-[calc(8rem+env(safe-area-inset-bottom))] z-20 w-[min(90vw,356px)] h-[200px]"
    : `right-4 bottom-28 z-20 w-[356px] h-[200px] ${track ? "" : "opacity-0 pointer-events-none"}`;
  const pct = s.duration ? (s.progress / s.duration) * 100 : 0;

  const Transport = ({ big }) => (
    <div className="flex items-center gap-5">
      <button onClick={() => s.setShuffle(!s.shuffle)} aria-label="Aleatório" aria-pressed={s.shuffle} title="Aleatório" className={side(s.shuffle)}><Shuffle size={big ? 22 : 18} /></button>
      <button onClick={s.prev} aria-label="Anterior" className="text-zinc-300 hover:text-white hover:scale-110 transition"><SkipBack size={big ? 28 : 22} fill="currentColor" /></button>
      <button onClick={toggle} disabled={!track} aria-label={s.playing ? "Pausar" : "Tocar"}
        className={`${big ? "w-14 h-14" : "w-10 h-10"} rounded-full bg-white text-black grid place-items-center hover:scale-110 active:scale-95 transition disabled:opacity-40`}>
        {s.playing ? <Pause size={big ? 26 : 20} fill="currentColor" /> : <Play size={big ? 26 : 20} fill="currentColor" className="ml-0.5" />}
      </button>
      <button onClick={() => s.next()} aria-label="Próxima" className="text-zinc-300 hover:text-white hover:scale-110 transition"><SkipForward size={big ? 28 : 22} fill="currentColor" /></button>
      <button onClick={s.cycleRepeat} aria-label="Repetir" title={s.repeat === "one" ? "Repetir esta música" : s.repeat === "all" ? "Repetir a fila" : "Repetir desligado"} className={side(s.repeat !== "off")}>
        {s.repeat === "one" ? <Repeat1 size={big ? 22 : 18} /> : <Repeat size={big ? 22 : 18} />}
      </button>
    </div>
  );

  const videoId = track?.videoId || (resolved && resolved.track === track?.id ? resolved.videoId : null);
  const apps = <YouTubeApps videoId={videoId} seconds={s.progress} pause={() => yt.current?.pauseVideo?.()} />;
  const mobileUI = (
    <>
      {track && !sheet && (
        <div onClick={() => setSheet(true)} className="md:hidden fixed inset-x-2 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 overflow-hidden rounded-xl bg-raise/95 backdrop-blur p-2 shadow-xl">
          <img src={track.album.cover_small} alt="" className="w-11 h-11 rounded-md shrink-0 object-cover" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold truncate text-sm">{track.title}</p>
            <p className="text-xs text-zinc-400 truncate">{error || track.artist.name}</p>
          </div>
          <button onClick={(e) => { e.stopPropagation(); toggle(); }} aria-label={s.playing ? "Pausar" : "Tocar"} className="w-10 h-10 grid place-items-center">
            {s.playing ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
          </button>
          <button onClick={(e) => { e.stopPropagation(); s.next(); }} aria-label="Próxima" className="w-10 h-10 grid place-items-center"><SkipForward size={22} fill="currentColor" /></button>
          <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10"><div className="h-full bg-echo" style={{ width: `${pct}%` }} /></div>
        </div>
      )}
      {sheet && track && (
        <div className="md:hidden fixed inset-0 z-[60] flex flex-col overflow-hidden bg-gradient-to-b from-[var(--tint)] to-ink pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center justify-between h-16 px-4 shrink-0">
            <button onClick={() => setSheet(false)} aria-label="Fechar"><ChevronDown size={30} /></button>
            <p className="text-sm font-semibold">Tocando agora</p>
            <span className="w-7" />
          </div>
          <div className={`mx-4 shrink-0 aspect-video min-h-[200px]`} />
          <div className="px-4 pt-4 pb-8 space-y-4 overflow-y-auto min-h-0">
            <div>
              <p className="text-2xl font-bold">{track.title}</p>
              <p className="text-zinc-300">{track.artist.name}</p>
              {error && <p className="text-sm text-red-400">{error}</p>}
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-400 tabular-nums">
              <span className="w-10 text-right">{fmt(s.progress)}</span>
              <Slider value={s.progress} max={s.duration} onChange={seek} label="Progresso" className="flex-1" />
              <span className="w-10">{fmt(s.duration)}</span>
            </div>
            <div className="flex justify-center">{Transport({ big: true })}</div>
            {apps}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Seg label="Fonte" value={source} onChange={pick("echo:source", setSource)} options={[["clip", Clapperboard, "Clipe oficial"], ["audio", Music, "Versão do álbum"]]} />
              <button onClick={() => s.setAutoplay(!s.autoplay)} aria-pressed={s.autoplay} aria-label="Rádio automática" className={`p-2 rounded-full bg-raise ${s.autoplay ? "text-echo" : "text-zinc-400"}`}><Sparkles size={18} /></button>
              <button onClick={toggleFs} aria-label="Tela cheia" className="p-2 rounded-full bg-raise text-zinc-300"><Maximize2 size={18} /></button>
            </div>
            <div className="flex items-center justify-center gap-3 text-sm text-zinc-400">
              <label htmlFor="qsel">Qualidade</label>
              <select id="qsel" value={qpref} onChange={(e) => setQ(e.target.value)} className="rounded-lg bg-raise px-3 py-2 text-white">
                {Object.entries(QP).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <span>Em uso: {Q[quality] || "—"}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (
    <>
      <div id="video-box" ref={box} onMouseMove={fs ? wake : undefined}
        className={`group fixed ${place} rounded-xl overflow-hidden bg-black shadow-2xl transition-opacity duration-300 ${fs && !ctl ? "cursor-none" : ""}`}>
        <div className="absolute left-0 top-0" style={wrapStyle} ref={host}/>
        {!fs && <button aria-label="Encerrar vídeo" onClick={() => usePlayer.setState({queue: [], index: 0, playing: false, progress: 0, duration: 0})} className="absolute top-2 left-2 p-2 bg-black/70 rounded-full"><X size={16}/></button>}
        {!fs && <button onClick={toggleFs} aria-label="Tela cheia" className="absolute top-2 right-2 p-2 rounded-full bg-black/60 md:opacity-0 md:group-hover:opacity-100 transition hover:bg-echo"><Maximize2 size={16} /></button>}
        {fs && (
          <div className={`absolute inset-0 flex flex-col justify-between pointer-events-none transition-opacity duration-300 ${ctl ? "opacity-100" : "opacity-0"}`}>
            <div className="pointer-events-auto flex items-start justify-between p-6 bg-gradient-to-b from-black/80 to-transparent">
              <div>
                <p className="text-2xl font-bold">{track?.title}</p>
                <p className="text-zinc-300">{track?.artist.name}{quality && Q[quality] ? ` · ${Q[quality]}` : ""}</p>
              </div>
              <button onClick={toggleFs} aria-label="Sair da tela cheia" className="p-3 rounded-full bg-white/10 hover:bg-echo transition"><Minimize2 size={20} /></button>
            </div>
            <div className="pointer-events-auto flex flex-col items-center gap-3 p-6 bg-gradient-to-t from-black/85 to-transparent">
              <div className="flex items-center gap-3 w-full max-w-4xl text-sm tabular-nums text-zinc-300">
                <span className="w-12 text-right">{fmt(s.progress)}</span>
                <Slider value={s.progress} max={s.duration} onChange={seek} label="Progresso" className="flex-1" />
                <span className="w-12">{fmt(s.duration)}</span>
              </div>
              {Transport({ big: true })}
            </div>
          </div>
        )}
      </div>

      {!isMobile && /Android/i.test(navigator.userAgent) && videoId && !fs &&
        <div className="fixed bottom-[320px] right-4 w-[356px] z-20 bg-panel rounded-xl max-h-[40dvh] overflow-y-auto">{apps}</div>}
      {!isMobile && (
      <footer className="relative z-30 col-span-full grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.5fr)] items-center px-2">
        <div className="flex items-center gap-3 min-w-0">
          {track && (
            <>
              <img key={track.id} src={track.album.cover_small} alt="" className="w-14 h-14 rounded-md shrink-0 shadow-lg object-cover" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold truncate">{track.title}</p>
                  <div className={`eq shrink-0 ${s.playing ? "" : "paused"}`}><span /><span /><span /></div>
                </div>
                <p className="text-sm text-zinc-400 truncate">{track.artist.name}</p>
                {error && <p className="text-xs text-red-400 truncate" title={error}>{error}</p>}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col items-center gap-1.5">
          {Transport({})}
          <div className="flex items-center gap-2 w-full max-w-xl text-xs text-zinc-400 tabular-nums">
            <span className="w-10 text-right">{fmt(s.progress)}</span>
            <Slider value={s.progress} max={s.duration} onChange={seek} label="Progresso" className="flex-1" />
            <span className="w-10">{fmt(s.duration)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <Seg label="Fonte" value={source} onChange={pick("echo:source", setSource)} options={[["clip", Clapperboard, "Clipe oficial"], ["audio", Music, "Versão do álbum"]]} />
          <button onClick={() => s.setAutoplay(!s.autoplay)} aria-label="Rádio automática" aria-pressed={s.autoplay}
            title={s.autoplay ? "Rádio ligada: ao acabar a fila, toca músicas parecidas" : "Rádio desligada"} className={side(s.autoplay)}><Sparkles size={18} /></button>
          <button onClick={() => setPop(pop === "q" ? null : "q")} aria-label="Qualidade" title="Qualidade"
            className={`flex items-center gap-1 text-xs font-semibold tabular-nums transition ${pop === "q" ? "text-echo" : "text-zinc-400 hover:text-white"}`}>
            <Settings size={18} />{Q[quality] || ""}
          </button>
          <button onClick={() => setPop(pop === "bt" ? null : "bt")} aria-label="Bluetooth" title="Bluetooth" className={side(pop === "bt")}><Bluetooth size={18} /></button>
          <button onClick={toggleMute} aria-label="Silenciar" className="text-zinc-400 hover:text-white transition"><VolIcon size={20} /></button>
          <Slider value={s.volume} max={100} onChange={s.setVolume} label="Volume" className="w-20" />
        </div>

        {pop === "q" && (
          <div className="absolute bottom-full right-2 mb-3 w-80 rounded-xl bg-raise p-4 shadow-2xl text-sm space-y-3">
            <p className="font-semibold flex items-center gap-2"><Settings size={16} className="text-echo" /> Qualidade do vídeo</p>
            <p className="text-zinc-400">Em uso agora: <b className="text-white">{Q[quality] || "aguardando…"}</b></p>
            <div className="space-y-1">
              {Object.entries(QP).map(([key, [label]]) => (
                <button key={key} onClick={() => setQ(key)} aria-pressed={qpref === key}
                  className={`w-full flex items-center justify-between rounded-md px-3 py-2 text-left transition ${qpref === key ? "bg-echo text-white" : "hover:bg-white/10"}`}>
                  {label}{qpref === key && <Check size={16} />}
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-400">O YouTube ainda pode entregar menos se a internet não aguentar ou se o clipe não tiver essa resolução. 4K exige um computador forte.</p>
            <button onClick={maxQuality} className="rounded-full bg-white/10 px-4 py-2 font-semibold hover:bg-echo transition">Ver em tela cheia</button>
          </div>
        )}
        {pop === "bt" && (
          <div className="absolute bottom-full right-2 mb-3 w-80 rounded-xl bg-raise p-4 shadow-2xl text-sm space-y-3">
            <p className="font-semibold flex items-center gap-2"><Bluetooth size={16} className="text-echo" /> Fone ou caixa Bluetooth</p>
            <p className="text-zinc-400">O navegador não consegue parear aparelhos. Isso é feito pelo sistema, e o som do ECHO sai por ele automaticamente.</p>
            <ol className="list-decimal pl-4 text-zinc-300 space-y-1">
              <li>Pareie o aparelho nas configurações de Bluetooth.</li>
              <li>Escolha-o como saída de som.</li>
              <li>Os botões do fone (play, próxima, anterior) controlam o ECHO.</li>
            </ol>
            <a href="ms-settings:bluetooth" className="inline-block rounded-full bg-echo px-4 py-2 font-semibold hover:brightness-110 transition">Abrir Bluetooth do Windows</a>
          </div>
        )}
      </footer>
      )}
      {isMobile && mobileUI}
    </>
  );
}
