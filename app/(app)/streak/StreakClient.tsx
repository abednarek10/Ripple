"use client";
import { Check, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TopBar } from "@/components/TopBar";
import { api, Button, CopyButton, ErrorNote, Section } from "@/components/ui";
import { PostLink } from "@/components/PostLink";
import { Feedback } from "@/components/Feedback";
import type { Me } from "@/lib/data";
import type { Review } from "@/lib/ai";
import { REVIEW_DAYS, STREAK_RULES } from "@/lib/playbook";
import { addDays, prettyDate } from "@/lib/time";

type Streak = { start: string | null; dayNum: number; today: string; doneToday: boolean; done: string[]; current: number; completed: number };
const LENGTH = 60;

export function StreakClient({ streak, me, evergreen, reviews }: { streak: Streak; me: Me; evergreen: { id: number; body: string; used: boolean }[]; reviews: Record<number, { notes: string; review: Review }> }) {
  const router = useRouter();
  const [start, setStart] = useState(streak.start ?? streak.today);
  const done = new Set(streak.done);

  const toggle = async (day: string) => {
    if (day > streak.today) return;
    await api("/api/streak", { method: "POST", json: { day, done: !done.has(day) } });
    router.refresh();
  };

  return (
    <>
      <TopBar title="60-day streak" sub={streak.start ? `Started ${prettyDate(streak.start)}` : undefined} />
      {!streak.start ? (
        <div className="space-y-3 px-4 py-4">
          <p className="text-[14px]">When does Day 1 start?</p>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-11 w-full rounded-lg border border-line px-3" />
          <Button
            variant="primary"
            full
            className="h-11"
            onClick={async () => {
              await api("/api/me", { method: "PUT", json: { ...me, streak_start: start } });
              router.refresh();
            }}
          >
            Start the streak
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 border-b border-line py-3 text-center">
            <div><p className="text-[22px] font-bold">{Math.min(Math.max(streak.dayNum, 0), LENGTH)}</p><p className="text-[12px] text-muted">day</p></div>
            <div><p className="text-[22px] font-bold">{streak.current}</p><p className="text-[12px] text-muted">in a row</p></div>
            <div><p className="text-[22px] font-bold">{streak.completed}</p><p className="text-[12px] text-muted">posted</p></div>
          </div>
          <div className="grid grid-cols-6 gap-1.5 p-4">
            {Array.from({ length: LENGTH }, (_, i) => {
              const day = addDays(streak.start!, i);
              const isDone = done.has(day), isToday = day === streak.today, future = day > streak.today;
              const missed = !isDone && !future && !isToday;
              const checkpoint = REVIEW_DAYS.includes(i + 1);
              return (
                <button
                  key={day}
                  onClick={() => toggle(day)}
                  disabled={future}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-lg text-[12px] font-semibold ${
                    isDone ? "ring-story text-white" : missed ? "bg-red-50 text-red-400" : "bg-soft text-muted"
                  } ${isToday ? "outline-2 outline-offset-2 outline-ink" : ""}`}
                  aria-label={`Day ${i + 1}, ${prettyDate(day)}${isDone ? ", posted" : ""}`}
                >
                  {isDone ? <Check size={18} strokeWidth={3} /> : i + 1}
                  {checkpoint && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-400" />}
                </button>
              );
            })}
          </div>
          <p className="px-4 pb-2 text-[12px] text-muted">Tap a day to mark it posted. Yellow dots are review days.</p>
          <div className="px-4 pb-2">
            <button
              className="text-[13px] font-semibold text-muted underline"
              onClick={async () => {
                const d = prompt("New start date (YYYY-MM-DD)", streak.start ?? "");
                if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
                  await api("/api/me", { method: "PUT", json: { ...me, streak_start: d } });
                  router.refresh();
                }
              }}
            >
              Change start date
            </button>
          </div>
        </>
      )}

      <Section title="The rules">
        <ul className="space-y-1.5 text-[14px]">{STREAK_RULES.map((r) => <li key={r}>· {r}</li>)}</ul>
      </Section>

      {streak.start && (
        <Section title="Checkpoint reviews">
          <div className="space-y-3">
            {REVIEW_DAYS.map((d) => (
              <ReviewCard key={d} day={d} unlocked={streak.dayNum >= d} existing={reviews[d]} />
            ))}
          </div>
        </Section>
      )}

      <div id="evergreen">
        <Evergreen items={evergreen} />
      </div>
    </>
  );
}

function ReviewCard({ day, unlocked, existing }: { day: number; unlocked: boolean; existing?: { notes: string; review: Review } }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [data, setData] = useState(existing);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const r = data?.review;
  return (
    <div className="rounded-xl border border-line p-3">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left">
        <span className="text-[15px] font-semibold">Day {day} review</span>
        <span className="text-[12px] text-muted">{r ? "Done" : unlocked ? "Ready" : `Unlocks day ${day}`}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-[14px]">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What got engagement? Paste your top posts and their numbers, replies that stood out, anything that flopped." className="min-h-[100px] w-full rounded-lg border border-line p-3 outline-none" />
          <Button
            variant="primary"
            full
            loading={busy}
            disabled={!notes.trim()}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                const res = await api<{ data: { notes: string; review: Review } }>("/api/review", { method: "POST", json: { checkpoint: day, notes } });
                setData(res.data);
              } catch (e) {
                setErr((e as Error).message);
              }
              setBusy(false);
            }}
          >
            {r ? "Review again" : "Review with Ripple"}
          </Button>
          <ErrorNote error={err} />
          {r && (
            <div className="space-y-2">
              <p className="text-[16px] font-bold">{r.headline}</p>
              <p className="font-semibold">What worked</p>
              <ul className="list-disc pl-5">{r.what_worked.map((w, i) => <li key={i}>{w}</li>)}</ul>
              <p><span className="font-semibold">Double down:</span> {r.double_down}</p>
              <p className="font-semibold">Change</p>
              <ul className="list-disc pl-5">{r.change.map((w, i) => <li key={i}>{w}</li>)}</ul>
              <p className="rounded-lg bg-soft p-3 italic">{r.note}</p>
              <Feedback type="checkpoint_review" id={day} text={r.headline} label="Fair review?" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Evergreen({ items: initial }: { items: { id: number; body: string; used: boolean }[] }) {
  const [items, setItems] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const post = async (json: unknown) => {
    setErr(null);
    try {
      setItems(await api("/api/evergreen", { method: "POST", json }));
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const unused = items.filter((i) => !i.used).length;
  return (
    <Section
      title={`Evergreen buffer · ${unused} ready`}
      action={
        <Button variant="ghost" className="h-7 px-0" loading={busy} onClick={async () => { setBusy(true); await post({ generate: Math.max(7 - unused, 3) }); setBusy(false); }}>
          Generate
        </Button>
      }
    >
      <p className="mb-3 text-[13px] text-muted">Spare tweets for days that fall apart. Keep 5–7 ready.</p>
      <div className="mb-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add your own" className="h-9 flex-1 rounded-lg border border-line px-3 text-[14px] outline-none" />
        <Button disabled={!text.trim()} onClick={async () => { await post({ body: text }); setText(""); }}>Add</Button>
      </div>
      <ErrorNote error={err} />
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={i.id} className={`rounded-xl border border-line p-3 text-[14px] ${i.used ? "opacity-50" : ""}`}>
            <p className={`whitespace-pre-wrap ${i.used ? "line-through" : ""}`}>{i.body}</p>
            <div className="mt-2 flex items-center gap-2">
              {!i.used && <PostLink text={i.body} source="evergreen" className="rounded-lg bg-ink px-2.5 py-1 text-[12px] font-semibold text-white">Post</PostLink>}
              <CopyButton text={i.body} className="h-7 px-2 text-[12px]" />
              <Button className="h-7 px-2 text-[12px]" onClick={() => post({ id: i.id, used: !i.used })}>{i.used ? "Restore" : "Mark used"}</Button>
              <span className="flex-1" />
              <button aria-label="Delete" onClick={() => post({ id: i.id, delete: true })}><Trash2 size={16} className="text-muted" /></button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
