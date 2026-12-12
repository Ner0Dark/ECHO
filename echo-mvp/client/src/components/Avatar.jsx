import { useProfile } from '../store/profile';
import { useAuth } from '../store/auth';

export default function Avatar({ size = 40, className = '' }) {
  const avatar = useProfile((s) => s.avatar);
  const pname = useProfile((s) => s.name);
  const user = useAuth((s) => s.user);
  const meta = user?.user_metadata || {};
  const label = pname || meta.full_name || user?.email || '?';
  const src = avatar || meta.avatar_url; // sem foto própria, usa a do Google (se existir)
  const box = { width: size, height: size };
  return src ? (
    <img src={src} alt="" referrerPolicy="no-referrer" style={box} className={`rounded-full object-cover shrink-0 ${className}`} />
  ) : (
    <span style={{ ...box, fontSize: size * 0.42 }} className={`rounded-full bg-echo grid place-items-center font-bold shrink-0 ${className}`} aria-hidden>
      {label[0].toUpperCase()}
    </span>
  );
}
