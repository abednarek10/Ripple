// A compact summary of the latest radar report and your format results, fed into every prompt.
import type { RadarReport } from "../ai";
import { db } from "../db";

export async function latestReport() {
  const sql = await db();
  const rows = await sql`select id, report, sources, created_at from trend_reports order by id desc limit 1`;
  return (rows[0] as { id: number; report: RadarReport; sources: Record<string, string>; created_at: string } | undefined) ?? null;
}

export type FormatRow = { id: number; name: string; platform: string; template: string; why: string | null; example_url: string | null; momentum: string; evidence: number; status: string; updated_at: string; my_uses: number; my_avg: number | null };

/** The format library, with how each format has performed for you (score 1.0 = your median). */
export async function formatStats() {
  const sql = await db();
  return (await sql`
    select f.*, count(p.id)::int as my_uses, round(avg(p.score)::numeric, 2)::float as my_avg
    from formats f left join my_posts p on lower(p.format) = lower(f.name)
    where f.status = 'active'
    group by f.id
    order by (f.momentum = 'rising') desc, coalesce(avg(p.score), 0) desc, f.evidence desc, f.updated_at desc`) as FormatRow[];
}

export async function marketSummary(): Promise<string | undefined> {
  try {
    const [r, formats] = await Promise.all([latestReport(), formatStats()]);
    if (!r && !formats.length) return undefined;
    const lines: string[] = [];
    if (r) {
      const rep = r.report;
      lines.push(`As of ${new Date(r.created_at).toDateString()}: ${rep.pulse}`);
      const topics = rep.topics.filter((t) => t.fit !== "skip");
      if (topics.length) lines.push("Conversations worth joining:\n" + topics.map((t) => `- ${t.topic} [${t.momentum}, ${t.platforms.join("/")}] their angle: ${t.angle}`).join("\n"));
      const skip = rep.topics.filter((t) => t.fit === "skip");
      if (skip.length) lines.push("Stay out of: " + skip.map((t) => `${t.topic} (${t.angle})`).join("; "));
      if (rep.hooks.length) lines.push("Hooks pulling attention now:\n" + rep.hooks.map((h) => `- ${h.pattern}`).join("\n"));
      if (rep.saturated.length) lines.push("Overdone right now: " + rep.saturated.join("; "));
      if (rep.my_results.what_works.length) lines.push("What works for their audience:\n" + rep.my_results.what_works.map((w) => `- ${w}`).join("\n"));
    }
    if (formats.length)
      lines.push("Format library (my_avg = their results vs their median; untested = never tried):\n" + formats.slice(0, 12).map((f) =>
        `- ${f.name} [${f.platform}, ${f.momentum}] ${f.my_uses ? `used ${f.my_uses}×, ${f.my_avg}× median` : "untested"}: ${f.template.replace(/\n+/g, " / ").slice(0, 220)}`).join("\n"));
    return lines.join("\n\n");
  } catch (e) {
    console.error("marketSummary failed", e);
    return undefined;
  }
}
