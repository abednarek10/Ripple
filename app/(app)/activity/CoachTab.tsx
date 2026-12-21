"use client";
import { useState } from "react";
import { Feedback } from "@/components/Feedback";
import { api, Button, ErrorNote } from "@/components/ui";
import type { CoachLetter } from "@/lib/ai";
import { prettyDate, weekDates } from "@/lib/time";

type Row = { week_key: string; letter: CoachLetter };

export function CoachTab({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const write = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/coach", { method: "POST" });
      setRows(await api<Row[]>("/api/coach"));
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="space-y-5 px-4 py-4">
      <p className="text-[13px] text-muted">Every Sunday Ripple writes you a letter: what it learned about you, how you&apos;re growing, where you&apos;re coasting, and one challenge for the week ahead.</p>
      <Button full loading={busy} onClick={write}>{rows.length ? "Rewrite this week's letter" : "Write my first letter now"}</Button>
      <ErrorNote error={err} />
      {rows.map((r, i) => <Letter key={r.week_key} row={r} prev={rows[i + 1]?.letter} />)}
    </div>
  );
}

function Letter({ row, prev }: { row: Row; prev?: CoachLetter }) {
  const l = row.letter;
  const before = new Map(prev?.skills.map((s) => [s.skill, s.score]) ?? []);
  return (
    <article className="space-y-3 rounded-2xl border border-line p-4 text-[14px]">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Week of {prettyDate(weekDates(row.week_key)[0])}</p>
      <h2 className="text-[19px] font-bold leading-snug">{l.headline}</h2>
      <div className="grid grid-cols-3 gap-1.5">
        {l.skills.map((s) => {
          const d = before.has(s.skill) ? s.score - before.get(s.skill)! : 0;
          return (
            <div key={s.skill} className="rounded-xl bg-soft p-2 text-center" title={s.note}>
              <p className="text-[18px] font-bold">{s.score}<span className={`ml-1 text-[11px] ${d > 0 ? "text-green-600" : d < 0 ? "text-red-500" : "text-muted"}`}>{d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : ""}</span></p>
              <p className="text-[11px] text-muted">{s.skill}</p>
            </div>
          );
        })}
      </div>
      <details>
        <summary className="cursor-pointer text-[13px] font-semibold">Why these scores</summary>
        <ul className="mt-1 space-y-1">{l.skills.map((s) => <li key={s.skill}><b>{s.skill}:</b> {s.note}</li>)}</ul>
      </details>
      {l.learned.length > 0 && <Block title="What I learned about you">{l.learned}</Block>}
      {l.wins.length > 0 && <Block title="Wins">{l.wins}</Block>}
      <div><p className="text-[13px] font-semibold text-muted">Where you&apos;re coasting</p><p>{l.coasting}</p></div>
      <div className="rounded-xl bg-gradient-to-br from-[#4150f7] via-[#8b5cf6] to-[#f0567a] p-3 text-white">
        <p className="text-[12px] font-semibold uppercase tracking-wide opacity-80">This week&apos;s challenge</p>
        <p className="font-semibold">{l.challenge.title}</p>
        <p className="text-[13px] opacity-90">{l.challenge.body}</p>
      </div>
      {l.changes.length > 0 && <Block title="What I'll do differently">{l.changes}</Block>}
      <div className="rounded-xl bg-soft p-3"><p className="text-[13px] font-semibold text-muted">My question for you</p><p className="font-semibold">{l.question}</p>
        <a href={`/capture?mode=voice&q=${encodeURIComponent(l.question)}`} className="mt-2 inline-block text-[13px] font-semibold text-brand">Answer with a memo →</a></div>
      <Feedback type="coach_letter" id={row.week_key} text={l.headline + "\n" + l.coasting} label="Is this letter right about you?" />
    </article>
  );
}

function Block({ title, children }: { title: string; children: string[] }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-muted">{title}</p>
      <ul className="list-disc space-y-0.5 pl-5">{children.map((c, i) => <li key={i}>{c}</li>)}</ul>
    </div>
  );
}
