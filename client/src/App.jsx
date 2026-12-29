import { OfflineProvider } from './components/Offline.jsx';
import { useAuth } from './store/auth';
import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import Player from './components/Dock.jsx';
import BottomNav from './components/BottomNav.jsx';
import PlaylistModal from './components/PlaylistModal.jsx';
import Home from './pages/Home.jsx';
import Search from './pages/Search.jsx';
import Playlist from './pages/Playlist.jsx';
import Genre from './pages/Genre.jsx';
import Library from './pages/Library.jsx';
import Settings from './pages/Settings.jsx';
import Downloader from './pages/Downloader.jsx';
import Toast from './components/Toast.jsx';

export default function App() {
  const owner = useAuth(s => s.user?.id || "device");
  return (
    <OfflineProvider key={owner} owner={owner}>
    <div className="h-dvh grid grid-rows-[minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto] grid-cols-1 md:grid-cols-[clamp(230px,21vw,288px)_minmax(0,1fr)] md:gap-2 md:p-2">
      <Sidebar />
      <main className="min-w-0 bg-gradient-to-b from-[var(--tint)] via-panel to-panel md:rounded-xl overflow-y-auto p-4 pb-44 md:p-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/library" element={<Library />} />
          <Route path="/playlist/:id" element={<Playlist />} />
          <Route path="/liked" element={<Playlist liked />} />
          <Route path="/genre/:id" element={<Genre />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/downloader" element={<Downloader />} />
          <Route path="*" element={<p className="text-zinc-400">Página não encontrada.</p>} />
        </Routes>
      </main>
      <Player />
      <BottomNav />
      <PlaylistModal />
      <Toast />
    </div>
    </OfflineProvider>
  );
}
