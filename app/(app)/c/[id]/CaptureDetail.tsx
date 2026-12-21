"use client";
import { Star, Trash2, WandSparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TopBar } from "@/components/TopBar";
import { api, Button, Chip, CopyButton, ErrorNote } from "@/components/ui";
import { Feedback } from "@/components/Feedback";
import { PostLink } from "@/components/PostLink";
import type { Capture } from "@/lib/data";
import type { MemoResult, ScreenshotAnalysis } from "@/lib/ai";
import { PILLARS } from "@/lib/playbook";

export function CaptureDetail({ initial, handle }: { initial: Capture; handle: string }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [why, setWhy] = useState(c.why ?? "");
  const [thoughts, setThoughts] = useState(c.thoughts ?? "");
  const [tags, setTags] = useState(c.tags.join(", "));
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const patch = async (p: Partial<Capture>) => {
    setErr(null);
    try {
      setC(await api<Capture>(`/api/captures/${c.id}`, { method: "PATCH", json: p }));
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const save = async () => {
    setSaving(true);
    await patch({ why: why.trim() || null, thoughts: thoughts.trim() || null, tags: tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean) });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  };

  const shot = c.kind === "screenshot" ? (c.analysis as ScreenshotAnalysis | null) : null;
  const memo = c.kind !== "screenshot" ? (c.analysis as MemoResult | null) : null;

  return (
    <>
      <TopBar
        title={c.kind === "screenshot" ? "Screenshot" : c.kind === "voice" ? "Voice memo" : "Note"}
        right={
          <div className="flex items-center gap-3">
            <button aria-label="Star as material for this week's issue" onClick={() => patch({ starred: !c.starred })}>
              <Star size={24} strokeWidth={1.8} className={c.starred ? "fill-amber-400 text-amber-400" : ""} />
            </button>
            <button
              aria-label="Delete"
              onClick={async () => {
                if (!confirm("Delete this capture? If you can't react to it, it's the right call.")) return;
                await api(`/api/captures/${c.id}`, { method: "DELETE" });
                router.back();
                router.refresh();
              }}
            >
              <Trash2 size={22} strokeWidth={1.8} />
            </button>
          </div>
        }
      />
      {c.image_url && <img src={c.image_url} alt="" className="max-h-[55vh] w-full bg-soft object-contain" />}
      {c.audio_url && <audio controls src={c.audio_url} className="mx-4 mt-2 w-[calc(100%-2rem)]" />}

      <div className="space-y-5 px-4 py-4">
        {c.kind === "screenshot" && (
          <div>
            <label className="mb-1 block text-[14px] font-semibold">Why did this catch your eye?</label>
            <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="One line. This is the content." className="h-11 w-full rounded-lg border border-line px-3 text-[15px] outline-none focus:border-muted" />
            {shot?.why_prompts?.length ? <ul className="mt-2 space-y-1 text-[13px] text-muted">{shot.why_prompts.map((q, i) => <li key={i}>· {q}</li>)}</ul> : null}
          </div>
        )}
        <div>
          <label className="mb-1 block text-[14px] font-semibold">{c.kind === "screenshot" ? "Your thoughts" : "Add to it"}</label>
          <textarea value={thoughts} onChange={(e) => setThoughts(e.target.value)} placeholder="Agree? Disagree? A story it reminds you of?" className="min-h-[90px] w-full rounded-lg border border-line p-3 text-[15px] outline-none focus:border-muted" />
        </div>
        <div>
          <label className="mb-1 block text-[14px] font-semibold">Tags</label>
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="comma, separated" className="h-10 w-full rounded-lg border border-line px-3 text-[14px] outline-none focus:border-muted" />
        </div>
        <div>
          <p className="mb-2 text-[14px] font-semibold">Pillar</p>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {PILLARS.map((p) => (
              <Chip key={p.key} active={c.pillar === p.key} onClick={() => patch({ pillar: p.key })}>{p.short}</Chip>
            ))}
          </div>
        </div>
        <Button variant="primary" full className="h-11" loading={saving} onClick={save}>{saved ? "Saved — Ripple is learning from it" : "Save"}</Button>
        <ErrorNote error={err} />

        {shot && (
          <div className="space-y-3 rounded-2xl border border-line p-4 text-[14px]">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Ripple read this · {shot.source}</p>
            <p>{shot.summary}</p>
            <p><span className="font-semibold">Key idea:</span> {shot.key_idea}</p>
            <div>
              <p className="mb-1 font-semibold">Angles you could take</p>
              <ul className="space-y-2">
                {shot.angles.map((a, i) => <li key={i} className="rounded-lg bg-soft p-2.5">{a}</li>)}
              </ul>
              <div className="mt-2"><Feedback type="screenshot_angles" id={c.id} text={shot.angles.join("\n")} label="Good angles?" /></div>
            </div>
            {shot.extracted_text && (
              <details>
                <summary className="cursor-pointer font-semibold">Text in the screenshot</summary>
                <p className="mt-2 whitespace-pre-wrap text-muted">{shot.extracted_text}</p>
              </details>
            )}
          </div>
        )}
        {c.kind === "screenshot" && !shot && (
          <Button
            full
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                setC(await api<Capture>(`/api/captures/${c.id}/analyze`, { method: "POST" }));
              } catch (e) {
                setErr((e as Error).message);
              }
              setBusy(false);
            }}
          >
            <WandSparkles size={16} /> Analyze with Ripple
          </Button>
        )}

        {memo && (
          <div className="space-y-3 text-[14px]">
            <div className="rounded-2xl bg-gradient-to-br from-[#eef0ff] via-[#f6efff] to-[#fff0f3] p-4">
              <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Ripple</p>
              <p className="leading-snug">{memo.mirror}</p>
              <div className="mt-2"><Feedback type="memo_reflection" id={c.id} text={memo.mirror} label="Did I get you right?" /></div>
            </div>
            <div>
              <p className="mb-1 font-semibold">Ideas</p>
              <ul className="space-y-2">
                {memo.ideas.map((i, k) => (
                  <li key={k} className="rounded-xl border border-line p-3">
                    <span className="mr-1 text-[11px] font-semibold uppercase text-brand">{i.format}</span> {i.text}
                    {/tweet|x\b|take/i.test(i.format) && (
                      <div className="mt-2 flex gap-2">
                        <PostLink text={i.text} source="memo" className="rounded-lg bg-ink px-3 py-1.5 text-[12px] font-semibold text-white">Post on X</PostLink>
                        <CopyButton text={i.text} className="h-8 text-[12px]" />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <details>
              <summary className="cursor-pointer font-semibold">What you said</summary>
              {c.prompt && <p className="mt-2 text-muted">Prompt: {c.prompt}</p>}
              <p className="mt-2 whitespace-pre-wrap">{memo.cleaned}</p>
            </details>
          </div>
        )}
        {!memo && c.kind !== "screenshot" && <p className="whitespace-pre-wrap text-[14px]">{c.transcript ?? c.body}</p>}
        <p className="text-[12px] text-muted">Saved by {handle} · {new Date(c.created_at).toLocaleString()}</p>
      </div>
    </>
  );
}
