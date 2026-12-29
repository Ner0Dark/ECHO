import OpenAudio from "../components/OpenAudio.jsx";
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SquarePlay, Search as Magnifier } from 'lucide-react';
import { apiFetch, capabilities } from '../lib/api';
import { sourceFor, playable } from '../lib/sources';
import { usePlayer } from '../store/player';
import TrackRow from '../components/TrackRow.jsx';

function Results({ term, youtube }) {
  const [target, select] = useState(null);
  const panel = useRef(null);
  const [state, update] = useState({ busy: true, tracks: [] });
  useEffect(() => {
    const controller = new AbortController();
    const path = youtube ? '/api/yt-search' : '/api/search';
    async function search() {
      try {
        const response = await apiFetch(path + '?q=' + encodeURIComponent(term), { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Busca indisponível.');
        update({ tracks: result.data || [] });
      } catch (err) {
        if (!controller.signal.aborted) update({ tracks: [], error: err.message });
      }
    }
    search();
    return () => controller.abort();
  }, [term, youtube]);

  return <>
    {youtube && <div ref={panel} className="scroll-mt-20">
      <OpenAudio term={term} target={target} clear={()=>select(null)}/>
    </div>}
    <TrackResults state={state} term={term} youtube={youtube} find={track=>{
      select(track);
      panel.current?.scrollIntoView({block:'start'});
    }}/>
  </>;
}

function TrackResults({state, term, youtube, find}) {
  if (state.busy) return <p role="status">Buscando em {youtube ? 'YouTube' : 'Catálogo'}…</p>;
  if (state.error) return <p role="alert" className="text-rose-200">{state.error} Tente outra busca ou cole um link.</p>;
  if (!state.tracks.length) return <p>Nenhum resultado para “{term}”. Tente outro nome ou cole o link.</p>;
  return <section>
    <h2 className="text-xl font-bold mb-3">{youtube ? 'YouTube' : 'Catálogo'} · {state.tracks.length} resultados</h2>
    {state.tracks.map((t, i) => <div key={t.id}>
      <TrackRow track={t} queue={state.tracks} n={i + 1}/>
      {youtube && <button className="text-sm text-echo-soft px-3 pb-3 pt-1 hover:underline"
        aria-label={'Buscar '+t.title+' para ouvir com a tela apagada'} onClick={()=>find(t)}>Buscar esta faixa para ouvir com a tela apagada</button>}
    </div>)}
  </section>;
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const term = params.get('q')?.trim() || '';
  const [draft, setDraft] = useState(null);
  const input = draft?.term === term ? draft.value : term;
  const change = value => setDraft({ term, value });
  const [retry, refresh] = useState(0);
  const play = usePlayer(s => s.playTrack);
  const youtube = capabilities.youtube && params.get('source') !== 'catalog';
  const link = /^https?:/i.test(input.trim());
  const source = link && sourceFor(input);


  function submit(e) {
    e.preventDefault();
    if (source) return play(playable(input));
    if (!input.trim() || link) return;
    setDraft(null);
    if (input.trim() === term) refresh(n => n+1);
    else setParams({ q: input.trim(), source: youtube ? 'youtube' : 'catalog' });
  }
  return <div>
    <h1 className="text-3xl mb-5 font-bold">Buscar</h1>
    <form onSubmit={submit} className="space-y-4 mb-6">
      <div className="flex gap-2 max-w-2xl flex-wrap">
        <input required type="search" autoFocus={!term} value={input} onChange={e => change(e.target.value)}
          placeholder="Música, artista ou link" aria-label="Buscar músicas"
          className="min-w-0 flex-1 bg-raise rounded-xl px-4 py-3"/>
        <button className="pill primary" disabled={!input.trim() || (link && !source)}>
          {source ? <SquarePlay size={18}/> : <Magnifier size={18}/>}
          {source ? 'Tocar' : 'Buscar'}
        </button>
      </div>
      {!link && capabilities.youtube && <div className="flex gap-2">
        {['YouTube','Catálogo'].map((name, i) => <button type="button" key={name}
          className={'pill ' + (youtube === !i ? 'primary' : '')} aria-pressed={youtube === !i}
          onClick={() => setParams({ q:input.trim(), source:i ? 'catalog' : 'youtube' })}>
          {!i && <SquarePlay className="text-red-500" size={18}/>}{name}
        </button>)}
      </div>}
    </form>
    {link ? <p>{source ? 'Toque em Tocar para ouvir no Echo · ' + source.name : 'Confira o endereço público do vídeo ou da faixa.'}</p>
      : term && input.trim() === term ? <Results key={JSON.stringify([term,youtube,retry])} term={term} youtube={youtube}/>
      : <p className="text-zinc-400">Busque pelo nome e toque na capa para ouvir aqui. Também dá para colar links do YouTube, Spotify e SoundCloud.</p>}
  </div>;
}
