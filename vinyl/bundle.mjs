import { readFileSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("./public/" + f, import.meta.url));
const embed = (f) =>
  "data:" +
  (f.endsWith("jpg") ? "image/jpeg" : "audio/mpeg") +
  ";base64," +
  read(f).toString("base64");
const assets = {};
for (let i = 0; i < 9; i++)
  for (const f of ["c" + i + ".jpg", i + ".mp3"]) assets[f] = embed(f);
assets["intro.mp3"] = embed("intro.mp3");
assets["sunset.mp3"] = embed("sunset.mp3");
let html = String(read("index.html")).replace(
  '<link rel="stylesheet" href="style.css">',
  () => "<style>" + read("style.css") + "</style>",
);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
  let source = String(read(file));
  if (file === "app.js")
    source = "window.echoMedia=" + JSON.stringify(assets) + ";\n" + source;
  return "<script>" + source.replace(/<\/script/gi, "<\\/script") + "</script>";
});
writeFileSync(
  "Echo.html",
  html + "<!--" + String(read("licenses.txt")).replaceAll("--", "—") + "-->",
);
