"use client";
import { Lightbulb, Mic, Rocket, Sparkles, TrendingUp, Wrench } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SuggestionRow } from "@/lib/learning";
import { PostLink } from "./PostLink";
import { api, Button, CopyButton, ErrorNote } from "./ui";

const META: Record<string, { label: string; icon: React.ReactNode; tint: string }> = {
  post: { label: "Post this", icon: <Sparkles size={14} />, tint: "text-brand" },
  prompt: { label: "Think about this", icon: <Mic size={14} />, tint: "text-violet-600" },
  nudge: { label: "Nudge", icon: <Wrench size={14} />, tint: "text-amber-600" },
  stretch: { label: "Challenge", icon: <Rocket size={14} />, tint: "text-rose-600" },
  idea: { label: "Idea to bank", icon: <Lightbulb size={14} />, tint: "text-emerald-600" },
  trend: { label: "Catching on", icon: <TrendingUp size={14} />, tint: "text-fuchsia-600" },
};

export function SuggestionCard({ s, onChange }: { s: SuggestionRow; onChange?: (s: SuggestionRow) => void }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [cur, setCur] = useState(s);
  const m = META[cur.kind] ?? META.idea;
  const [main, why] = cur.body.split("\n\nWhy now: ");

  const respond = async (status: "accepted" | "dismissed" | "done", response?: string) => {
    const next = await api<SuggestionRow>("/api/suggestions", { method: "PATCH", json: { id: cur.id, status, response } });
    setCur(next);
    setAsking(false);
    onChange?.(next);
    router.refresh();
  };

  const closed = cur.status === "dismissed" || cur.status === "done";
  return (
    <div className={`rounded-2xl border border-line p-4 ${closed ? "opacity-60" : ""}`}>
      <p className={`flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide ${m.tint}`}>{m.icon} {m.label}{cur.status !== "new" && <span className="text-muted">· {cur.status}</span>}</p>
      <p className="mt-1 text-[15px] font-semibold leading-snug">{cur.title}</p>
      <p className="mt-1 whitespace-pre-wrap text-[14px] leading-snug">{main}</p>
      {why && <p className="mt-1.5 text-[12px] text-muted">Why now: {why}</p>}
      {cur.response && <p className="mt-1.5 text-[12px] italic text-muted">You said: “{cur.response}”</p>}
      {!closed && (
        <div className="mt-3 flex flex-wrap gap-2">
          {cur.kind === "trend" && cur.action_url && (
            <>
              <CopyButton text={main} />
              <Link href={cur.action_url} className="inline-flex h-9 items-center rounded-lg bg-soft px-4 text-[14px] font-semibold">Open radar</Link>
              <Button onClick={() => respond("done")}>Posted</Button>
            </>
          )}
          {(cur.kind === "post" || (cur.kind === "trend" && !cur.action_url)) && (
            <>
              <PostLink text={main} source="suggestion" className="inline-flex h-9 items-center rounded-lg bg-ink px-4 text-[14px] font-semibold text-white">Post on X</PostLink>
              <CopyButton text={main} />
              <Button onClick={() => respond("done")}>Posted</Button>
            </>
          )}
          {cur.kind === "prompt" && (
            <Link href={`/capture?mode=voice&q=${encodeURIComponent(cur.title + " " + main)}`} onClick={() => respond("accepted")} className="inline-flex h-9 items-center rounded-lg bg-brand px-4 text-[14px] font-semibold text-white">Record a memo</Link>
          )}
          {cur.kind === "idea" && <Button variant="primary" onClick={() => respond("accepted")}>Bank it</Button>}
          {(cur.kind === "nudge" || cur.kind === "stretch") && (cur.status === "accepted" ? <Button variant="primary" onClick={() => respond("done")}>I did it</Button> : <Button variant="primary" onClick={() => respond("accepted")}>{cur.kind === "stretch" ? "Accept challenge" : "I'll do it"}</Button>)}
          <Button variant="ghost" onClick={() => setAsking(!asking)}>Not for me</Button>
        </div>
      )}
      {asking && (
        <div className="mt-2 flex gap-2">
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why not? Ripple will adjust." className="h-9 flex-1 rounded-lg border border-line px-3 text-[13px] outline-none" />
          <Button onClick={() => respond("dismissed", reason.trim() || undefined)}>Dismiss</Button>
        </div>
      )}
    </div>
  );
}

export function SuggestionList({ initial, compact }: { initial: SuggestionRow[]; compact?: boolean }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const refresh = async () => {
    setBusy(true);
    setErr(null);
    try {
      setItems(await api<SuggestionRow[]>("/api/suggestions", { method: "POST", json: { refresh: true } }));
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      {items.map((s) => <SuggestionCard key={s.id} s={s} />)}
      {!items.length && <p className="rounded-2xl border border-dashed border-line p-4 text-[14px] text-muted">No suggestions waiting. Ripple makes new ones every morning{compact ? "." : ", or ask for some now."}</p>}
      {!compact && <Button full loading={busy} onClick={refresh}>Suggest something now</Button>}
      <ErrorNote error={err} />
    </div>
  );
}
