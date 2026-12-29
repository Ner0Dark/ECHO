// Os provedores retornam metadados. O servidor não baixa nem retransmite áudio.
const headers = { 'User-Agent': 'EchoSoundStudio/1.0 (https://github.com/Ner0Dark/ECHO)' };
async function json(url) {
  const response = await fetch(url, {headers, signal:AbortSignal.timeout(5200)});
  if (!response.ok) throw new Error('Catálogo indisponível');
  return response.json();
}

const label = value => String(Array.isArray(value) ? value.join(', ') : value || '').trim().slice(0,200);
const allowed = value => /^https?:\/\/creativecommons\.org\/publicdomain\/(zero|mark)\/1\.0\/?(?:deed\.[a-z_-]+\/?)?$/i.test(value);
const license = value => value.includes('/zero/') ? 'CC0' : 'Domínio público';
const safeLink = (value,hosts) => {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && hosts.includes(u.hostname);
  } catch { return false; }
};

export function parseOpenverse(row) {
  if (!['cc0','pdm'].includes(row.license) || !allowed(row.license_url)) return null;
  if (!safeLink(row.url,['upload.wikimedia.org','cdn.freesound.org']) ||
      !safeLink(row.foreign_landing_url,['commons.wikimedia.org','freesound.org','www.freesound.org'])) return null;
  if (!/\.(ogg|oga|mp3|wav|flac|opus|m4a)$/i.test(new URL(row.url).pathname)) return null;
  return { id:'ov:'+row.id, title:label(row.title), by:label(row.creator), duration:Math.round(Number(row.duration || 0)/1000),
    provider:'Openverse', license:license(row.license_url), page:row.foreign_landing_url, stream:row.url };
}

async function openverse(term) {
  const query = new URLSearchParams({q:term,license:'cc0,pdm',page_size:'20'});
  const data = await json('https://api.openverse.org/v1/audio/?'+query);
  return data.results.map(parseOpenverse).filter(Boolean);
}

export function parseArchive(id,data) {
  const m = data.metadata;
  if (!/^[A-Za-z0-9_.-]+$/.test(id) || !m || m.identifier !== id || m.mediatype !== 'audio' ||
      !allowed(m.licenseurl) || m['access-restricted-item'] === 'true' || m['access-restricted-item'] === true) return [];
  const tracks = (data.files || []).filter(f => !f.private && /^[^/\\]+\.mp3$/i.test(f.name));
  return tracks.slice(0,24).map(f => ({
    id:'ia:'+id+':'+f.name,
    title:label(f.title || (tracks.length === 1 && m.title) || f.name.replace(/\.mp3$/i,'')),
    by:label(f.artist || f.creator || m.creator),
    duration:Math.round(String(f.length || 0).split(':').reduce((s,v)=>60*s+Number(v),0)) || 0,
    provider:'Internet Archive', license:license(m.licenseurl),
    page:'https://archive.org/details/'+id,
    stream:'https://archive.org/download/'+id+'/'+encodeURIComponent(f.name),
  }));
}

async function archive(term) {
  const words = term.match(/[\p{L}\p{N}]+/gu)?.slice(0,9);
  if (!words?.length) return [];
  const phrase = words.map(w=>'("'+w+'")').join(' AND ');
  const params = new URLSearchParams({ q:'mediatype:audio AND licenseurl:(*publicdomain*) AND ('+phrase+')',
    fl:'identifier,licenseurl',rows:'4',output:'json' });
  const data = await json('https://archive.org/advancedsearch.php?'+params);
  const items = data.response.docs.filter(d=>allowed(d.licenseurl) && /^[\w.-]+$/.test(d.identifier));
  const details = await Promise.allSettled(items.map(async ({identifier:id}) =>
    parseArchive(id,await json('https://archive.org/metadata/'+id))));
  if (details.length && details.every(d=>d.status==='rejected')) throw new Error('Metadados indisponíveis');
  return details.flatMap(d=>d.value || []);
}

export function registerOpenAudio(app,cached) {
  const pending = new Map();
  app.get('/api/open-audio',async (req,res) => {
    const q = String(req.query.q || '').trim().replace(/\s+/g,' ').slice(0,100);
    if (!/[\p{L}\p{N}]/u.test(q)) return res.json({data:[],unavailable:[]});
    const key = 'open:'+q.toLowerCase();
    if (!pending.has(key)) {
      if (pending.size >= 8) return res.status(429).json({error:'Tente novamente em instantes.'});
      const result = cached(key, async () => {
        const rows = await Promise.allSettled([openverse(q),archive(q)]);
        const unavailable = ['Openverse','Internet Archive'].filter((_,i)=>rows[i].status==='rejected');
        const data = rows.flatMap(r=>r.value || []).filter(t=>t.title);
        if (unavailable.length) throw Object.assign(new Error('Parcial'),{partial:{data,unavailable}});
        return {data,unavailable};
      }, 900000).catch(e=>e.partial || {data:[],unavailable:['Openverse','Internet Archive']})
        .finally(()=>pending.delete(key));
      pending.set(key,result);
    }
    res.json(await pending.get(key));
  });
}
