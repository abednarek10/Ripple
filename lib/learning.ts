// The two-way loop. Ripple watches what you do, asks how it did, learns from your edits,
// and turns all of it into lessons, suggestions and coaching.
import { coachLetter, extractLessons, makeSuggestions, type CoachLetter, type Lesson, type LessonUpdate, type Persona } from "./ai";
import { marketSummary } from "./radar/market";
import { getProfile, recentMaterial, streakState } from "./data";
import { db } from "./db";
import { pillarName } from "./playbook";
import { addDays, chicagoNow, today, weekKey } from "./time";

// ---------- Events ----------
export async function track(type: string, data: Record<string, unknown> = {}) {
  try {
    const sql = await db();
    await sql`insert into events (type, data) values (${type}, ${JSON.stringify({ ...data, hour: chicagoNow().hour })}::jsonb)`;
  } catch (e) {
    console.error("track failed", e);
  }
}

// ---------- Lessons ----------
export type LessonRow = Lesson & { source: string | null; active: boolean; created_at: string; updated_at: string };

export async function listLessons(includeRetired = false) {
  const sql = await db();
  const rows = includeRetired
    ? await sql`select * from lessons order by active desc, weight desc, updated_at desc`
    : await sql`select * from lessons where active order by weight desc, updated_at desc`;
  return rows as LessonRow[];
}

export async function getPersona(withBehavior = false, withMarket = true): Promise<Persona> {
  const [profile, lessons, behavior, market] = await Promise.all([
    getProfile(), listLessons(),
    withBehavior ? behaviorSummary() : Promise.resolve(undefined),
    withMarket ? marketSummary() : Promise.resolve(undefined),
  ]);
  return { profile, lessons: lessons.slice(0, 40).map((l) => ({ id: l.id, text: l.text, kind: l.kind, weight: l.weight })), behavior, market };
}

/** Apply a lesson update from Claude. Only touches lessons Claude was actually shown. */
export async function applyLessonUpdate(me: Persona, upd: LessonUpdate, source: string) {
  const sql = await db();
  const known = new Set(me.lessons.map((l) => l.id));
  for (const a of upd.add) {
    const text = a.text.trim();
    if (!text) continue;
    // An exact repeat of an active lesson reinforces it instead of duplicating it.
    const dup = await sql`update lessons set weight = weight + 1, updated_at = now() where active and lower(text) = lower(${text}) returning id`;
    if (!dup.length) await sql`insert into lessons (text, kind, source) values (${text}, ${a.kind}, ${source})`;
  }
  for (const id of upd.reinforce) if (known.has(id)) await sql`update lessons set weight = weight + 1, updated_at = now() where id = ${id}`;
  for (const id of upd.retire) if (known.has(id)) await sql`update lessons set active = false, updated_at = now() where id = ${id}`;
  if (upd.noticed) await track("learned", { noticed: upd.noticed, source, added: upd.add.length });
}

/** Ask Claude what the evidence teaches, then apply it. Returns what Ripple noticed, for showing back to you. */
export async function learn(evidence: string, source: string) {
  try {
    const me = await getPersona(false, false);
    const upd = await extractLessons(me, evidence);
    await applyLessonUpdate(me, upd, source);
    return upd;
  } catch (e) {
    console.error("learn failed", e);
    return null;
  }
}

// ---------- Feedback ----------
export async function recordFeedback(f: { target_type: string; target_id?: string | null; rating?: number | null; reason?: string | null; original?: string | null; edited?: string | null }) {
  const sql = await db();
  await sql`insert into feedback (target_type, target_id, rating, reason, original, edited)
            values (${f.target_type}, ${f.target_id ?? null}, ${f.rating ?? null}, ${f.reason ?? null}, ${f.original ?? null}, ${f.edited ?? null})`;
  await track("feedback", { target_type: f.target_type, rating: f.rating ?? null });
}

/** Whether a piece of feedback is worth a learning pass (a reason, a thumbs-down, or a real edit). */
export function worthLearning(f: { rating?: number | null; reason?: string | null; original?: string | null; edited?: string | null }) {
  if (f.reason?.trim()) return true;
  if (f.rating !== undefined && f.rating !== null && f.rating < 0) return true;
  if (f.original && f.edited) return editDistanceRatio(f.original, f.edited) > 0.08;
  return false;
}

export function feedbackEvidence(f: { target_type: string; rating?: number | null; reason?: string | null; original?: string | null; edited?: string | null }) {
  const lines = [`They responded to your ${f.target_type.replace(/_/g, " ")}.`];
  if (f.rating) lines.push(`Rating: ${f.rating > 0 ? "👍 liked it" : "👎 didn't like it"}`);
  if (f.reason) lines.push(`Their reason: ${f.reason}`);
  if (f.original && f.edited) lines.push(`What you wrote:\n"""\n${f.original.slice(0, 3000)}\n"""\nWhat they changed it to:\n"""\n${f.edited.slice(0, 3000)}\n"""`);
  else if (f.original) lines.push(`What you wrote:\n"""\n${f.original.slice(0, 2000)}\n"""`);
  return lines.join("\n");
}

/** Rough share of words changed between two texts (0 = identical, 1 = rewritten). */
export function editDistanceRatio(a: string, b: string) {
  const wa = a.split(/\s+/).filter(Boolean), wb = b.split(/\s+/).filter(Boolean);
  if (!wa.length && !wb.length) return 0;
  const count = (ws: string[]) => ws.reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map<string, number>());
  const ca = count(wa), cb = count(wb);
  let same = 0;
  for (const [w, n] of ca) same += Math.min(n, cb.get(w) ?? 0);
  return 1 - (2 * same) / (wa.length + wb.length);
}

/**
 * Learn from the edits you made to an AI draft. `baseline` is what Ripple last learned from
 * (initially its own draft), so saving the same edits twice doesn't teach it twice.
 */
export function diffFields(baseline: Record<string, unknown>, edited: Record<string, unknown>) {
  const pairs: { field: string; before: string; after: string }[] = [];
  const flat = (v: unknown) => (Array.isArray(v) ? v.join("\n---\n") : typeof v === "object" && v ? JSON.stringify(v) : String(v ?? ""));
  for (const k of Object.keys(edited)) {
    const before = flat(baseline[k]), after = flat(edited[k]);
    if (before && after && before !== after && editDistanceRatio(before, after) > 0.05) pairs.push({ field: k, before, after });
  }
  return pairs;
}

// ---------- Behavior ----------
/** A plain-language summary of how they've been working, for Ripple to reason about. */
export async function behaviorSummary() {
  const sql = await db();
  const since = addDays(today(), -14);
  const [caps, pillars, prompts, events, sugg, streak, edits, challenge] = await Promise.all([
    sql`select kind, to_char(created_at at time zone 'America/Chicago','YYYY-MM-DD') as day, extract(hour from created_at at time zone 'America/Chicago')::int as hour, (why is not null or thoughts is not null) as reacted from captures where created_at > now() - interval '14 days'`,
    sql`select pillar, count(*)::int as n from captures where created_at > now() - interval '28 days' group by pillar`,
    sql`select count(*)::int as total, count(answered_capture)::int as answered from daily_prompts where day >= ${since}`,
    sql`select type, count(*)::int as n from events where created_at > now() - interval '14 days' group by type`,
    sql`select status, count(*)::int as n from suggestions where created_at > now() - interval '28 days' group by status`,
    streakState(),
    sql`select count(*)::int as n from feedback where edited is not null and created_at > now() - interval '28 days'`,
    sql`select title, body, status from suggestions where kind = 'stretch' order by id desc limit 1`,
  ]);
  const byKind = (k: string) => caps.filter((c) => c.kind === k).length;
  const hours = caps.filter((c) => c.kind !== "screenshot").map((c) => c.hour as number);
  const avgHour = hours.length ? Math.round(hours.reduce((a, b) => a + b, 0) / hours.length) : null;
  const activeDays = new Set(caps.map((c) => c.day)).size;
  const shots = caps.filter((c) => c.kind === "screenshot");
  const pillarLine = pillars.map((p) => `${pillarName(p.pillar as string)} ${p.n}`).join(", ") || "none yet";
  const neglected = ["ledger", "experiment", "rabbit_hole", "personal"].filter((k) => !pillars.some((p) => p.pillar === k)).map(pillarName);
  const ev = Object.fromEntries(events.map((e) => [e.type, e.n]));
  const sg = Object.fromEntries(sugg.map((s) => [s.status, s.n]));
  return [
    `Last 14 days: ${byKind("voice")} voice memos, ${byKind("note")} notes, ${byKind("screenshot")} screenshots (${shots.filter((s) => s.reacted).length} with a why), active on ${activeDays} of 14 days.`,
    avgHour !== null ? `They usually capture around ${avgHour}:00 Central.` : "",
    `Memo prompts answered: ${prompts[0].answered} of ${prompts[0].total}.`,
    `Pillars, last 4 weeks: ${pillarLine}.${neglected.length ? ` Neglected: ${neglected.join(", ")}.` : ""}`,
    streak.start ? `Streak: day ${streak.dayNum} of 60, ${streak.completed} posted, current run ${streak.current}${streak.doneToday ? ", posted today" : ", not posted yet today"}.` : "Streak not started.",
    `Suggestions, last 4 weeks: ${sg.accepted ?? 0} accepted, ${sg.done ?? 0} done, ${sg.dismissed ?? 0} dismissed, ${sg.new ?? 0} unanswered.`,
    `Drafts they edited by hand, last 4 weeks: ${edits[0].n}. Critiques requested: ${ev.critique ?? 0}. Posts opened in X from Ripple: ${ev.post_clicked ?? 0}.`,
    challenge[0] ? `Current challenge (${challenge[0].status}): ${challenge[0].title} — ${challenge[0].body}` : "",
  ].filter(Boolean).join("\n");
}

// ---------- Suggestions ----------
export type SuggestionRow = { id: number; kind: string; title: string; body: string; action_url: string | null; status: string; response: string | null; created_at: string };

export async function listSuggestions(status?: string, limit = 30) {
  const sql = await db();
  const rows = status
    ? await sql`select * from suggestions where status = ${status} order by id desc limit ${limit}`
    : await sql`select * from suggestions order by id desc limit ${limit}`;
  return rows as SuggestionRow[];
}

const actionFor = (kind: string) => (kind === "prompt" ? "/capture?mode=voice" : kind === "idea" ? "/capture?mode=note" : null);

/** Generate today's suggestions unless there are already some from today. */
export async function ensureDailySuggestions(force = false) {
  const sql = await db();
  if (!force) {
    const existing = await sql`select count(*)::int as n from suggestions where (created_at at time zone 'America/Chicago')::date = ${today()}::date and kind <> 'stretch'`;
    if (existing[0].n > 0) return [];
  }
  const past = await sql`select kind, title, status, response from suggestions order by id desc limit 25`;
  const history = past.map((s) => `- [${s.kind}] ${s.title} → ${s.status}${s.response ? ` ("${s.response}")` : ""}`).join("\n");
  const { suggestions } = await makeSuggestions(await getPersona(true), await recentMaterial(12), history);
  for (const s of suggestions) {
    await sql`insert into suggestions (kind, title, body, action_url) values (${s.kind}, ${s.title}, ${s.body + (s.why ? `\n\nWhy now: ${s.why}` : "")}, ${actionFor(s.kind)})`;
  }
  return suggestions;
}

export async function respondToSuggestion(id: number, status: "accepted" | "dismissed" | "done" | "new", response?: string | null) {
  const sql = await db();
  const rows = await sql`update suggestions set status = ${status}, response = ${response ?? null}, responded_at = now() where id = ${id} returning *`;
  const s = rows[0] as SuggestionRow | undefined;
  if (s) await track("suggestion_" + status, { id, kind: s.kind });
  return s;
}

// ---------- Weekly coach letter ----------
export async function getCoachLetters(limit = 8) {
  const sql = await db();
  return (await sql`select week_key, letter, created_at from coach_letters order by week_key desc limit ${limit}`) as { week_key: string; letter: CoachLetter; created_at: string }[];
}

export async function writeCoachLetter(week = weekKey()) {
  const sql = await db();
  const prev = await sql`select letter from coach_letters where week_key < ${week} order by week_key desc limit 1`;
  const lastScores = prev[0] ? (prev[0].letter as CoachLetter).skills.map((s) => `${s.skill}: ${s.score}`).join(", ") : "";
  const learned = await sql`select text, kind from lessons where created_at > now() - interval '7 days' and active`;
  const fb = await sql`select target_type, rating, reason from feedback where created_at > now() - interval '7 days' and (reason is not null or rating is not null) order by id desc limit 20`;
  const weekText = [
    `Their material this week:\n${await recentMaterial(25)}`,
    learned.length ? `Lessons you picked up this week:\n${learned.map((l) => `- [${l.kind}] ${l.text}`).join("\n")}` : "",
    fb.length ? `Their feedback to you this week:\n${fb.map((f) => `- ${f.target_type}: ${f.rating ? (f.rating > 0 ? "👍" : "👎") : ""} ${f.reason ?? ""}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
  const letter = await coachLetter(await getPersona(true), weekText, lastScores);
  await sql`insert into coach_letters (week_key, letter) values (${week}, ${JSON.stringify(letter)}::jsonb)
            on conflict (week_key) do update set letter = excluded.letter, created_at = now()`;
  // The challenge becomes a live suggestion you can accept or push back on.
  await sql`update suggestions set status = 'dismissed', response = 'Replaced by next week''s challenge' where kind = 'stretch' and status in ('new','accepted')`;
  await sql`insert into suggestions (kind, title, body) values ('stretch', ${letter.challenge.title}, ${letter.challenge.body})`;
  return letter;
}
