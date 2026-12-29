import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeAppLink } from './youtubeApp.js';
import { sourceFor } from './sources.js';

test('abre a mesma faixa no app Android com posição e link alternativo', () => {
  const videoId = 'abcde-FG_12';
  for (const music of [false,true]) {
    const opts = {videoId, music, seconds: 83.77};
    const link = youtubeAppLink({...opts, androidChrome:true});
    assert.ok(link.startsWith('intent://' + (music ? 'music' : 'www') + '.youtube.com/watch?v=' + videoId + '&t=83s#Intent;'));
    assert.ok(link.includes(music ? 'package=com.google.android.apps.youtube.music;' : 'package=com.google.android.youtube;'));
    assert.equal(decodeURIComponent(link.split('fallback_url=')[1].split(';')[0]), youtubeAppLink(opts));
  }
});
test('não transfere parâmetros arbitrários e não passa tempo inválido', () => {
  assert.equal(youtubeAppLink({videoId:'abc#Intent;'}),null);
  assert.equal(youtubeAppLink({videoId:'abcdefghijk', seconds:NaN}), 'https://www.youtube.com/watch?v=abcdefghijk');
  assert.equal(youtubeAppLink({videoId:'abcdefghijk', seconds:-1}), 'https://www.youtube.com/watch?v=abcdefghijk');
});
test('preserva a playlist nos links do YouTube Music', () => {
  const source = sourceFor('https://music.youtube.com/playlist?list=PLabcde0123456&si=abc');
  assert.equal(youtubeAppLink({...source,music:true}), 'https://music.youtube.com/playlist?list=PLabcde0123456');
});
