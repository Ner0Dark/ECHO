import { NavLink } from 'react-router-dom';
import { Home, Search, Library, User, Download } from 'lucide-react';
import { useAuth } from '../store/auth';
import Avatar from './Avatar.jsx';

const tabs = [['/', Home, 'Início', true], ['/search', Search, 'Buscar'], ['/downloader', Download, 'Arquivos'], ['/library', Library, 'Biblioteca'], ['/settings', User, 'Ajustes']];

export default function BottomNav() {
  const user = useAuth((s) => s.user);
  return (
    <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex bg-ink/95 backdrop-blur border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
      {tabs.map(([to, Icon, label, end]) => (
        <NavLink key={to} to={to} end={end}
          className={({ isActive }) => `flex-1 flex flex-col items-center gap-1 py-2 text-xs font-semibold transition-colors ${isActive ? 'text-echo' : 'text-zinc-400'}`}>
          {to === '/settings' && user ? <Avatar size={22} /> : <Icon size={22} />}{label}
        </NavLink>
      ))}
    </nav>
  );
}
