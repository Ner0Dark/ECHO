import { ExternalLink } from 'lucide-react';
import { youtubeAppLink } from '../lib/youtubeApp';

export default function YouTubeApps({ videoId, playlistId, seconds, pause }) {
  const androidChrome = /Android/i.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent);
  const options = { videoId, playlistId, seconds, androidChrome };
  if (!youtubeAppLink(options)) return null;
  return <div className="space-y-2 rounded-xl p-3 bg-white/5 border border-white/10">
    <p className="font-semibold text-sm">Continuar no aplicativo</p>
    <div className="flex flex-wrap gap-2">
      {[false, true].map(music => <a key={String(music)} className="pill"
        href={youtubeAppLink({ ...options, music })} onClick={pause}
        target={androidChrome ? '_self' : '_blank'} rel="noopener noreferrer">
        {music ? 'YouTube Music' : 'YouTube'} <ExternalLink size={14}/>
      </a>)}
    </div>
    <p className="text-xs text-zinc-300">Para ouvir com a tela apagada, use o app oficial com Premium. A fila fica no Echo.</p>
  </div>;
}
