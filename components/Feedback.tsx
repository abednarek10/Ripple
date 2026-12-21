"use client";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { api } from "./ui";

const REASONS = ["Not my voice", "Too generic", "Too long", "Too safe", "Wrong angle", "Not useful"];

/** 👍/👎 on anything Ripple made. A thumbs-down asks why, and the why becomes a lesson. */
export function Feedback({ type, id, text, label = "Did this land?" }: { type: string; id?: string | number | null; text?: string; label?: string }) {
  const [rating, setRating] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"idle" | "asking" | "sent">("idle");
  const [learning, setLearning] = useState(false);

  const send = async (r: number, why?: string) => {
    setState("sent");
    try {
      const res = await api<{ learning: boolean }>("/api/feedback", { method: "POST", json: { target_type: type, target_id: id != null ? String(id) : null, rating: r, reason: why || null, original: text ?? null } });
      setLearning(res.learning);
    } catch {
      /* feedback is best-effort */
    }
  };

  if (state === "sent")
    return <p className="text-[12px] text-muted">{learning ? "Got it — Ripple is learning from this." : rating && rating > 0 ? "Noted. More like this." : "Thanks."}</p>;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-[12px] text-muted">
        <span>{label}</span>
        <button aria-label="Yes" onClick={() => { setRating(1); setState("asking"); }} className={rating === 1 ? "text-brand" : ""}><ThumbsUp size={16} /></button>
        <button aria-label="No" onClick={() => { setRating(-1); setState("asking"); }} className={rating === -1 ? "text-red-500" : ""}><ThumbsDown size={16} /></button>
      </div>
      {state === "asking" && (
        <div className="space-y-2 rounded-xl bg-soft p-2.5">
          {rating === -1 && (
            <div className="flex flex-wrap gap-1.5">
              {REASONS.map((r) => (
                <button key={r} onClick={() => send(-1, r)} className="rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold">{r}</button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={rating === 1 ? "What worked? (optional)" : "Or tell Ripple why…"} className="h-8 flex-1 rounded-lg border border-line bg-white px-2.5 text-[13px] outline-none" />
            <button onClick={() => send(rating ?? 0, reason.trim())} className="rounded-lg bg-ink px-3 text-[12px] font-semibold text-white">Send</button>
          </div>
        </div>
      )}
    </div>
  );
}
