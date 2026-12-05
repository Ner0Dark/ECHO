import { useTheme } from '../store/theme';

export default function Logo({ size = 32 }) {
  const name = useTheme((s) => s.appName);
  return (
    <div className="flex items-center gap-2.5 text-echo">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        <circle cx="16" cy="16" r="15" stroke="currentColor" strokeOpacity=".35" strokeWidth="2" />
        <circle cx="16" cy="16" r="10" stroke="currentColor" strokeOpacity=".65" strokeWidth="2" />
        <circle cx="16" cy="16" r="5" fill="currentColor" />
      </svg>
      <span className="text-2xl font-extrabold tracking-tight text-white">{name.trim() || 'ECHO'}</span>
    </div>
  );
}
