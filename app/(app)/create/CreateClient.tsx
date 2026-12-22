"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TopBar } from "@/components/TopBar";
import { api, Button, CopyButton, ErrorNote } from "@/components/ui";
import { Critique } from "@/components/Critique";
import { Feedback } from "@/components/Feedback";
import { PostLink } from "@/components/PostLink";
import type { Capture, Issue } from "@/lib/data";
import type { Newsletter, Pieces } from "@/lib/ai";
import { NEWSLETTER, PILLARS, pillarName } from "@/lib/playbook";
import { addDays, prettyDate, weekDates, weekKey } from "@/lib/time";

const STEPS = ["Process", "Write", "Cut", "Ship"] as const;
type Step = (typeof STEPS)[number];

const md = (n: Newsletter) => NEWSLETTER.sections.map((s) => `## ${s.name}\n\n${n[s.key]}`).join("\n\n");

export function CreateClient({ week, initial, captures, integrations }: { week: string; initial: Issue; captures: Capture[]; integrations: { typefully: boolean; beehiiv: boolean } }) {
  const [issue, setIssue] = useState(initial);
  const [step, setStep] = useState<Step>(initial.pieces ? "Ship" : initial.newsletter ? "Cut" : initial.main_idea ? "Write" : "Process");
  const dates = weekDates(week);
  const prev = weekKey(addDays(dates[0], -1)), next = weekKey(addDays(dates[6], 1));
  return (
    <>
      <TopBar
        title="This week"
        sub={`${NEWSLETTER.name} · ${prettyDate(dates[0])} – ${prettyDate(dates[6])}`}
        back={false}
        right={
          <div className="flex gap-1 text-[13px] font-semibold">
            <Link href={`/create?week=${prev}`} className="rounded-lg bg-soft px-2.5 py-1.5">‹</Link>
            {week !== weekKey() && <Link href="/create" className="rounded-lg bg-soft px-2.5 py-1.5">Now</Link>}
            <Link href={`/create?week=${next}`} className="rounded-lg bg-soft px-2.5 py-1.5">›</Link>
          </div>
        }
      />
      <div className="sticky top-12 z-10 flex border-b border-line bg-white">
        {STEPS.map((s, i) => (
          <button key={s} onClick={() => setStep(s)} className={`flex-1 py-3 text-[13px] font-semibold ${step === s ? "border-b-2 border-ink text-ink" : "text-muted"}`}>
            {i + 1}. {s}
          </button>
        ))}
      </div>
      {step === "Process" && <Process week={week} issue={issue} setIssue={setIssue} captures={captures} onNext={() => setStep("Write")} />}
      {step === "Write" && <Write week={week} issue={issue} setIssue={setIssue} onNext={() => setStep("Cut")} />}
      {step === "Cut" && <Cut week={week} issue={issue} setIssue={setIssue} onNext={() => setStep("Ship")} />}
      {step === "Ship" && <Ship week={week} issue={issue} setIssue={setIssue} integrations={integrations} />}
    </>
  );
}

type P = { week: string; issue: Issue; setIssue: (i: Issue) => void };

function Process({ week, issue, setIssue, captures, onNext }: P & { captures: Capture[]; onNext: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [idea, setIdea] = useState(issue.main_idea ?? "");
  const brief = issue.brief;
  const byId = new Map(captures.map((c) => [c.id, c]));
  const counts = PILLARS.map((p) => ({ ...p, n: captures.filter((c) => c.pillar === p.key).length }));
  const missingWhy = captures.filter((c) => c.kind === "screenshot" && !c.why).length;

  return (
    <div className="space-y-5 px-4 py-4">
      <div className="grid grid-cols-4 gap-2 text-center">
        {counts.map((p) => (
          <div key={p.key} className="rounded-xl bg-soft py-2">
            <p className="text-[18px] font-bold">{p.n}</p>
            <p className="text-[11px] text-muted">{p.short}</p>
          </div>
        ))}
      </div>
      <p className="text-[14px] text-muted">
        {captures.length} captures this week.{" "}
        {missingWhy > 0 && <Link href={`/inbox?week=${week}`} className="font-semibold text-brand">{missingWhy} still need a why →</Link>}
      </p>
      <Button
        variant="primary"
        full
        className="h-11"
        loading={busy}
        disabled={!captures.length}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            const b = await api<Issue["brief"]>(`/api/week/${week}/brief`, { method: "POST" });
            setIssue({ ...issue, brief: b });
          } catch (e) {
            setErr((e as Error).message);
          }
          setBusy(false);
        }}
      >
        {brief ? "Look again" : "Find this week's main idea"}
      </Button>
      <ErrorNote error={err} />

      {brief && (
        <>
          <div>
            <p className="mb-1 text-[13px] font-semibold text-muted">Threads running through your week</p>
            <ul className="list-disc space-y-1 pl-5 text-[14px]">{brief.themes.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-muted">Pick one</p>
            {brief.main_idea_options.map((o, i) => (
              <button key={i} onClick={() => setIdea(o.title)} className={`block w-full rounded-xl border p-3 text-left ${idea === o.title ? "border-ink" : "border-line"}`}>
                <p className="text-[11px] font-semibold uppercase text-brand">{pillarName(o.pillar)}</p>
                <p className="text-[15px] font-semibold">{o.title}</p>
                <p className="text-[13px] text-muted">{o.pitch}</p>
              </button>
            ))}
            <Feedback type="weekly_brief" id={week} text={brief.main_idea_options.map((o) => o.title).join("\n")} label="Did I read your week right?" />
          </div>
          {brief.cut_ids.length > 0 && (
            <div>
              <p className="mb-1 text-[13px] font-semibold text-muted">Nothing to react to? Consider deleting:</p>
              <div className="flex flex-wrap gap-2">
                {brief.cut_ids.map((id) => byId.get(id)).filter(Boolean).map((c) => (
                  <Link key={c!.id} href={`/c/${c!.id}`} className="block h-16 w-16 overflow-hidden rounded-lg bg-soft">
                    {c!.image_url ? <img src={c!.image_url} alt="" className="h-full w-full object-cover" /> : <span className="block p-1 text-[10px]">{(c!.transcript ?? c!.body ?? "").slice(0, 40)}</span>}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div>
        <label className="mb-1 block text-[14px] font-semibold">This week&apos;s main idea</label>
        <textarea value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="One story or insight." className="min-h-[60px] w-full rounded-lg border border-line p-3 text-[15px] outline-none focus:border-muted" />
      </div>
      <Button
        full
        className="h-11"
        disabled={!idea.trim()}
        onClick={async () => {
          setIssue(await api<Issue>(`/api/week/${week}`, { method: "PUT", json: { main_idea: idea.trim() } }));
          router.refresh();
          onNext();
        }}
      >
        Lock it in → Write
      </Button>
    </div>
  );
}

function Write({ week, issue, setIssue, onNext }: P & { onNext: () => void }) {
  const [notes, setNotes] = useState("");
  const [n, setN] = useState<Newsletter | null>(issue.newsletter);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [learned, setLearned] = useState(false);
  const words = n ? md(n).split(/\s+/).length : 0;
  const saveDraft = async () => {
    const i = await api<Issue & { learning?: boolean }>(`/api/week/${week}`, { method: "PUT", json: { newsletter: n } });
    setIssue(i);
    if (i.learning) setLearned(true);
  };

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="rounded-xl bg-soft p-3 text-[14px]">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Main idea</p>
        <p className="font-semibold">{issue.main_idea || "Not picked yet — go back to Process."}</p>
      </div>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional: which business for the Ledger, what you tried for the Experiment, your Rabbit Hole…" className="min-h-[80px] w-full rounded-lg border border-line p-3 text-[14px] outline-none focus:border-muted" />
      <Button
        variant={n ? "secondary" : "primary"}
        full
        className="h-11"
        loading={busy}
        disabled={!issue.main_idea}
        onClick={async () => {
          if (n && !confirm("Replace the current draft with a new one?")) return;
          setBusy(true);
          setErr(null);
          try {
            const i = await api<Issue>(`/api/week/${week}/draft`, { method: "POST", json: { mainIdea: issue.main_idea, notes } });
            setIssue(i);
            setN(i.newsletter);
          } catch (e) {
            setErr((e as Error).message);
          }
          setBusy(false);
        }}
      >
        {busy ? "Drafting in your voice…" : n ? "Redraft" : "Draft the newsletter"}
      </Button>
      <ErrorNote error={err} />

      {n && (
        <>
          <p className="text-[12px] text-muted">{words} words · fill in anything in [brackets] — that&apos;s where your details go.</p>
          <Field label="Subject" value={n.subject} onChange={(v) => setN({ ...n, subject: v })} />
          <Field label="Preview text" value={n.preview} onChange={(v) => setN({ ...n, preview: v })} />
          {NEWSLETTER.sections.map((s) => (
            <Field key={s.key} label={s.name} hint={s.guide} value={n[s.key]} onChange={(v) => setN({ ...n, [s.key]: v })} area />
          ))}
          <div className="flex gap-2">
            <Button
              full
              loading={saving}
              onClick={async () => {
                setSaving(true);
                await saveDraft();
                setSaving(false);
              }}
            >
              Save edits
            </Button>
            <Button
              variant="primary"
              full
              onClick={async () => {
                await saveDraft();
                onNext();
              }}
            >
              Cut it up →
            </Button>
          </div>
          {learned && <p className="text-[12px] text-brand">Ripple noticed your edits and is learning from them.</p>}
          <Feedback type="newsletter_draft" id={week} text={md(n).slice(0, 4000)} label="Does this sound like you?" />
          <Critique kind="newsletter" text={`Subject: ${n.subject}\n\n${md(n)}`} />
        </>
      )}
    </div>
  );
}

function Field({ label, value, onChange, area, hint }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; hint?: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-[14px] font-semibold">{label}</label>
        <CopyButton text={value} className="h-7 px-2 text-[12px]" />
      </div>
      {hint && <p className="mb-1 text-[12px] text-muted">{hint}</p>}
      {area ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} className="min-h-[120px] w-full rounded-lg border border-line p-3 text-[14px] leading-relaxed outline-none focus:border-muted" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-lg border border-line px-3 text-[14px] outline-none focus:border-muted" />
      )}
    </div>
  );
}

function Tweet({ text, onChange }: { text: string; onChange: (v: string) => void }) {
  const over = text.length > 280;
  return (
    <div className="rounded-xl border border-line p-3">
      <textarea value={text} onChange={(e) => onChange(e.target.value)} className="w-full resize-none text-[14px] leading-snug outline-none" />
      <div className="mt-1 flex items-center gap-2">
        <span className={`flex-1 text-[12px] ${over ? "font-semibold text-red-600" : "text-muted"}`}>{text.length}/280</span>
        <CopyButton text={text} className="h-7 px-2 text-[12px]" />
        <PostLink text={text} source="weekly" className="rounded-lg bg-ink px-2.5 py-1 text-[12px] font-semibold text-white">Post</PostLink>
      </div>
    </div>
  );
}

function Cut({ week, issue, setIssue, onNext }: P & { onNext: () => void }) {
  const [p, setP] = useState<Pieces | null>(issue.pieces);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [learned, setLearned] = useState(false);
  const save = async () => {
    setSaving(true);
    const i = await api<Issue & { learning?: boolean }>(`/api/week/${week}`, { method: "PUT", json: { pieces: p } });
    setIssue(i);
    if (i.learning) setLearned(true);
    setSaving(false);
  };
  const H = ({ children }: { children: React.ReactNode }) => <h3 className="pt-2 text-[16px] font-bold">{children}</h3>;

  return (
    <div className="space-y-3 px-4 py-4">
      <Button
        variant={p ? "secondary" : "primary"}
        full
        className="h-11"
        loading={busy}
        disabled={!issue.newsletter}
        onClick={async () => {
          if (p && !confirm("Replace the current pieces?")) return;
          setBusy(true);
          setErr(null);
          try {
            const i = await api<Issue>(`/api/week/${week}/cut`, { method: "POST" });
            setIssue(i);
            setP(i.pieces);
          } catch (e) {
            setErr((e as Error).message);
          }
          setBusy(false);
        }}
      >
        {busy ? "Cutting into pieces…" : p ? "Cut again" : "Cut the newsletter into pieces"}
      </Button>
      {!issue.newsletter && <p className="text-[13px] text-muted">Write the newsletter first. Everything is cut from it.</p>}
      <ErrorNote error={err} />

      {p && (
        <>
          <H>X · the thread</H>
          {p.x_thread.map((t, i) => <Tweet key={i} text={t} onChange={(v) => setP({ ...p, x_thread: p.x_thread.map((x, k) => (k === i ? v : x)) })} />)}
          <CopyButton text={p.x_thread.join("\n\n")} label="Copy whole thread" />
          <Critique kind="X thread" text={p.x_thread.join("\n\n")} />
          <H>X · single takes</H>
          {p.x_singles.map((t, i) => <Tweet key={i} text={t} onChange={(v) => setP({ ...p, x_singles: p.x_singles.map((x, k) => (k === i ? v : x)) })} />)}
          <H>X · question</H>
          <Tweet text={p.x_question} onChange={(v) => setP({ ...p, x_question: v })} />
          <H>X · screenshot reaction</H>
          <Tweet text={p.x_reaction} onChange={(v) => setP({ ...p, x_reaction: v })} />

          <H>LinkedIn</H>
          <textarea value={p.linkedin} onChange={(e) => setP({ ...p, linkedin: e.target.value })} className="min-h-[160px] w-full rounded-xl border border-line p-3 text-[14px] outline-none" />
          <div className="flex gap-2">
            <CopyButton text={p.linkedin} />
            <PostLink to="linkedin" text={p.linkedin} source="weekly" className="inline-flex h-9 items-center rounded-lg bg-[#0a66c2] px-4 text-[14px] font-semibold text-white">Open LinkedIn</PostLink>
          </div>
          <Critique kind="LinkedIn post" text={p.linkedin} />

          <H>YouTube</H>
          <p className="text-[13px] font-semibold text-muted">Title options</p>
          <ul className="list-disc pl-5 text-[14px]">{p.youtube.titles.map((t, i) => <li key={i}>{t}</li>)}</ul>
          <p className="text-[13px] font-semibold text-muted">Talk from these</p>
          <ol className="list-decimal space-y-1 pl-5 text-[14px]">{p.youtube.talking_points.map((t, i) => <li key={i}>{t}</li>)}</ol>
          <div className="flex gap-2">
            <CopyButton text={p.youtube.talking_points.map((t) => `• ${t}`).join("\n")} label="Copy notes" />
            <CopyButton text={p.youtube.description} label="Copy description" />
          </div>

          <H>Instagram carousel</H>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {p.instagram.slides.map((s, i) => (
              <div key={i} className="flex aspect-[4/5] w-40 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#4150f7] via-[#8b5cf6] to-[#f0567a] p-3 text-center text-[14px] font-bold text-white">{s}</div>
            ))}
          </div>
          <textarea value={p.instagram.caption} onChange={(e) => setP({ ...p, instagram: { ...p.instagram, caption: e.target.value } })} className="min-h-[100px] w-full rounded-xl border border-line p-3 text-[14px] outline-none" />
          <div className="flex gap-2">
            <CopyButton text={p.instagram.slides.map((s, i) => `Slide ${i + 1}: ${s}`).join("\n")} label="Copy slides" />
            <CopyButton text={p.instagram.caption} label="Copy caption" />
          </div>

          <Feedback type="weekly_pieces" id={week} text={[...p.x_thread, ...p.x_singles, p.linkedin].join("\n").slice(0, 4000)} label="Do these sound like you?" />
          {learned && <p className="text-[12px] text-brand">Ripple noticed your edits and is learning from them.</p>}
          <div className="sticky bottom-16 flex gap-2 bg-white py-2">
            <Button full loading={saving} onClick={save}>Save edits</Button>
            <Button variant="primary" full onClick={async () => { await save(); onNext(); }}>Ship it →</Button>
          </div>
        </>
      )}
    </div>
  );
}

function Ship({ week, issue, setIssue, integrations }: P & { integrations: { typefully: boolean; beehiiv: boolean } }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const s = (issue.scheduled ?? {}) as { typefully?: { at: string; count: number; linkedin?: string | null }; beehiiv?: { at: string; url?: string | null } };
  const send = async (target: "typefully" | "beehiiv") => {
    setBusy(target);
    setErr(null);
    try {
      setIssue(await api<Issue>(`/api/week/${week}/schedule`, { method: "POST", json: { target } }));
    } catch (e) {
      setErr((e as Error).message + (target === "beehiiv" ? " — use Copy below and paste into Beehiiv instead." : ""));
    }
    setBusy(null);
  };
  const p = issue.pieces, n = issue.newsletter;
  const Row = ({ title, status, children }: { title: string; status?: string; children: React.ReactNode }) => (
    <div className="rounded-2xl border border-line p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[15px] font-semibold">{title}</p>
        {status && <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700">{status}</span>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
  return (
    <div className="space-y-3 px-4 py-4">
      {!p && <p className="text-[14px] text-muted">Cut the newsletter into pieces first.</p>}
      <ErrorNote error={err} />
      {n && (
        <Row title="Newsletter → Beehiiv" status={s.beehiiv ? "Draft created" : undefined}>
          {integrations.beehiiv && <Button variant="primary" loading={busy === "beehiiv"} onClick={() => send("beehiiv")}>Create Beehiiv draft</Button>}
          <CopyButton text={`${n.subject}\n\n${md(n)}`} label="Copy issue" />
          <a href={s.beehiiv?.url || "https://app.beehiiv.com/posts"} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg bg-soft px-4 text-[14px] font-semibold">Open Beehiiv</a>
        </Row>
      )}
      {p && (
        <>
          <Row title="7 tweets + LinkedIn → Typefully" status={s.typefully ? `${s.typefully.count} queued${s.typefully.linkedin === "drafted" ? " · LinkedIn drafted" : s.typefully.linkedin ? " · LinkedIn skipped (connect it in Typefully)" : ""}` : undefined}>
            {integrations.typefully ? (
              <Button variant="primary" loading={busy === "typefully"} onClick={() => send("typefully")}>{s.typefully ? "Queue again" : "Queue the week"}</Button>
            ) : (
              <p className="text-[13px] text-muted">Add TYPEFULLY_API_KEY in Vercel to queue these automatically. Until then, today&apos;s tweet shows on Home each day.</p>
            )}
            <a href="https://typefully.com" target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg bg-soft px-4 text-[14px] font-semibold">Open Typefully</a>
          </Row>
          <Row title="LinkedIn">
            <PostLink to="linkedin" text={p.linkedin} source="weekly" className="inline-flex h-9 items-center rounded-lg bg-[#0a66c2] px-4 text-[14px] font-semibold text-white">Post on LinkedIn</PostLink>
            <CopyButton text={p.linkedin} />
          </Row>
          <Row title="YouTube · film Monday or Tuesday">
            <CopyButton text={p.youtube.talking_points.map((t) => `• ${t}`).join("\n")} label="Copy talking points" />
            <a href="https://studio.youtube.com" target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg bg-soft px-4 text-[14px] font-semibold">YouTube Studio</a>
          </Row>
          <Row title="Instagram">
            <CopyButton text={p.instagram.caption} label="Copy caption" />
            <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg bg-soft px-4 text-[14px] font-semibold">Open Instagram</a>
          </Row>
        </>
      )}
      <Link href="/streak#evergreen" className="block rounded-2xl border border-dashed border-line p-4 text-[14px]">
        <p className="font-semibold">Top up your evergreen buffer</p>
        <p className="text-muted">Keep 5–7 spare tweets for weeks that fall apart.</p>
      </Link>
    </div>
  );
}
