import { Play } from "lucide-react";

export default function Card({ img, title, subtitle, round, onClick }) {
  return (
    <button onClick={onClick} className="group text-left p-3 rounded-lg bg-panel hover:bg-raise transition-colors">
      <div className="relative mb-3">
        <img src={img} alt="" className={`w-full aspect-square object-cover ${round ? "rounded-full" : "rounded-md"}`} />
        <span className="absolute right-2 bottom-2 w-11 h-11 rounded-full bg-echo grid place-items-center shadow-lg opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition">
          <Play size={20} fill="#fff" />
        </span>
      </div>
      <p className="font-semibold truncate">{title}</p>
      <p className="text-sm text-zinc-400 truncate">{subtitle}</p>
    </button>
  );
}
