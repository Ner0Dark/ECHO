import { useUI } from '../store/ui';

export default function Toast() {
  const toast = useUI((s) => s.toast);
  if (!toast) return null;
  return (
    <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-44 md:bottom-28 z-[80] rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-2xl">
      {toast}
    </div>
  );
}
