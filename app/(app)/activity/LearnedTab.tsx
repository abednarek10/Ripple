"use client";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, Button, ErrorNote } from "@/components/ui";
import type { LessonRow } from "@/lib/learning";

const KIND_LABEL: Record<string, string> = { voice: "Your voice", preference: "Preferences", avoid: "Avoid", habit: "Habits", goal: "Goals", performance: "What your numbers say" };

export function LearnedTab({ initial, noticed }: { initial: LessonRow[]; noticed: { text: string; ago: string }[] }) {
  const [lessons, setLessons] = useState(initial);
  const [tell, setTell] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");

  const patch = async (json: unknown) => setLessons(await api<LessonRow[]>("/api/lessons", { method: "PATCH", json }));
  const active = lessons.filter((l) => l.active), retired = lessons.filter((l) => !l.active);
  const groups = Object.keys(KIND_LABEL).map((k) => [k, active.filter((l) => l.kind === k)] as const).filter(([, ls]) => ls.length);

  return (
    <div className="space-y-5 px-4 py-4">
      <div className="space-y-2 rounded-2xl bg-gradient-to-br from-[#eef0ff] via-[#f6efff] to-[#fff0f3] p-4">
        <p className="text-[14px] font-semibold">Tell Ripple something about you</p>
        <textarea value={tell} onChange={(e) => setTell(e.target.value)} placeholder="“I never want to sound like a LinkedIn guru.” “I'm trying to get more comfortable sharing failures.” “Stop suggesting threads.”" className="min-h-[70px] w-full rounded-lg border border-line bg-white p-3 text-[14px] outline-none" />
        <Button
          variant="primary"
          full
          loading={busy}
          disabled={!tell.trim()}
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              const r = await api<{ lessons: LessonRow[]; noticed: string }>("/api/lessons", { method: "POST", json: { tell } });
              setLessons(r.lessons);
              setReply(r.noticed || "Noted.");
              setTell("");
            } catch (e) {
              setErr((e as Error).message);
            }
            setBusy(false);
          }}
        >
          Teach Ripple
        </Button>
        {reply && <p className="text-[14px]"><b>Ripple:</b> {reply}</p>}
        <ErrorNote error={err} />
      </div>

      {noticed.length > 0 && (
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-muted">Recently noticed</p>
          <ul className="space-y-1.5 text-[14px]">{noticed.map((n, i) => <li key={i}>{n.text} <span className="text-[12px] text-muted">· {n.ago}</span></li>)}</ul>
        </div>
      )}

      <p className="text-[13px] text-muted">These are the rules Ripple follows when it writes for you and suggests things. They come from your ratings, your edits, what you dismiss and what you tell it. Fix anything that&apos;s wrong — that teaches it too.</p>
      {!active.length && <p className="rounded-2xl border border-dashed border-line p-4 text-[14px] text-muted">Nothing learned yet. Rate a few things, edit a draft, or tell Ripple about yourself above.</p>}
      {groups.map(([k, ls]) => (
        <div key={k}>
          <p className="mb-1.5 text-[13px] font-semibold text-muted">{KIND_LABEL[k]}</p>
          <ul className="space-y-2">
            {ls.map((l) => (
              <li key={l.id} className="rounded-xl border border-line p-3 text-[14px]">
                {editing === l.id ? (
                  <div className="space-y-2">
                    <textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="w-full rounded-lg border border-line p-2 outline-none" />
                    <div className="flex gap-2">
                      <Button onClick={() => setEditing(null)}>Cancel</Button>
                      <Button variant="primary" onClick={async () => { await patch({ id: l.id, text: draft }); setEditing(null); }}>Save</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <p className="flex-1">{l.text}{l.weight > 1 && <span className="ml-1 text-[11px] font-semibold text-brand">×{l.weight}</span>}<span className="block text-[11px] text-muted">from {l.source?.split(":")[0] ?? "Ripple"}</span></p>
                    <button aria-label="Edit" onClick={() => { setEditing(l.id); setDraft(l.text); }}><Pencil size={15} className="text-muted" /></button>
                    <button aria-label="This is wrong" onClick={() => patch({ id: l.id, active: false })} className="text-[12px] font-semibold text-muted">Wrong</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {retired.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[13px] font-semibold text-muted">Retired ({retired.length})</summary>
          <ul className="mt-2 space-y-2">
            {retired.map((l) => (
              <li key={l.id} className="flex items-center gap-2 text-[13px] text-muted">
                <span className="flex-1 line-through">{l.text}</span>
                <button onClick={() => patch({ id: l.id, active: true })} className="font-semibold text-brand">Restore</button>
                <button aria-label="Delete" onClick={async () => setLessons(await api<LessonRow[]>("/api/lessons", { method: "DELETE", json: { id: l.id } }))}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
