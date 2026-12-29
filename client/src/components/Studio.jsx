import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Link2, Headphones, ArrowRight, FolderOpen, Download, Trash2, Play, Disc3, Search } from 'lucide-react';
import { createStore, entries, setMany, del } from 'idb-keyval';
import { downloadZip } from 'client-zip';
import { useAuth } from '../store/auth';
import { usePlayer } from '../store/player';
import { sourceFor } from '../lib/sources';

export function LinkBox({ initial = '' }) {
  const [value, change] = useState(initial);
  const [error, warn] = useState('');
  const play = usePlayer(s => s.playTrack);
  const navigate = useNavigate();
  function submit(e) {
    e.preventDefault();
    const url = value.trim();
    if (!url) return;
    if (!/^https?:/i.test(url)) return navigate('/search?q=' + encodeURIComponent(url));
    const source = sourceFor(url);
    if (!source) return warn('Use um link público completo do YouTube, Spotify ou SoundCloud.');
    play({ id: source.src, external: url, title: source.name });
    warn('');
  }
  return <form onSubmit={submit}>
    <div className="linkbox"><Link2 size={19}/><input required aria-label="Link ou busca" placeholder="Cole um link ou busque uma música" value={value} onChange={e => {change(e.target.value); warn('');}}/>
      <button aria-label="Abrir ou buscar"><ArrowRight size={20}/></button></div>
    {error && <p role="alert" className="mt-2 text-sm text-rose-200">{error}</p>}
  </form>;
}

export function Studio() {
  return <section className="studio">
    <div className="groove" aria-hidden="true"><div/></div>
    <div className="relative max-w-lg">
      <p className="eyebrow"><Headphones size={16}/> ECHO &nbsp; / &nbsp; PLAYER</p>
      <h2>O que vai tocar?</h2>
      <LinkBox/>
      <div className="services"><span>YouTube</span><span>Spotify</span><span>SoundCloud</span></div>
    </div>
    <div className="relative flex flex-wrap gap-3 mt-6">
      <Link className="pill primary" to="/downloader"><FolderOpen size={18}/> Meus arquivos</Link>
      <Link className="pill" to="/search"><Search size={17}/> Explorar</Link>
    </div>
  </section>;
}

const localTrack = ([id, file]) => ({ id, file, title: file.name.replace(/\.[^.]+$/, '') });
export function Files() {
  const owner = useAuth(s => s.user?.id || 'device');
  const [db] = useState(() => createStore('echo-audio-' + owner, 'files'));
  const [tracks, setTracks] = useState([]);
  const [error, warn] = useState('');
  const [busy, setBusy] = useState(false);
  const play = usePlayer(s => s.playTrack);
  const active = usePlayer(s => s.current()?.id);
  const refresh = async () => setTracks((await entries(db)).map(localTrack));
  useEffect(() => { entries(db).then(rows => setTracks(rows.map(localTrack))).catch(() => warn('Armazenamento indisponível neste navegador.')); }, [db]);
  async function run(action) {
    setBusy(true); warn('');
    try { await action(); }
    catch { warn('Não foi possível concluir. Verifique o espaço disponível e as permissões do navegador.'); }
    finally { setBusy(false); }
  }
  function importFiles(e) {
    const files = Array.from(e.target.files).filter(f => f.size && (f.type.startsWith('audio/') || /\.(flac|m4a|wav|mp3|ogg|opus)$/i.test(f.name)));
    e.target.value = '';
    if (!files.length) return warn('Selecione um arquivo de áudio válido.');
    run(async () => {
      await setMany(files.map(f => ['local:' + JSON.stringify([f.name, f.size, f.lastModified]), f]), db);
      await refresh();
    });
  }
  function remove(track) {
    if (!confirm('Remover a cópia de “' + track.title + '” do Echo neste aparelho?')) return;
    run(async () => {
      await del(track.id, db);
      const s = usePlayer.getState();
      const queue = s.queue.filter(t => t.id !== track.id);
      if (s.current()?.id === track.id) usePlayer.setState({ queue: [], index: 0, playing: false });
      else usePlayer.setState({ queue, index: Math.max(0,queue.indexOf(s.current())) });
      await refresh();
    });
  }
  function exportAll() {
    run(async () => {
      const zip = await downloadZip(tracks.map(({file}, i) => ({ name: (i+1) + ' - ' + file.name, input: file }))).blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(zip); a.download = 'Echo.zip'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    });
  }
  return <section className="files space-y-4">
    <p className="eyebrow"><Disc3 size={18}/> NESTE APARELHO</p>
    <h2 className="text-2xl font-bold">Meus arquivos</h2>
    <p className="text-zinc-300 text-sm">Importe seus áudios para ouvir offline e controlar pela tela bloqueada. As cópias ficam só neste navegador e podem ser apagadas se você limpar os dados.</p>
    <div className="flex flex-wrap gap-2">
      <label className="pill primary cursor-pointer focus-within:ring"><FolderOpen size={18}/> Importar áudios<input className="sr-only" type="file" multiple accept="audio/*,.flac,.m4a,.opus" disabled={busy} onChange={importFiles}/></label>
      {!!tracks.length && <button className="pill" disabled={busy} onClick={exportAll}><Download size={17}/> Baixar tudo em ZIP</button>}
    </div>
    {busy && <p role="status">Processando…</p>}{error && <p role="alert">{error}</p>}
    {tracks.map(t => <div key={t.id} className="flex items-center gap-3 border-t border-white/10 pt-3">
      <button className={'flex items-center gap-3 min-w-0 flex-1 ' + (active === t.id ? 'text-echo-soft' : '')} onClick={() => play(t, tracks)}><Play size={18} className="shrink-0"/><span className="truncate">{t.title}</span></button>
      <button disabled={busy} className="p-2" aria-label={'Remover ' + t.title} onClick={() => remove(t)}><Trash2 size={17}/></button>
    </div>)}
    <a className="inline-flex items-center gap-1 text-sm text-echo-soft" href="https://nuclearplayer.com/" target="_blank" rel="noreferrer">Nuclear para computador <ArrowUpRight size={16}/></a>
  </section>;
}
