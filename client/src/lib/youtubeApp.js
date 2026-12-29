export function youtubeAppLink({ videoId, playlistId, seconds, music = false, androidChrome = false }) {
  const host = music ? 'music.youtube.com' : 'www.youtube.com';
  const pkg = music ? 'com.google.android.apps.youtube.music' : 'com.google.android.youtube';
  const url = new URL('https://' + host);
  if (/^[\w-]{11}$/.test(videoId || '')) {
    url.pathname = '/watch';
    url.searchParams.set('v', videoId);
    if (Number.isFinite(seconds) && seconds >= 1) url.searchParams.set('t', Math.floor(seconds) + 's');
  } else if (/^[\w-]{10,90}$/.test(playlistId || '')) {
    url.pathname = '/playlist';
    url.searchParams.set('list', playlistId);
  } else return null;
  if (!androidChrome) return url.href;
  return 'intent://' + host + url.pathname + url.search + '#Intent;scheme=https;package=' + pkg +
    ';S.browser_fallback_url=' + encodeURIComponent(url.href) + ';end';
}
