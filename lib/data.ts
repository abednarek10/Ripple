import { db, getSetting, setSetting } from "./db";
import { EMPTY_PROFILE, type BrandProfile } from "./profile";
import { NEWSLETTER } from "./playbook";
import type { Newsletter, Pieces, ScreenshotAnalysis, MemoResult, WeeklyBrief } from "./ai";
import { addDays, daysBetween, today, weekKey } from "./time";

export type Capture = {
  id: string;
  kind: "screenshot" | "voice" | "note";
  created_at: string;
  week_key: string;
  image_url: string | null;
  audio_url: string | null;
  transcript: string | null;
  body: string | null;
  prompt: string | null;
  why: string | null;
  thoughts: string | null;
  tags: string[];
  pillar: string | null;
  analysis: (ScreenshotAnalysis | MemoResult) | null;
  status: "inbox" | "kept" | "archived";
  starred: boolean;
};

export type Issue = {
  week_key: string;
  main_idea: string | null;
  newsletter: Newsletter | null;
  pieces: Pieces | null;
  scheduled: Record<string, unknown> | null;
  /** What Ripple last learned from for each draft (starts as its own version), so edits teach it once. */
  originals?: { newsletter?: Newsletter; pieces?: Pieces } | null;
  brief?: WeeklyBrief | null;
};

export type Me = { name: string; handle: string; bio: string; avatar_url: string | null; streak_start: string | null; links: { x?: string; linkedin?: string; youtube?: string; instagram?: string; newsletter?: string } };
export const DEFAULT_ME: Me = { name: "Your name", handle: "you", bio: "", avatar_url: null, streak_start: null, links: {} };

export const getMe = () => getSetting<Me>("me", DEFAULT_ME).then((m) => ({ ...DEFAULT_ME, ...m }));
export const saveMe = (m: Me) => setSetting("me", m);

export async function getProfile(): Promise<BrandProfile> {
  const sql = await db();
  const rows = await sql`select profile from profile_versions order by id desc limit 1`;
  return rows.length ? { ...EMPTY_PROFILE, ...(rows[0].profile as BrandProfile) } : EMPTY_PROFILE;
}

export async function saveProfile(profile: BrandProfile, source: string) {
  const sql = await db();
  await sql`insert into profile_versions (profile, source) values (${JSON.stringify(profile)}::jsonb, ${source})`;
}

export async function profileVersionCount() {
  const sql = await db();
  const rows = await sql`select count(*)::int as n from profile_versions`;
  return rows[0].n as number;
}

export async function listCaptures(opts: { week?: string; kind?: string; status?: string; limit?: number } = {}) {
  const sql = await db();
  const rows = await sql`
    select * from captures
    where (${opts.week ?? null}::text is null or week_key = ${opts.week ?? null})
      and (${opts.kind ?? null}::text is null or kind = ${opts.kind ?? null})
      and (${opts.status ?? null}::text is null or status = ${opts.status ?? null})
      and status <> 'archived'
    order by created_at desc
    limit ${opts.limit ?? 200}`;
  return rows as Capture[];
}

export async function getCapture(id: string) {
  const sql = await db();
  const rows = await sql`select * from captures where id = ${id}`;
  return (rows[0] as Capture) ?? null;
}

export async function insertCapture(c: Partial<Capture> & { kind: Capture["kind"] }) {
  const sql = await db();
  const rows = await sql`
    insert into captures (kind, week_key, image_url, audio_url, transcript, body, prompt, why, tags, pillar, analysis)
    values (${c.kind}, ${c.week_key ?? weekKey()}, ${c.image_url ?? null}, ${c.audio_url ?? null}, ${c.transcript ?? null},
            ${c.body ?? null}, ${c.prompt ?? null}, ${c.why ?? null}, ${c.tags ?? []}, ${c.pillar ?? null},
            ${c.analysis ? JSON.stringify(c.analysis) : null}::jsonb)
    returning *`;
  return rows[0] as Capture;
}

export async function updateCapture(id: string, patch: Partial<Pick<Capture, "why" | "thoughts" | "tags" | "pillar" | "status" | "starred" | "analysis" | "body">>) {
  const sql = await db();
  const cur = await getCapture(id);
  if (!cur) return null;
  const n = { ...cur, ...patch };
  const rows = await sql`
    update captures set why = ${n.why}, thoughts = ${n.thoughts}, tags = ${n.tags}, pillar = ${n.pillar},
      status = ${n.status}, starred = ${n.starred}, body = ${n.body},
      analysis = ${n.analysis ? JSON.stringify(n.analysis) : null}::jsonb
    where id = ${id} returning *`;
  return rows[0] as Capture;
}

export async function deleteCapture(id: string) {
  const sql = await db();
  await sql`delete from captures where id = ${id}`;
}

/** A compact text version of captures for prompts. */
export function captureText(c: Capture) {
  const a = c.analysis as (Partial<ScreenshotAnalysis & MemoResult>) | null;
  const lines = [`[${c.id}] ${c.kind.toUpperCase()} · ${c.created_at.toString().slice(0, 10)} · pillar: ${c.pillar ?? "unsorted"}`];
  if (c.kind === "screenshot") {
    if (a?.source) lines.push(`From: ${a.source}`);
    if (a?.extracted_text) lines.push(`Text: ${a.extracted_text.slice(0, 600)}`);
    if (a?.key_idea) lines.push(`Key idea: ${a.key_idea}`);
  } else {
    if (c.prompt) lines.push(`Prompt: ${c.prompt}`);
    lines.push(`Said: ${(c.transcript ?? c.body ?? "").slice(0, 2000)}`);
  }
  if (c.why) lines.push(`Their why: ${c.why}`);
  if (c.thoughts) lines.push(`Their thoughts: ${c.thoughts}`);
  if (c.tags?.length) lines.push(`Tags: ${c.tags.join(", ")}`);
  return lines.join("\n");
}

export async function recentMaterial(limit = 12) {
  const caps = await listCaptures({ limit });
  return caps.map(captureText).join("\n\n");
}

// ---------- Issues ----------
export async function getIssue(week: string): Promise<Issue> {
  const sql = await db();
  const rows = await sql`select * from issues where week_key = ${week}`;
  const brief = await getSetting<WeeklyBrief | null>(`brief:${week}`, null);
  return rows.length ? { ...(rows[0] as Issue), brief } : { week_key: week, main_idea: null, newsletter: null, pieces: null, scheduled: null, originals: null, brief };
}

export async function saveIssue(week: string, patch: Partial<Omit<Issue, "week_key" | "brief">>) {
  const sql = await db();
  const cur = await getIssue(week);
  const n = { ...cur, ...patch };
  await sql`
    insert into issues (week_key, main_idea, newsletter, pieces, scheduled, originals, updated_at)
    values (${week}, ${n.main_idea}, ${n.newsletter ? JSON.stringify(n.newsletter) : null}::jsonb,
            ${n.pieces ? JSON.stringify(n.pieces) : null}::jsonb, ${n.scheduled ? JSON.stringify(n.scheduled) : null}::jsonb,
            ${n.originals ? JSON.stringify(n.originals) : null}::jsonb, now())
    on conflict (week_key) do update set main_idea = excluded.main_idea, newsletter = excluded.newsletter,
      pieces = excluded.pieces, scheduled = excluded.scheduled, originals = excluded.originals, updated_at = now()`;
  return getIssue(week);
}

export async function listIssues() {
  const sql = await db();
  return (await sql`select * from issues order by week_key desc`) as Issue[];
}

export function newsletterMarkdown(n: Newsletter) {
  return NEWSLETTER.sections.map((s) => `## ${s.name}\n\n${n[s.key]}`).join("\n\n");
}

// ---------- Streak ----------
export const STREAK_LENGTH = 60;

export async function streakState() {
  const me = await getMe();
  const sql = await db();
  const rows = await sql`select to_char(day, 'YYYY-MM-DD') as day from streak_days where done`;
  const done = new Set(rows.map((r) => r.day as string));
  const t = today();
  const start = me.streak_start;
  const dayNum = start ? daysBetween(start, t) + 1 : 0;
  let current = 0;
  for (let d = done.has(t) ? t : addDays(t, -1); done.has(d); d = addDays(d, -1)) current++;
  const inWindow = start ? [...done].filter((d) => d >= start && daysBetween(start, d) < STREAK_LENGTH).length : done.size;
  return { start, dayNum, today: t, doneToday: done.has(t), done: [...done].sort(), current, completed: inWindow };
}

export async function setStreakDay(day: string, done: boolean) {
  const sql = await db();
  if (done) await sql`insert into streak_days (day, done) values (${day}, true) on conflict (day) do update set done = true`;
  else await sql`delete from streak_days where day = ${day}`;
}

// ---------- Evergreen buffer ----------
export async function listEvergreen() {
  const sql = await db();
  return (await sql`select * from evergreen order by used, id desc`) as { id: number; body: string; used: boolean }[];
}

// ---------- Markdown → HTML (for Beehiiv) ----------
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function inline(s: string) {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>")
    .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
}
export function markdownToHtml(md: string) {
  return md
    .split(/\n{2,}/)
    .map((block) => {
      const b = block.trim();
      if (!b) return "";
      const h = b.match(/^(#{1,3})\s+(.*)$/);
      if (h) return `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
      if (b.split("\n").every((l) => /^\s*[-*]\s+/.test(l))) return `<ul>${b.split("\n").map((l) => `<li>${inline(l.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`;
      if (b.split("\n").every((l) => /^\s*\d+\.\s+/.test(l))) return `<ol>${b.split("\n").map((l) => `<li>${inline(l.replace(/^\s*\d+\.\s+/, ""))}</li>`).join("")}</ol>`;
      if (b.startsWith(">")) return `<blockquote>${inline(b.replace(/^>\s?/gm, ""))}</blockquote>`;
      return `<p>${inline(b).replace(/\n/g, "<br>")}</p>`;
    })
    .join("\n");
}
