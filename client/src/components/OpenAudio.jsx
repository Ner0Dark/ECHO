import { useEffect, useMemo, useState } from 'react';
import { Headphones, Play, ExternalLink } from 'lucide-react';
import { apiFetch, fmt } from '../lib/api';
import { clean, matches } from '../lib/matching';
import { usePlayer } from '../store/player';
import { useOffline } from './Offline';

function useSources(q) {
  const [result, set] = useState(null);
  useEffect(() => {
    if (!q) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiFetch('/api/open-audio?q='+encodeURIComponent(q), {signal:controller.signal});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) set({...data,q});
      } catch {
        if (!controller.signal.aborted) set({q,data:[],unavailable:['Openverse','Internet Archive']});
      }
    }
    load();
    return () => controller.abort();
  }, [q]);
  return q && result?.q===q ? result : {data:[],busy:!!q,unavailable:[]};
}

export default function OpenAudio({term, target, clear}) {
  const {tracks} = useOffline();
  const play = usePlayer(s=>s.playTrack);
  const [limit,show] = useState(4);
  const general = useSources(term);
  const title = clean(target?.title);
  const query = title===clean(term) ? [title,clean(target?.artist?.name)].join(' ').trim() : title;
  const specific = useSources(query!==clean(term) ? query : '');
  const busy = general.busy || specific.busy;
  const missing = [...new Set([...general.unavailable,...specific.unavailable])];
  const rows = useMemo(()=>matches([...tracks,...general.data,...specific.data],term,target),
    [tracks,general.data,specific.data,term,target]);
  return <section className="rounded-2xl bg-raise p-4 mb-6 space-y-3">
    <h2 className="flex items-center gap-2 font-bold text-echo-soft"><Headphones size={20}/>Ouvir com a tela apagada</h2>
    {target && <div className="text-sm break-words">
      <strong>{target.title}</strong> · {target.artist?.name} {target.duration>0 && fmt(target.duration)}
      <button className="block underline text-zinc-300 py-2" onClick={clear}>Voltar à busca geral</button>
    </div>}
    <p className="text-xs text-zinc-300">Biblioteca offline, Openverse e Internet Archive · As faixas online usam internet. Confira a gravação antes de bloquear a tela.</p>
    {rows.slice(0,limit).map(({track:t,label})=><div key={t.id} className="border-t border-white/10 pt-2">
      <button className="flex items-center gap-3 w-full text-left py-2" onClick={()=>play(t)}>
        <Play className="text-echo-soft shrink-0" size={20} fill="currentColor"/>
        <span className="min-w-0 break-words text-sm">
          <span className="block font-semibold">{t.title}</span>
          {t.by && <span className="block text-zinc-300">{t.by}</span>}
          <span className="text-echo-soft text-xs">{label}{t.duration>0 && ' · '+fmt(t.duration)}</span>
        </span>
      </button>
      {t.file ? <span className="text-xs text-zinc-300">Neste aparelho · Offline</span>
        : <a className="inline-flex gap-1 items-center text-xs text-zinc-300 underline py-1" href={t.page} target="_blank" rel="noreferrer">{t.provider} · {t.license}<ExternalLink size={12}/></a>}
    </div>)}
    {limit<rows.length && <button className="pill" onClick={()=>show(limit+6)}>Ver mais ({rows.length-limit})</button>}
    <div role="status" className="text-sm">
      {busy ? 'Consultando acervos…' : !rows.length && 'Nenhuma faixa compatível nas fontes disponíveis. Tente outro título ou importe um arquivo na biblioteca.'}
      {!!missing.length && <p className="text-amber-200">Consulta incompleta · {missing.join(', ')}</p>}
    </div>
  </section>;
}
