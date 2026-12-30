const portable = !!window.echoMedia,
  media = (path) => window.echoMedia?.[path] || path;
const $ = (s) => document.querySelector(s),
  main = $("main"),
  audio = $("audio");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const fmt = (s) =>
  Math.floor((s || 0) / 60) +
  ":" +
  String(Math.floor((s || 0) % 60)).padStart(2, "0");
const mod = (n, l) => ((n % l) + l) % l;
const colors = [
  "#155480",
  "#8b1517",
  "#99401c",
  "#614936",
  "#12675f",
  "#672572",
  "#977007",
  "#295681",
  "#922714",
];
const albums = [
  "Maré Alta",
  "Pulso",
  "Sol Poente",
  "Retrato",
  "Ilha",
  "Abissal",
  "Livre",
  "Cromo",
  "Sierra",
].map((name, i) => {
  const artist = [
    "Azul Norte",
    "Cora",
    "Lume",
    "Lia Luz",
    "Brisa Sul",
    "Orbe",
    "Faísca",
    "Satélite",
    "Vale",
  ][i];
  const a = { name, artist, i, cover: media("c" + i + ".jpg"), songs: [] };
  if (i === 2)
    a.songs.push({
      title: "Última luz",
      url: media("sunset.mp3"),
      duration: 48,
      artist,
      id: "sun",
      a,
    });
  a.songs.push({
    title: [
      "Espuma",
      "Em movimento",
      "Horizonte",
      "Fechar os olhos",
      "Coqueiros",
      "Profundezas",
      "Disparada",
      "Mercúrio",
      "Terra vermelha",
    ][i],
    url: media(i + ".mp3"),
    duration: 16,
    artist,
    id: "demo" + i,
    a,
  });
  return a;
});
let idx = 2,
  view = "albums",
  song = albums[2].songs[0],
  queue = albums.flatMap((a) => a.songs),
  shuffle = false,
  repeat = false,
  swipe,
  timer,
  db,
  results = [],
  request = 0;
let likes = new Set(
  JSON.parse(localStorage.getItem("echo-vinyl-hearts") || "[]"),
);
let collections=JSON.parse(localStorage.getItem("echo-sets")||"[]"),activeSet=0,idle
const all = () => albums.flatMap((a) => a.songs);
const cover = (a) =>
  '<span class="cover a' +
  a.i +
  '" style="background-image:url(' +
  a.cover +
  ')">' +
  (a.custom
    ? ""
    : "<b>" + esc(a.name) + "</b><small>" + esc(a.artist) + "</small>") +
  "</span>";
const info = (t) =>
  "<em><span>" +
  esc(t.title) +
  "</span><small>" +
  esc(t.artist) +
  "</small></em>";
const button = (id, icon, title) =>
  '<button id="' + id + '" title="' + title + '">' + icons[icon] + "</button>";
function toast(msg) {
  clearTimeout(timer);
  $("aside").textContent = msg;
  timer = setTimeout(() => ($("aside").textContent = ""), 4000);
}
function focusOn(el) {
  if (!el) return;
  el.classList.add("tv");
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function render(page = view) {
  const old = view;
  const frame=captureArt(old,page);
  view = page;
  request++;
  if (old !== view) main.scrollTop = 0;
  const a = albums[idx];
  document.body.classList.toggle("listening",view==="deck")
  $("#ambience").style.backgroundImage="url("+(view==="deck"?song.a:a).cover+")"
  wake()
  document.body.style.setProperty(
    "--glow",
    colors[(view === "deck" ? song.a : a).i % 9],
  );
  for (const n of document.querySelectorAll("nav button"))
    n.classList.toggle(
      "active",
      n.id === page || (page === "detail" && n.id === "albums"),
    );
  if (view === "albums") {
    if (!$(".stage"))
      main.innerHTML =
        '<section><div class="stage"></div><h1></h1><p></p><div class="pager">' +
        button("left", "chevron-left", "Álbum anterior") +
        "<span></span>" +
        button("right", "chevron-right", "Próximo álbum") +
        "</div></section>";
    const stage = $(".stage");
    for (const card of [...stage.children])
      if (
        Math.min(
          mod(+card.dataset.album - idx, albums.length),
          mod(idx - card.dataset.album, albums.length),
        ) > 4
      )
        card.remove();
    for (let d = -4; d <= 4; d++) {
      const j = mod(idx + d, albums.length),
        b = albums[j],
        k = Math.abs(d);
      let card = stage.querySelector('[data-album="' + j + '"]');
      if (!card) {
        card = document.createElement("button");
        card.dataset.album = j;
        card.innerHTML = cover(b)+'<span class="spine">'+esc(b.artist+" • "+b.name)+'</span>';
        stage.append(card);
      }
      card.title = b.name + " • " + b.artist;
      card.tabIndex = d ? -1 : 0;
      card.className = "card" + (d ? "" : " front");
      card.style.cssText =
        "--x:" +
        Math.sign(d) * (66 + 32 * (k - 1)) +
        "%;--r:" +
        -Math.sign(d) * 63 +
        "deg;--k:" +
        (k ? 0.94 - 0.045 * k : 1) +
        ";z-index:" +
        (8 - k);
    }
    $("main h1").textContent = a.name;
    $("main p").textContent =
      a.artist +
      "  ·  " +
      a.songs.length +
      (a.songs.length === 1 ? " faixa" : " faixas");
    $(".pager span").textContent =
      String(idx + 1).padStart(2, "0") +
      " / " +
      String(albums.length).padStart(2, "0");
  } else if (view === "deck") {
    main.innerHTML =
      '<section><div class="machine">' +
      cover(song.a) +
      '<div class="disc"><div class="sticker"><b>' +
      esc(song.title) +
      "</b><span>" +
      esc(song.artist) +
      '</span></div></div><div class="arm" role="slider" tabindex="0" aria-label="Agulha" aria-valuemin="0" aria-valuemax="100"><span></span></div></div><h1>' +
      esc(song.title) +
      "</h1><p>" +
      esc(song.artist) +
      " · " +
      esc(song.a.name) +
      "</p></section>";
  } else if (view === "detail") {
    main.innerHTML =
      '<section class="split">' +
      cover(a) +
      '<div class="tracks"><button data-go="albums">' +
      icons["arrow-left"] +
      " Álbuns</button><h1>" +
      esc(a.name) +
      "</h1><p>" +
      esc(a.artist) +
      (a.custom ? "" : " · Demo original") +
      '</p><div class="actions"><button class="pill" data-song="0">' +
      icons.play +
      " Ouvir álbum</button><button data-random>" +
      icons.shuffle +
      ' Aleatório</button></div><div class="rows"></div></div></section>';
    rows(a.songs);
  } else if (view === "search") {
    panel(
      "Buscar",
      portable
        ? "Busque por faixa, artista ou álbum na sua coleção."
        : "Busque na coleção ou consulte o catálogo da Apple. Faixas importadas tocam no Echo.",
    );
    $(".panel").insertAdjacentHTML(
      "beforeend",
      '<form><input type="search" aria-label="Buscar" placeholder="Álbum, artista ou faixa" maxlength="120"><div class="actions"><button class="pill">' +
        icons.search +
        ' Buscar álbuns na Apple</button></div></form><div class="rows"></div>',
    );
    $("form input").oninput = (e) => {
      request++;
      const q = e.target.value.toLowerCase();
      rows(
        all().filter((t) =>
          [t.title, t.artist, t.a.name].join(" ").toLowerCase().includes(q),
        ),
      );
    };
    if(portable)$("form .actions").innerHTML='<a target="_blank" rel="noopener" href="https://www.deezer.com/search/">Buscar no Deezer ↗</a>'
    if(portable)$("form input").addEventListener("input",e=>{$("form a").href="https://www.deezer.com/search/"+encodeURIComponent(e.target.value)})
    $("form").onsubmit = (e) => {
      e.preventDefault();
      const q = $("form input").value.trim();
      if (q && !portable) catalog(q);
    };
    $("form input").focus();
    rows(all());
  } else if(view==="lists"||view==="mix"||view==="edit"){
    showSets()
  } else if (view === "import") {
    panel(
      "Importar músicas",
      "Selecione arquivos de áudio do dispositivo. O Echo lê capa, álbum, artista e número da faixa. A coleção fica salva neste navegador.",
    );
    $(".panel").insertAdjacentHTML(
      "beforeend",
      '<div class="actions"><button class="pill" data-import>' +
        icons.plus +
        " Escolher arquivos</button><button data-folder>Importar pasta</button></div>",
    );
  } else {
    panel(view === "likes" ? "Favoritas" : "Fila de reprodução", "");
    $(".panel").insertAdjacentHTML("beforeend", '<div class="rows"></div>');
    rows(view === "likes" ? all().filter((t) => likes.has(t.id)) : queue);
  }
  animateScene(old,view,frame);
  sync();
}
function panel(title, desc) {
  main.innerHTML =
    '<section class="panel"><button data-go="albums">' +
    icons["arrow-left"] +
    " Voltar</button><h1>" +
    title +
    "</h1><p>" +
    desc +
    "</p></section>";
}
function rows(list) {
  results = list;
  $(".rows").innerHTML =
    list
      .map(
        (t, i) =>
          '<div class="line"><button data-song="' +
          i +
          '" class="' +
          (t === song ? "on" : "") +
          '">' +
          (view === "detail" ? String(i + 1).padStart(2, "0") : cover(t.a)) +
          info(t) +
          '</button><small class="dim">' +
          (t.duration ? fmt(t.duration) : "") +
          '</small><button title="Favoritar" data-like="' +
          i +
          '" class="' +
          (likes.has(t.id) ? "liked" : "") +
          '">' +
          icons.heart +
          "</button></div>",
      )
      .join("") ||
    "<p>" +
      (view === "likes"
        ? "Toque no coração ao lado de uma faixa para salvá-la aqui."
        : "Nenhuma faixa encontrada.") +
      "</p>";
}
async function catalog(q, id) {
  const token = ++request;
  $(".rows").textContent = "Consultando catálogo…";
  try {
    const res = await fetch(
      "/catalog?" + new URLSearchParams(id ? { id } : { q }),
      { signal: AbortSignal.timeout(14000) },
    );
    if (!res.ok) throw Error();
    const items = await res.json();
    if (token !== request) return;
    const normalize = value => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const key = (title,artist,album) => [title,artist,album].map(normalize).join("|");
    const library = new Map(all().filter(t=>t.a.custom).map(t=>[key(t.title,t.artist,t.a.name),t]));
    const matches = items.map(t=>library.get(key(t.title,t.artist,t.album)));
    results = id ? matches.filter(Boolean) : items;
    let localIndex=0;
    $(".rows").innerHTML =
      (id
        ? "<button data-online>" + icons["arrow-left"] + " Resultados</button><p>"+esc(items[0]?.album||"")+"</p>"
        : "") +
      items
        .map((t, i) =>
          id
            ? matches[i] ? '<div class="line"><button data-song="'+localIndex+++'">'+icons.play+info(t)+' · Echo</button></div>'
            : '<div class="line"><a target="_blank" rel="noopener noreferrer" href="'+
              esc(t.link||"https://music.apple.com/br/search?term="+encodeURIComponent(t.artist+" "+t.title))+
              '">'+icons["external-link"]+info(t)+' Apple Music</a></div>'
            : '<div class="line"><button data-result="' +
              i +
              '"><img width="48" height="48" alt="" src="' +
              esc(t.cover) +
              '">' +
              info(t) +
              "</button></div>",
        )
        .join("") +
      (items.length ? "" : "<p>Nenhum resultado.</p>");
  } catch {
    if (token === request)
      $(".rows").textContent =
        "Catálogo indisponível. A busca online requer conexão e o servidor Echo.";
  }
}
function sync() {
  if($("#current").dataset.track!==song.id){
    $("#current").dataset.track=song.id
    $("#current").innerHTML = cover(song.a) + info(song);
    rise($("#current em"))
  }
  $("#play").innerHTML = icons[audio.paused ? "play" : "pause"];
  $("#play").title = audio.paused ? "Tocar" : "Pausar";
  $("#shuffle").classList.toggle("on", shuffle);
  $("#repeat").classList.toggle("on", repeat);
  document.body.classList.toggle("playing", !audio.paused);
  if(view==="deck")wake();
  $("#total").textContent = fmt(song.duration || audio.duration);
  $("#mute").innerHTML =
    icons[audio.muted || !audio.volume ? "volume-x" : "volume-2"];
}
function start(t, show = true) {
  if (!t) return;
  song = t;
  audio.src = t.url;
  audio.play().catch((e) => {
    if (e.name !== "AbortError") toast("Não foi possível tocar este arquivo.");
  });
  if (show || view === "deck") render("deck");
  else {
    sync();
    if ($(".rows") && results[0]?.a) rows(results);
  }
}
function skip(n) {
  const i = queue.indexOf(song);
  start(
    queue[
      mod(
        i +
          (shuffle && queue.length > 1
            ? 1 + Math.floor(Math.random() * (queue.length - 1))
            : n),
        queue.length,
      )
    ],
    false,
  );
}
function toggle() {
  if (audio.paused)
    audio.play().catch(() => toast("Áudio indisponível neste dispositivo."));
  else audio.pause();
}
function move(n) {
  idx = mod(idx + n, albums.length);
  render("albums");
}
audio.onplay = audio.onpause = sync;
audio.onended = () => (repeat ? start(song, false) : skip(1));
audio.onloadedmetadata = () => {
  song.duration = audio.duration;
  sync();
};
audio.ontimeupdate = () => {
  const p = audio.currentTime / audio.duration || 0;
  $("#seek").value = p * 1000;
  $(".arm")?.setAttribute("aria-valuenow",Math.round(p*100));
  $("#elapsed").textContent = fmt(audio.currentTime);
  document.body.style.setProperty("--angle", 14 + 23 * p + "deg");
};
$("#controls").innerHTML =
  button("shuffle", "shuffle", "Aleatório") +
  button("prev", "skip-back", "Anterior") +
  button("play", "play", "Tocar") +
  button("next", "skip-forward", "Próxima") +
  button("repeat", "repeat", "Repetir faixa");
$("#seek").oninput = (e) => {
  if (isFinite(audio.duration))
    audio.currentTime = (audio.duration * e.target.value) / 1000;
};
$("#volume").oninput = (e) => {
  audio.muted = false;
  audio.volume = e.target.value / 100;
  sync();
};
for (let [id, icon] of Object.entries({
  search: "search",
  importer: "plus",
  expand: "maximize",
  queue: "list-music",
}))
  $("#" + id).innerHTML = icons[icon];
const actions = {
  home: () => render("albums"),
  importer: () => render("import"),
  current: () => render("deck"),
  left: () => move(-1),
  right: () => move(1),
  play: toggle,
  prev: () => skip(-1),
  next: () => skip(1),
  shuffle: () => {
    shuffle = !shuffle;
    sync();
  },
  repeat: () => {
    repeat = !repeat;
    sync();
  },
  mute: () => {
    audio.muted = !audio.muted;
    sync();
  },
  expand: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast("Tela cheia indisponível.");
    }
  },
};
document.onfullscreenchange = () =>
  ($("#expand").innerHTML =
    icons[document.fullscreenElement ? "minimize" : "maximize"]);
document.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if(b.closest("#welcome")) return;
  if (actions[b.id]) return actions[b.id]();
  if (d.album != null) {
    if (Date.now() - swipe < 400) return;
    if (+d.album === idx) render("detail");
    else {
      idx = +d.album;
      render("albums");
    }
  } else if (d.like != null) {
    const id = results[d.like].id;
    if (likes.has(id)) likes.delete(id);
    else likes.add(id);
    localStorage.setItem("echo-vinyl-hearts", JSON.stringify([...likes]));
    b.classList.toggle("liked", likes.has(id));
    if (view === "likes") render();
  } else if (d.song != null || "random" in d) {
    queue = results.slice();
    shuffle = "random" in d;
    start(queue[shuffle ? Math.floor(Math.random() * queue.length) : +d.song]);
  } else if ("import" in d) $("#files").click();
  else if ("folder" in d) $("#folder").click();
  else if ("online" in d) catalog($("form input").value);
  else if (d.result != null) catalog("", results[d.result].id);
  else if (d.go || b.id) render(d.go || b.id);
};
function wake(){
 clearTimeout(idle)
 document.body.classList.remove("immersed")
 if(view==="deck"&&!audio.paused)idle=setTimeout(()=>{if(view==="deck"&&!audio.paused)document.body.classList.add("immersed")},3800)
}
document.onkeydown = (e) => {
  const k = e.key,
    f = document.activeElement;
  if(f.matches(".arm") && ["ArrowLeft","ArrowRight","Enter"].includes(k)){
    e.preventDefault()
    if(k==="Enter")toggle()
    else if(isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,audio.currentTime+(k==="ArrowLeft"?-5:5)))
    return
  }
  if (k === "Escape" || e.keyCode === 10009 || e.keyCode === 461) {
    e.preventDefault();
    render("albums");
    focusOn($(".front"));
    return;
  }
  if (
    ((f.type === "text" || f.type === "search") && k !== "ArrowDown") ||
    (f.type === "range" && ["ArrowLeft", "ArrowRight"].includes(k))
  )
    return;
  if (k === " " || k === "MediaPlayPause") {
    e.preventDefault();
    toggle();
    return;
  }
  if (k === "MediaTrackNext" || k === "MediaTrackPrevious")
    return skip(k === "MediaTrackNext" ? 1 : -1);
  if (view === "albums" && (f === document.body || f.matches(".card"))) {
    if (k === "Enter") {
      e.preventDefault();
      render("detail");
      focusOn($(".pill"));
      return;
    }
    if (["ArrowLeft", "ArrowRight"].includes(k)) {
      e.preventDefault();
      move(k === "ArrowLeft" ? -1 : 1);
      focusOn($(".front"));
      return;
    }
  }
  if (!k.startsWith("Arrow")) return;
  e.preventDefault();
  const center = (b) => {
    let r = b.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  const [cx, cy] = center(f),
    horizontal = ["ArrowLeft", "ArrowRight"].includes(k),
    sign = ["ArrowUp", "ArrowLeft"].includes(k) ? -1 : 1;
  let best,
    score = Infinity;
  for (const b of document.querySelectorAll(
    "button:not(.card),.front,input:not([hidden]),a,.arm",
  )) {
    if (
      !b.offsetWidth ||
      (b.closest("main") &&
        b.getBoundingClientRect().top > main.getBoundingClientRect().bottom &&
        !f.closest("main"))
    )
      continue;
    const [x, y] = center(b),
      dx = x - cx,
      dy = y - cy,
      d = (horizontal ? dx : dy) * sign,
      s = d + Math.abs(horizontal ? dy : dx) * 2;
    if (d > 4 && s < score) {
      score = s;
      best = b;
    }
  }
  focusOn(best);
};
function add(t) {
  let a = albums.find(
    (a) => a.custom && a.name === t.album && a.artist === t.albumArtist,
  );
  if (!a) {
    a = {
      custom: true,
      i: albums.length,
      name: t.album,
      artist: t.albumArtist,
      songs: [],
      cover: media("c" + (albums.length % 9) + ".jpg"),
    };
    albums.push(a);
  }
  if (a.songs.some((s) => s.id === t.id)) return a;
  if (t.picture && !a.cover.startsWith("blob:"))
    a.cover = URL.createObjectURL(t.picture);
  a.songs.push({ ...t, a, url: URL.createObjectURL(t.file) });
  a.songs.sort(
    (x, y) =>
      x.order - y.order ||
      x.title.localeCompare(y.title, "pt", { numeric: true }),
  );
  return a;
}
try {
  const open = indexedDB.open("echo-vinyl", 1);
  open.onupgradeneeded = () =>
    open.result.createObjectStore("songs", { keyPath: "id" });
  open.onsuccess = () => {
    db = open.result;
    const c = db.transaction("songs").objectStore("songs").openCursor();
    c.onsuccess = () => {
      if (c.result) {
        add(c.result.value);
        c.result.continue();
      } else if (view === "albums") render();
    };
  };
} catch {
  toast("Armazenamento indisponível.");
}
$("#folder").onchange = $("#files").onchange = async (e) => {
  let first,
    saved = true,
    i = 0;
  for (const file of e.target.files) {
    if (!file.type.startsWith("audio/")&&!/\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i.test(file.name)) continue;
    toast("Lendo " + ++i + " de " + e.target.files.length);
    const tags = await new Promise((resolve) =>
      jsmediatags.read(file, {
        onSuccess: (r) => resolve(r.tags),
        onError: () => resolve({}),
      }),
    );
    const artist = tags.artist || "Artista desconhecido",
      p = tags.picture;
    const t = {
      file,
      title: tags.title || file.name.replace(/\.[^.]+$/, ""),
      artist,
      album: tags.album || file.webkitRelativePath?.split("/").at(-2) || "Sem álbum",
      albumArtist: tags.TPE2?.data || artist,
      order: parseInt(tags.track) || 0,
      id: [file.name, file.size, file.lastModified].join(":"),
      picture: p
        ? new Blob([new Uint8Array(p.data)], { type: p.format })
        : null,
    };
    const a = add(t);
    first = first || a;
    try {
      await new Promise((ok, fail) => {
        const tx = db.transaction("songs", "readwrite");
        tx.oncomplete = ok;
        tx.onabort = fail;
        tx.objectStore("songs").put(t);
      });
    } catch {
      saved = false;
    }
  }
  if (first) {
    idx = albums.indexOf(first);
    render("detail");
    toast(
      saved
        ? "Biblioteca atualizada"
        : "Sem espaço ou acesso ao armazenamento. Arquivos só nesta sessão.",
    );
  }
  e.target.value = "";
};
audio.volume = 0.85;
audio.src = song.url;
render();
