import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceFor, playable } from './sources.js';

test('converte URLs públicas e remove parâmetros de compartilhamento', () => {
  const id = 'A'.repeat(22);
  assert.equal(sourceFor('https://open.spotify.com/intl-pt/track/' + id + '?si=123').src, 'https://open.spotify.com/embed/track/' + id);
  assert.equal(sourceFor('https://soundcloud.com/artista/sets/album?si=abc').name, 'SoundCloud');
  assert.equal(sourceFor('https://youtu.be/abcdefghijk?t=7').src, sourceFor('https://music.youtube.com/watch?v=abcdefghijk').src);
  assert.equal(sourceFor('https://www.youtube.com/playlist?list=PLabcdefghijk').name, 'YouTube');
});
test('rejeita domínios falsos, credenciais e identificadores inválidos', () => {
  for (const url of ['javascript:alert(1)', 'https://soundcloud.com.evil.invalid/a/b', 'https://user@soundcloud.com/a/b',
    'http://soundcloud.com/a/b', 'https://open.spotify.com/track/123', 'https://youtube.com/watch?v=short', 'texto']) {
    assert.equal(sourceFor(url), null);
  }
});

test('links de vídeos entram na fila como faixas do YouTube', () => {
  for (const url of ['https://music.youtube.com/watch?v=abcdefghijk','https://youtu.be/abcdefghijk?si=abc','https://www.youtube.com/shorts/abcdefghijk']) {
    const track = playable(url);
    assert.equal(track.videoId, 'abcdefghijk');
    assert.equal(track.id, 'yt:abcdefghijk');
    assert.equal(track.external, undefined);
  }
  assert.ok(playable('https://soundcloud.com/artista/faixa').external);
  assert.equal(playable('https://youtube.com.evil.invalid/watch?v=abcdefghijk'), null);
});
