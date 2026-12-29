import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createStore, get, set, del, keys, entries, setMany } from 'idb-keyval';
import { FolderSync, RefreshCw } from 'lucide-react';
import { scanAudio, audioId } from '../lib/localAudio';
import { useUI } from '../store/ui';

const Local = createContext(null);
export const useOffline = () => useContext(Local);

function problem(e) {
  if (e.name === 'QuotaExceededError') return 'Sem espaço para novas cópias. Libere espaço e atualize.';
  if (e.name === 'NotAllowedError' || e.name === 'SecurityError') return 'Acesso negado. Escolha uma subpasta de músicas e permita a leitura.';
  return 'Não foi possível ler a pasta. Escolha a pasta novamente ou importe os arquivos.';
}

export function OfflineProvider({owner, children}) {
  const stores = useMemo(() => ({
    files: createStore('echo-audio-' + owner, 'files'),
    settings: createStore('echo-directory-' + owner, 'settings'),
  }), [owner]);
  const [tracks, list] = useState([]);
  const [folder, connect] = useState(null);
  const [status, report] = useState('');
  const [scanning, busy] = useState(false);
  const [refresh, tick] = useState(0);
  const [ready, loaded] = useState(false);
  const supported = typeof window.showDirectoryPicker === 'function';
  const read = useCallback(async () => list((await entries(stores.files)).map(([id,file]) => ({
    id, file, title: file.name.replace(/\.[^.]+$/, ''),
  }))), [stores]);

  useEffect(() => {
    let current = true;
    async function restore() {
      await read();
      const saved = await get('directory', stores.settings);
      if (current && saved && supported) connect(saved);
    }
    restore().catch(() => report('Não foi possível abrir a biblioteca local.')).finally(() => loaded(true));
    return () => { current = false; };
  }, [read, stores, supported]);

  useEffect(() => {
    if (!folder) return;
    let current = true, running = false, previous = new Set();
    async function check() {
      if (!current || running || document.hidden) return;
      running = true;
      try {
        const permission = await folder.queryPermission({mode:'read'});
        if (!current) return;
        if (permission !== 'granted') {
          report('Clique em Atualizar e permita a leitura para retomar a importação.');
          return;
        }
        const known = new Set(await keys(stores.files));
        const ignored = await keys(stores.settings);
        for (const key of ignored) if (key.startsWith('local:')) known.add(key);
        const result = await scanAudio(folder, known, previous, Date.now(), () => current);
        if (!current) return;
        previous = result.seen;
        if (result.additions.length) {
          busy(true);
          let copied = 0;
          try {
            for (const [id,file] of result.additions) {
              if (!current) break;
              // Copiar os bytes para o IndexedDB em vez de guardar uma referência ao disco.
              const copy = new File([await file.arrayBuffer()], file.name, {type:file.type,lastModified:file.lastModified});
              if (!current) break;
              await set(id,copy,stores.files);
              copied++;
            }
          } finally {
            if (current && copied) {
              await read();
              useUI.getState().showToast(copied === 1 ? '1 áudio salvo offline' : copied + ' áudios salvos offline');
            }
          }
        }
        if (current) report(previous.size ? 'Aguardando o arquivo terminar de salvar…' : 'Pasta atualizada');
      } catch (e) { if (current) report(problem(e)); }
      finally { running = false; if (current) busy(false); }
    }
    check();
    const timer = setInterval(check, 10000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus',check);
    };
  }, [read, folder, stores, refresh]);

  async function choose() {
    try {
      const dir = await window.showDirectoryPicker({mode:'read',id:'echo-music'});
      await set('directory', dir, stores.settings);
      report('Verificando a pasta…');
      connect(dir);
    } catch (err) { if (err.name !== 'AbortError') report(problem(err)); }
  }
  async function sync() {
    try {
      if (await folder.requestPermission({mode:'read'}) !== 'granted') return report('Sem permissão de leitura.');
      report('Verificando a pasta…');
      tick(n => n+1);
    } catch (e) { report(problem(e)); }
  }
  async function disconnect() {
    try {
      await del('directory', stores.settings);
      connect(null); busy(false);
      report('Pasta desconectada. As cópias continuam disponíveis.');
    } catch (e) { report(problem(e)); }
  }
  async function add(files) {
    await setMany(files.map(f => [audioId(f),f]), stores.files);
    for (const file of files) await del(audioId(file),stores.settings);
    await read();
  }
  async function removeFile(id) {
    await set(id,true,stores.settings);
    await del(id,stores.files);
    await read();
  }
  return <Local.Provider value={{tracks, add, removeFile, folder, status, scanning, supported, ready, choose, sync, disconnect}}>
    {children}
  </Local.Provider>;
}

export function FolderControls() {
  const {folder, status, scanning, supported, ready, choose, sync, disconnect} = useOffline();
  return <div className="rounded-xl bg-raise p-4 space-y-3">
    <div className="flex items-center gap-2 text-echo-soft"><FolderSync size={20}/><strong className="truncate">{folder ? folder.name : 'Importação automática'}</strong></div>
    <p className="text-sm text-zinc-300">{supported
      ? 'Escolha uma pasta só de músicas. O Echo copia os áudios dela a cada 10 segundos com a aba visível e quando você volta. Não inclui subpastas nem envia arquivos à nuvem.'
      : 'Este navegador não permite acompanhar pastas. Use Importar áudios para selecionar várias faixas de uma vez.'}</p>
    {supported && <div className="flex gap-2 flex-wrap">
      {folder && <button className="pill primary" disabled={scanning} onClick={sync}><RefreshCw size={15}/> Atualizar</button>}
      <button className="pill" disabled={!ready || scanning} onClick={choose}>{folder ? 'Trocar pasta' : 'Vincular pasta'}</button>
      {folder && <button className="pill" onClick={disconnect}>Desvincular</button>}
    </div>}
    <p role="status" className="text-sm text-echo-soft">{scanning ? 'Salvando para ouvir offline…' : status}</p>
  </div>;
}
