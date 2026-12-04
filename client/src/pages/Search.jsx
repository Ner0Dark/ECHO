import { useEffect, useState } from "react";
import { get } from "../lib/api";
import TrackRow from "../components/TrackRow.jsx";

export default function Search() {
  const [q, setQ] = useState("");
  const [tracks, setTracks] = useState([]);

  useEffect(() => {
    if (!q.trim()) return setTracks([]);
    const t = setTimeout(() => get(`/api/search?q=${encodeURIComponent(q)}`).then((r) => setTracks(r.data || [])), 400);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <input
        autoFocus value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="O que você quer ouvir?"
        className="w-full max-w-lg bg-raise rounded-full px-5 py-3 outline-none focus:ring-2 ring-echo mb-6"
      />
      {!q && <p className="text-zinc-400">Busque por músicas, artistas ou álbuns.</p>}
      {tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={tracks} n={i + 1} />)}
    </div>
  );
}
