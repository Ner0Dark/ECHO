// Junta os dados deste aparelho (a) com os da nuvem (b), sem apagar o que o outro aparelho criou.
// Cada playlist tem a data da última alteração (updatedAt): vale a mais recente, por playlist.
const ts = (x) => x?.updatedAt || 0;
const uniq = (arr) => { const seen = new Set(); return arr.filter((t) => !seen.has(t.id) && seen.add(t.id)); };
// Em empate (dados antigos, sem data) vale o da nuvem
const newer = (local, remote) => (!local ? remote : !remote ? local : ts(local) > ts(remote) ? local : remote);

export function mergeData(a, b) {
  const deleted = { ...(b.deleted || {}) };
  for (const [id, t] of Object.entries(a.deleted || {})) deleted[id] = Math.max(deleted[id] || 0, t);

  const byId = new Map();
  for (const p of [...(b.playlists || []), ...(a.playlists || [])]) {
    const cur = byId.get(p.id);
    if (!cur || ts(p) > ts(cur)) byId.set(p.id, p);
    else if (ts(p) === ts(cur)) byId.set(p.id, { ...cur, tracks: uniq([...(cur.tracks || []), ...(p.tracks || [])]) });
  }
  const playlists = [...byId.values()].filter((p) => !deleted[p.id] || deleted[p.id] < ts(p));

  const la = a.likesAt || 0, lb = b.likesAt || 0;
  const likes = la > lb ? a.likes || [] : lb > la ? b.likes || [] : uniq([...(b.likes || []), ...(a.likes || [])]);

  return {
    playlists, likes, likesAt: Math.max(la, lb), deleted,
    recents: uniq([...(a.recents || []), ...(b.recents || [])]).slice(0, 30),
    theme: newer(a.theme, b.theme),
    profile: newer(a.profile, b.profile),
  };
}

// Texto estável para comparar dois conjuntos de dados (ignora a ordem das chaves)
export const canon = (v) =>
  JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0))) : x));
