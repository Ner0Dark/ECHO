import * as http from "node:http";
http.setGlobalProxyFromEnv?.();
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("./public/", import.meta.url));
const types = {
  mp3: "audio/mpeg",
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  jpg: "image/jpeg",
  txt: "text/plain",
};
const cache = new Map();
async function catalog(p) {
  const id = p.get("id"),
    q = p.get("q")?.trim().slice(0, 120);
  if (!q && !/^\d+$/.test(id)) return [];
  const url =
    "https://itunes.apple.com/" +
    (q
      ? "search?entity=album&limit=32&term=" + encodeURIComponent(q)
      : "lookup?entity=song&limit=200&id=" + id) +
    "&country=BR";
  const cached = cache.get(url);
  if (cached && cached.exp > Date.now()) return cached.data;
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error();
  const { results } = await response.json();
  const data = results
    .filter((t) => q || t.wrapperType === "track")
    .map((t) => ({
      title: q ? t.collectionName : t.trackName,
      artist: t.artistName,
      album: t.collectionName,
      id: t.collectionId,
      cover: t.artworkUrl100,
      link: /^https:\/\/music\.apple\.com\//.test(t.trackViewUrl) ? t.trackViewUrl : "",
    }));
  if (cache.size >= 128) cache.delete(cache.keys().next().value);
  cache.set(url, { data, exp: Date.now() + 3600000 });
  return data;
}
createServer(async (req, res) => {
  try {
    const { pathname, searchParams } = new URL(req.url, "http://localhost");
    if (pathname === "/catalog") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(await catalog(searchParams)));
      return;
    }
    const file = pathname === "/" ? "index.html" : pathname.slice(1);
    const type = types[file.split(".").pop()];
    if (
      !/^[\w.-]+$/.test(file) ||
      !type ||
      !statSync(root + file, { throwIfNoEntry: false })?.isFile()
    ) {
      res.writeHead(404).end();
      return;
    }
    const { size } = statSync(root + file);
    let start = 0,
      end = size - 1,
      code = 200;
    const m = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (m) {
      start = Number(m[1]);
      end = m[2] ? Math.min(end, +m[2]) : end;
      if (start > end) {
        res.writeHead(416, { "Content-Range": "bytes */" + size }).end();
        return;
      }
      code = 206;
      res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
    }
    res.writeHead(code, {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
    });
    createReadStream(root + file, { start, end })
      .on("error", () => res.destroy())
      .pipe(res);
  } catch {
    res.writeHead(502).end();
  }
}).listen(process.env.PORT || 3000);
