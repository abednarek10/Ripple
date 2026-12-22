// The radar: watches public signals, tracks how your own posts perform, and feeds both back
// into Ripple's lessons, format library and suggestions. Outside performance + your performance + your feedback
// = the recursive loop.
import { synthesizeRadar, webScan, type RadarReport } from "../ai";
import { getProfile } from "../data";
import { db, getSetting, setSetting } from "../db";
import { applyLessonUpdate, getPersona, track } from "../learning";
import { formatStats } from "./market";
import {
  beehiivEnabled, beehiivMine, hackerNews, rawPerformance, xEnabled, xMine, xSearch, xWatchlist, youtubeEnabled, youtubeMine, youtubeSearch,
  type MyPost, type Signal,
} from "./sources";

export type RadarSettings = { topics: string[]; watch_x: string[]; my_x: string; my_youtube_channel: string; web_scan: boolean; frequency: "weekly" | "daily" };
const DEFAULTS: RadarSettings = { topics: [], watch_x: [], my_x: "", my_youtube_channel: "", web_scan: true, frequency: "weekly" };
const FALLBACK_TOPICS = ["business models", "creator economy", "building in public", "self-experiments", "startup strategy"];

export async function getRadarSettings(): Promise<RadarSettings> {
  return { ...DEFAULTS, ...(await getSetting<Partial<RadarSettings>>("radar", {})) };
}

export async function saveRadarSettings(patch: Partial<RadarSettings>) {
  const clean = (xs?: string[]) => (xs ?? []).map((x) => x.trim()).filter(Boolean).slice(0, 25);
  const next = { ...(await getRadarSettings()), ...patch };
  next.topics = clean(next.topics);
  next.watch_x = clean(next.watch_x).map((h) => h.replace(/^@/, ""));
  next.my_x = next.my_x.trim().replace(/^@/, "");
  next.my_youtube_channel = next.my_youtube_channel.trim();
  if (next.frequency !== "daily") next.frequency = "weekly";
  await setSetting("radar", next);
  return next;
}

async function topicsFor(s: RadarSettings) {
  if (s.topics.length) return s.topics;
  const p = await getProfile();
  return p.themes.length ? p.themes : FALLBACK_TOPICS;
}

export function sourceStatus(s: RadarSettings) {
  return {
    web: s.web_scan ? "on" : "off",
    x: xEnabled() ? "on" : "needs X_BEARER_TOKEN",
    youtube: youtubeEnabled() ? "on" : "needs YOUTUBE_API_KEY",
    hackernews: "on",
    beehiiv: beehiivEnabled() ? "on" : "needs BEEHIIV_API_KEY",
    linkedin: "manual (no public API)",
    instagram: "manual (no public API)",
  };
}

// ---------------------------------------------------------------- signals
async function saveSignals(signals: Signal[]) {
  const sql = await db();
  for (const s of signals)
    await sql`insert into signals (platform, source, external_id, url, author, text, metrics, score, query, posted_at)
              values (${s.platform}, ${s.source}, ${s.external_id}, ${s.url}, ${s.author}, ${s.text.slice(0, 2000)}, ${JSON.stringify(s.metrics)}::jsonb, ${s.score}, ${s.query ?? null}, ${s.posted_at ?? null})
              on conflict (platform, external_id) do update set metrics = excluded.metrics, score = excluded.score`;
}

/** You spotted something taking off. Your eye counts as a strong signal. */
export async function addManualSignal(input: { platform: string; url?: string; text: string; note?: string; metrics?: Record<string, number> }) {
  const sql = await db();
  const id = input.url?.trim() || `you-${Date.now()}`;
  const rows = await sql`insert into signals (platform, source, external_id, url, text, metrics, score, note)
            values (${input.platform}, 'you', ${id}, ${input.url?.trim() || null}, ${input.text.slice(0, 4000)}, ${JSON.stringify(input.metrics ?? {})}::jsonb, 5, ${input.note ?? null})
            on conflict (platform, external_id) do update set text = excluded.text, note = excluded.note, metrics = excluded.metrics, created_at = now()
            returning *`;
  await track("signal_added", { platform: input.platform });
  return rows[0];
}

export async function recentSignals(days = 7, limit = 40) {
  const sql = await db();
  return await sql`select * from signals where created_at > now() - make_interval(days => ${days}::int) order by (source = 'you') desc, score desc limit ${limit}`;
}

// ---------------------------------------------------------------- your posts
/** Re-score every post against your median on its platform over your last 60 posts there. */
async function rescore() {
  const sql = await db();
  const rows = await sql`select id, platform, metrics from my_posts order by posted_at desc limit 400`;
  const byPlatform = new Map<string, { id: number; raw: number }[]>();
  for (const r of rows) {
    const list = byPlatform.get(r.platform as string) ?? [];
    list.push({ id: r.id as number, raw: rawPerformance(r.platform as string, r.metrics as Record<string, number>) });
    byPlatform.set(r.platform as string, list);
  }
  for (const list of byPlatform.values()) {
    const sorted = list.slice(0, 60).map((x) => x.raw).sort((a, b) => a - b);
    const med = sorted[Math.floor(sorted.length / 2)] || 1;
    for (const p of list) await sql`update my_posts set score = ${Math.round((p.raw / med) * 100) / 100} where id = ${p.id}`;
  }
}

async function savePosts(posts: MyPost[]) {
  const sql = await db();
  for (const p of posts)
    await sql`insert into my_posts (platform, external_id, url, text, metrics, posted_at, source)
              values (${p.platform}, ${p.external_id}, ${p.url}, ${p.text}, ${JSON.stringify(p.metrics)}::jsonb, ${p.posted_at}, ${p.source})
              on conflict (platform, external_id) do update set metrics = excluded.metrics, text = excluded.text`;
}

export async function logPost(input: { platform: string; url?: string; text: string; metrics: Record<string, number>; posted_at?: string; format?: string; pillar?: string }) {
  const sql = await db();
  const ext = input.url?.trim() || `manual-${Date.now()}`;
  await sql`insert into my_posts (platform, external_id, url, text, metrics, posted_at, format, pillar, source)
            values (${input.platform}, ${ext}, ${input.url?.trim() || null}, ${input.text}, ${JSON.stringify(input.metrics)}::jsonb, ${input.posted_at || new Date().toISOString()}, ${input.format || null}, ${input.pillar || null}, 'manual')
            on conflict (platform, external_id) do update set metrics = excluded.metrics, text = excluded.text, format = coalesce(excluded.format, my_posts.format)`;
  await rescore();
  await track("post_logged", { platform: input.platform });
}

export async function updatePost(id: number, patch: { metrics?: Record<string, number>; format?: string | null }) {
  const sql = await db();
  if (patch.metrics) await sql`update my_posts set metrics = ${JSON.stringify(patch.metrics)}::jsonb where id = ${id}`;
  if (patch.format !== undefined) await sql`update my_posts set format = ${patch.format} where id = ${id}`;
  await rescore();
}

export async function listMyPosts(limit = 40) {
  const sql = await db();
  return await sql`select * from my_posts order by posted_at desc limit ${limit}`;
}

/** Pull your latest numbers from every connected platform. */
export async function syncMyPosts() {
  const s = await getRadarSettings();
  const status: Record<string, string> = {};
  const jobs: [string, () => Promise<MyPost[]>][] = [];
  if (xEnabled() && s.my_x) jobs.push(["x", () => xMine(s.my_x)]);
  if (youtubeEnabled() && s.my_youtube_channel) jobs.push(["youtube", () => youtubeMine(s.my_youtube_channel)]);
  if (beehiivEnabled()) jobs.push(["newsletter", beehiivMine]);
  await Promise.all(jobs.map(async ([name, fn]) => {
    try {
      const posts = await fn();
      await savePosts(posts);
      status[name] = `synced ${posts.length}`;
    } catch (e) {
      status[name] = `error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200);
    }
  }));
  await rescore();
  return status;
}

// ---------------------------------------------------------------- the scan
const fmtMetrics = (m: Record<string, number>) => Object.entries(m).map(([k, v]) => `${k} ${v}`).join(", ");

/** Scan public signals, sync your numbers, synthesize, and learn. Takes 1–3 minutes. */
export async function scanRadar() {
  const settings = await getRadarSettings();
  const topics = await topicsFor(settings);
  const me = await getPersona(false, false);
  const sources: Record<string, string> = {};

  const collect = async (name: string, on: boolean, fn: () => Promise<Signal[]>) => {
    if (!on) return;
    try {
      const got = await fn();
      await saveSignals(got);
      sources[name] = `${got.length} signals`;
    } catch (e) {
      sources[name] = `error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200);
    }
  };

  // Everything that talks to the outside world runs in parallel.
  let research = "";
  const [, , , , , mine] = await Promise.all([
    collect("x", xEnabled(), () => xSearch(topics)),
    collect("x_watchlist", xEnabled() && settings.watch_x.length > 0, () => xWatchlist(settings.watch_x)),
    collect("youtube", youtubeEnabled(), () => youtubeSearch(topics)),
    collect("hackernews", true, () => hackerNews(topics)),
    (async () => {
      if (!settings.web_scan) return;
      try {
        research = await webScan(me, topics, settings.watch_x.map((h) => "@" + h));
        sources.web = research ? "ok" : "no findings";
      } catch (e) {
        sources.web = `error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200);
      }
    })(),
    syncMyPosts(),
  ]);
  for (const [k, v] of Object.entries(mine)) sources[`mine_${k}`] = v;

  const sql = await db();
  const signals = await recentSignals(7, 45);
  const signalText = signals.map((s) =>
    `- [${s.platform}${s.source === "you" ? ", flagged by them" : ""} score ${s.score}] ${s.author ?? ""} ${String(s.text).replace(/\s+/g, " ").slice(0, 400)} (${fmtMetrics(s.metrics as Record<string, number>)}) ${s.url ?? ""}${s.note ? ` — their note: ${s.note}` : ""}`).join("\n");
  const posts = await sql`select id, platform, text, metrics, score, format, posted_at from my_posts order by posted_at desc limit 30`;
  const postText = posts.map((p) =>
    `- #${p.id} [${p.platform}, ${new Date(p.posted_at as string).toDateString()}, ratio ${p.score ?? "?"}${p.format ? `, format: ${p.format}` : ""}] ${String(p.text).replace(/\s+/g, " ").slice(0, 300)} (${fmtMetrics(p.metrics as Record<string, number>)})`).join("\n");
  const library = await formatStats();
  const formatText = library.map((f) => `- ${f.name} [${f.platform}, ${f.momentum}${f.my_uses ? `, they used it ${f.my_uses}× at ${f.my_avg}× median` : ", untested by them"}]`).join("\n");

  if (!signalText && !research && !postText) throw new Error("No signals came in. Check the Sources tab: turn on the web scan or add an API key.");

  const report = await synthesizeRadar(me, { signals: signalText, research, myPosts: postText, formats: formatText });
  const saved = await sql`insert into trend_reports (report, sources) values (${JSON.stringify(report)}::jsonb, ${JSON.stringify(sources)}::jsonb) returning id, created_at`;
  await applyRadar(me, report);
  await track("radar_scanned", { sources, topics: report.topics.length, formats: report.formats.length });
  return { id: saved[0].id as number, report, sources };
}

export async function applyRadar(me: Awaited<ReturnType<typeof getPersona>>, report: RadarReport) {
  const sql = await db();
  // Grow the format library.
  for (const f of report.formats)
    await sql`insert into formats (name, platform, template, why, example_url, momentum)
              values (${f.name}, ${f.platform}, ${f.template}, ${f.why}, ${f.example_url || null}, ${f.momentum})
              on conflict (lower(name)) do update set template = excluded.template, why = excluded.why, momentum = excluded.momentum,
                example_url = coalesce(excluded.example_url, formats.example_url), evidence = formats.evidence + 1, updated_at = now()`;
  await sql`update formats set momentum = 'fading' where updated_at < now() - interval '21 days' and momentum <> 'fading'`;
  // Tag your posts with the format they used, so the library learns what works for you.
  for (const p of report.my_results.posts)
    if (p.format && p.format !== "other") await sql`update my_posts set format = coalesce(format, ${p.format}) where id = ${p.id}`;
  // Lessons from your results and from durable outside patterns.
  await applyLessonUpdate(me, report.learning, "radar");
  // Opportunities become suggestions you can act on or push back on.
  await sql`update suggestions set status = 'dismissed', response = 'Replaced by a fresher radar scan' where kind = 'trend' and status = 'new'`;
  for (const o of report.opportunities)
    await sql`insert into suggestions (kind, title, body, action_url)
              values ('trend', ${o.title}, ${`${o.draft}\n\nWhy now: ${o.why_now} (${o.format}, ${o.platform})`}, ${o.platform === "x" ? null : "/explore"})`;
}
