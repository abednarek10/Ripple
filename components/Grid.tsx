import Link from "next/link";
import { Mic, NotebookPen, PenLine } from "lucide-react";
import type { Capture } from "@/lib/data";
import type { MemoResult } from "@/lib/ai";

// The 3-column grid, Ripple style.
export function Grid({ items }: { items: Capture[] }) {
  return (
    <div className="grid grid-cols-3 gap-[2px]">
      {items.map((c) => {
        const a = c.analysis as MemoResult | null;
        return (
          <Link key={c.id} href={`/c/${c.id}`} className="relative block aspect-[3/4] overflow-hidden bg-soft">
            {c.kind === "screenshot" && c.image_url ? (
              <img src={c.image_url} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
            ) : (
              <div className="flex h-full flex-col justify-between bg-gradient-to-br from-[#eef0ff] via-[#f6efff] to-[#fff0f3] p-2">
                <p className="line-clamp-5 text-[12px] font-semibold leading-snug">{a?.title || (c.transcript ?? c.body ?? "").slice(0, 120)}</p>
              </div>
            )}
            <span className="absolute right-1.5 top-1.5 text-white drop-shadow">
              {c.kind === "voice" ? <Mic size={16} className="text-brand" /> : c.kind === "note" ? <NotebookPen size={16} className="text-brand" /> : null}
            </span>
            {c.kind === "screenshot" && !c.why && (
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-black/60 px-1.5 py-1 text-[11px] font-semibold text-white">
                <PenLine size={12} /> Add why
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
