import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Play } from 'lucide-react';
import { get } from '../lib/api';
import { usePlayer } from '../store/player';
import TrackRow from '../components/TrackRow.jsx';

export default function Genre() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const playTrack = usePlayer((s) => s.playTrack);

  useEffect(() => {
    setData(null); setError(false);
    get(`/api/genre/${id}`).then(setData).catch(() => setError(true));
  }, [id]);

  if (error) return <p className="text-zinc-400">Não foi possível carregar este estilo agora.</p>;
  if (!data) return <div className="space-y-2" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-14 rounded-md bg-raise animate-pulse" />)}</div>;
  return (
    <div>
      <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">{data.name}</h1>
      <p className="mt-2 mb-6 text-zinc-300">As mais tocadas do estilo</p>
      <button onClick={() => playTrack(data.tracks[0], data.tracks)} disabled={!data.tracks.length} aria-label="Tocar" className="mb-6 w-14 h-14 rounded-full bg-echo grid place-items-center hover:scale-105 active:scale-95 transition disabled:opacity-40"><Play size={26} fill="#fff" className="ml-0.5" /></button>
      {data.tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={data.tracks} n={i + 1} />)}
    </div>
  );
}
