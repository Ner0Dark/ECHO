import { Studio } from '../components/Studio.jsx';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { get } from '../lib/api';
import { usePlayer } from '../store/player';
import { useLib } from '../store/library';
import { useAuth } from '../store/auth';
import { useProfile } from '../store/profile';
import Card from '../components/Card.jsx';

export default function Home() {
  const [chart, setChart] = useState(null);
  const [genres, setGenres] = useState([]);
  const [recs, setRecs] = useState([]);
  const [error, setError] = useState(false);
  const playTrack = usePlayer((s) => s.playTrack);
  const nav = useNavigate();
  const last = useLib((s) => s.recents[0]);
  const fullName = useAuth((s) => s.user?.user_metadata?.full_name);
  const pname = useProfile((s) => s.name);
  const first = (pname || fullName || '').split(' ')[0];
  const [hour] = useState(() => new Date().getHours());
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  useEffect(() => {
    get('/api/chart').then(setChart).catch(() => setError(true));
    get('/api/genres').then((r) => setGenres(r.data || [])).catch(() => {});
  }, []);
  useEffect(() => {
    if (last?.artist?.id) get(`/api/radio?artist=${last.artist.id}`).then((r) => setRecs((r.data || []).slice(0, 10))).catch(() => {});
  }, [last?.artist?.id]);

  const tracks = chart?.tracks?.data || [];
  const grid = 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2';
  return (
    <div className="space-y-7">
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">{greeting}{first ? `, ${first}` : ''}</h1>
      <Studio/>
      {error && <p role="status" className="text-zinc-400">Catálogo indisponível. Você ainda pode ouvir seus arquivos.</p>}
      {!chart && !error && <div className="h-24 rounded-xl bg-raise animate-pulse" aria-label="Carregando catálogo"/>}
      {(chart || genres.length > 0) && <>

      {recs.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold mb-4">Porque você ouviu {last.artist.name}</h2>
          <div className={grid}>
            {recs.map((t) => <Card key={t.id} img={t.album.cover_medium} title={t.title} subtitle={t.artist.name} onClick={() => playTrack(t, recs)} />)}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-2xl font-bold mb-4">Descobrir por estilo</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {genres.map((g, i) => (
            <Link key={g.id} to={`/genre/${g.id}`}
              style={{ background: `linear-gradient(135deg, hsl(calc(var(--h) + ${((i * 13) % 50) - 25}) 45% 26%), hsl(calc(var(--h) + ${((i * 13) % 40) - 20}) 45% 14%))` }}
              className="relative h-24 overflow-hidden rounded-xl p-4 text-xl font-bold hover:scale-[1.03] hover:brightness-110 transition">
              <span className="relative z-10 block max-w-[85%] text-base leading-tight [overflow-wrap:anywhere] [text-shadow:0_1px_4px_black]">{g.name}</span>
              <img src={g.picture_medium} alt="" className="absolute -right-3 -bottom-4 w-16 h-16 rotate-12 rounded-md object-cover shadow-xl" />
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">Mais tocadas agora</h2>
        <div className={grid}>
          {tracks.slice(0, 10).map((t) => <Card key={t.id} img={t.album.cover_medium} title={t.title} subtitle={t.artist.name} onClick={() => playTrack(t, tracks)} />)}
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">Artistas em alta</h2>
        <div className={grid}>
          {(chart?.artists?.data || []).slice(0, 5).map((a) => <Card key={a.id} round img={a.picture_medium} title={a.name} subtitle="Artista" onClick={() => nav(`/search?q=${encodeURIComponent(a.name)}`)} />)}
        </div>
      </section>
      </>}
    </div>
  );
}
