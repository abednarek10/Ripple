import Link from "next/link";
import { Bookmark, Heart, MessageCircle, Mic, NotebookPen, Star } from "lucide-react";
import type { Capture } from "@/lib/data";
import type { MemoResult, ScreenshotAnalysis } from "@/lib/ai";
import { pillarName } from "@/lib/playbook";
import { timeAgo } from "@/lib/time";
import { RippleMark } from "./Logo";

// A capture rendered like a feed post.
export function CaptureCard({ c, handle }: { c: Capture; handle: string }) {
  const a = c.analysis as Partial<ScreenshotAnalysis & MemoResult> | null;
  const caption = c.kind === "screenshot" ? c.why : a?.title;
  return (
    <article className="border-b border-line pb-3">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <span className="ring-story rounded-full p-[2px]"><span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-white"><RippleMark size={20} /></span></span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[14px] font-semibold">{pillarName(c.pillar)}</p>
          <p className="truncate text-[12px] text-muted">{c.kind === "screenshot" ? a?.source || "Screenshot" : c.kind === "voice" ? "Voice memo" : "Note"}</p>
        </div>
        {c.starred && <Star size={18} className="fill-amber-400 text-amber-400" />}
      </div>
      <Link href={`/c/${c.id}`} className="block">
        {c.kind === "screenshot" && c.image_url ? (
          <img src={c.image_url} alt="" className="max-h-[560px] w-full bg-soft object-contain" />
        ) : (
          <div className="flex aspect-square flex-col justify-center gap-3 bg-gradient-to-br from-[#eef0ff] via-[#f6efff] to-[#fff0f3] px-8">
            {c.kind === "voice" ? <Mic size={22} className="text-brand" /> : <NotebookPen size={22} className="text-brand" />}
            <p className="text-[22px] font-semibold leading-snug">“{a?.best_line || (c.transcript ?? c.body ?? "").slice(0, 180)}”</p>
            {c.prompt && <p className="text-[13px] text-muted">Re: {c.prompt}</p>}
          </div>
        )}
      </Link>
      <div className="flex items-center gap-4 px-3 pt-2.5">
        <Heart size={24} strokeWidth={1.8} />
        <Link href={`/c/${c.id}`} aria-label="Add your thoughts"><MessageCircle size={24} strokeWidth={1.8} /></Link>
        <span className="flex-1" />
        <Bookmark size={24} strokeWidth={1.8} />
      </div>
      <div className="px-3 pt-1.5 text-[14px] leading-snug">
        {caption ? (
          <p><span className="font-semibold">{handle}</span> {caption}</p>
        ) : c.kind === "screenshot" ? (
          <Link href={`/c/${c.id}`} className="font-semibold text-brand">+ Add one line on why this caught your eye</Link>
        ) : null}
        {c.tags?.length > 0 && <p className="text-link">{c.tags.map((t) => `#${t.replace(/\s+/g, "")}`).join(" ")}</p>}
        <p className="pt-1 text-[11px] uppercase tracking-wide text-muted">{timeAgo(c.created_at)} ago</p>
      </div>
    </article>
  );
}
