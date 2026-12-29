export const audioId = file => 'local:' + JSON.stringify([file.name, file.size, file.lastModified]);
export const isAudio = name => !name.startsWith('.') && /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|webm|weba)$/i.test(name);

export async function scanAudio(directory, known, previous, now = Date.now(), active = () => true) {
  const seen = new Set();
  const additions = [];
  for await (const entry of directory.values()) {
    if (!active()) break;
    if (entry.kind !== 'file' || !isAudio(entry.name)) continue;
    try {
      const file = await entry.getFile();
      const id = audioId(file);
      if (!file.size || known.has(id)) continue;
      // Arquivos muito recentes precisam permanecer estáveis entre duas leituras.
      if (now - file.lastModified < 5000 && !previous.has(id)) {
        seen.add(id);
        continue;
      }
      additions.push([id, file]);
    } catch (err) {
      if (err.name !== 'NotFoundError') throw err;
    }
  }
  return { seen, additions };
}
