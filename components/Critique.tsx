"use client";
import { Flame } from "lucide-react";
import { useState } from "react";
import type { Critique as CritiqueT } from "@/lib/ai";
import { api, Button, CopyButton, ErrorNote } from "./ui";
import { Feedback } from "./Feedback";

/** "Push me": an honest critique of your draft, scored against your own best work. */
export function Critique({ kind, text }: { kind: string; text: string }) {
  const [c, setC] = useState<CritiqueT | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        full
        loading={busy}
        disabled={!text.trim()}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            setC(await api<CritiqueT>("/api/critique", { method: "POST", json: { kind, text } }));
          } catch (e) {
            setErr((e as Error).message);
          }
          setBusy(false);
        }}
      >
        <Flame size={16} /> {c ? "Push me again" : "Push me"}
      </Button>
      <ErrorNote error={err} />
      {c && (
        <div className="space-y-2 rounded-2xl border border-line p-3 text-[14px]">
          <p className="font-semibold">{c.verdict}</p>
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {c.scores.map((s) => (
              <div key={s.skill} className="rounded-lg bg-soft py-1.5">
                <p className="text-[17px] font-bold">{s.score}</p>
                <p className="text-[10px] text-muted">{s.skill}</p>
              </div>
            ))}
          </div>
          <p><span className="font-semibold">Strongest:</span> “{c.strongest}”</p>
          <ul className="list-disc space-y-1 pl-5">{c.push.map((p, i) => <li key={i}>{p}</li>)}</ul>
          <div className="rounded-lg bg-soft p-2.5">
            <p className="text-[12px] font-semibold text-muted">A sharper hook</p>
            <p>{c.better_hook}</p>
            <CopyButton text={c.better_hook} className="mt-1.5 h-7 px-2 text-[12px]" />
          </div>
          <Feedback type="critique" text={c.push.join("\n")} label="Fair critique?" />
        </div>
      )}
    </div>
  );
}
