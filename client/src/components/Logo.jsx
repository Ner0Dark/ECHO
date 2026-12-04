export default function Logo({ size = 32 }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        <circle cx="16" cy="16" r="15" stroke="#8b5cf6" strokeOpacity=".35" strokeWidth="2" />
        <circle cx="16" cy="16" r="10" stroke="#8b5cf6" strokeOpacity=".65" strokeWidth="2" />
        <circle cx="16" cy="16" r="5" fill="#8b5cf6" />
      </svg>
      <span className="text-2xl font-extrabold tracking-tight">ECHO</span>
    </div>
  );
}
