export function clean(value = '') {
  return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu,' ')
    .replace(/\b(official|oficial|video|audio|lyrics?|letra|clipe|visualizer|hd|mp3|ogg|wav|flac)\b/g,' ')
    .replace(/\b(featuring|ft)\b/g,'feat').replace(/\s+/g,' ').trim();
}

const versions = /\b(cover|remix|live|ao vivo|acoustic|acustico|instrumental|karaoke|slowed|sped up|nightcore|reverb|edit|remaster(?:ed)?)\b/g;
const contains = (text, part) => !!part && (' '+text+' ').includes(' '+part+' ');

export function matches(tracks, term, target) {
  const title = clean(target?.title || term);
  const artist = clean(target?.artist?.name);
  const base = title.replace(versions,'').replace(/\s+/g,' ').trim() || title;
  if (!base) return [];
  const results = [];
  const seen = new Set();
  for (const track of tracks) {
    const key = track.stream || track.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = clean(track.title);
    const by = clean(track.by);
    if (!target) {
      if (base.split(' ').every(word=>contains(name+' '+by,word))) {
        results.push({track,score:name===title ? 2 : 1,label:'Resultado da busca'});
      }
      continue;
    }
    if (!contains(name,base)) continue;
    const sameArtist = artist && (artist===by || (!by && contains(name,artist)));
    const sameTitle = name===title || name===artist+' '+title || name===title+' '+artist;
    const compareTime = track.duration > 0 && target.duration > 0;
    const delta = Math.abs(track.duration-target.duration);
    let score = 1, label = 'Título parecido';
    if (String(name.match(versions)) !== String(title.match(versions))) label = 'Versão diferente';
    else if (artist && by && artist!==by) label = 'Artista diferente';
    else if (compareTime && delta>Math.max(5,target.duration*0.04)) label = 'Duração diferente';
    else if (sameArtist && sameTitle) {
      score = compareTime ? 5 : 4;
      label = compareTime ? 'Provável correspondência' : 'Título e artista coincidem';
    } else if (sameTitle) {
      score = 3;
      label = 'Mesmo título · confira o artista';
    }
    results.push({track,score,label});
  }
  return results.sort((a,b)=>b.score-a.score || Number(!!b.track.file)-Number(!!a.track.file));
}
