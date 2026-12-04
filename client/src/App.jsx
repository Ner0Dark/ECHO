import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import Player from './components/Player.jsx';
import PlaylistModal from './components/PlaylistModal.jsx';
import Home from './pages/Home.jsx';
import Search from './pages/Search.jsx';
import Playlist from './pages/Playlist.jsx';
import Genre from './pages/Genre.jsx';

export default function App() {
  return (
    <div className="h-screen grid grid-rows-[minmax(0,1fr)_88px] grid-cols-1 md:grid-cols-[300px_minmax(0,1fr)] gap-2 p-2">
      <Sidebar />
      <main className="bg-gradient-to-b from-[#241a45] via-panel to-panel rounded-xl overflow-y-auto p-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/playlist/:id" element={<Playlist />} />
          <Route path="/liked" element={<Playlist liked />} />
          <Route path="/genre/:id" element={<Genre />} />
        </Routes>
      </main>
      <Player />
      <PlaylistModal />
    </div>
  );
}
