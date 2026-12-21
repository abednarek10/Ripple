import { after } from "next/server";
import { getIssue, saveIssue, type Issue } from "@/lib/data";
import { ok, route } from "@/lib/http";
import { diffFields, learn, recordFeedback } from "@/lib/learning";

type Ctx = { params: Promise<{ week: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => ok(await getIssue((await params).week)));

export const PUT = route(async (req: Request, { params }: Ctx) => {
  const { week } = await params;
  const patch = (await req.json()) as Partial<Issue>;
  const allowed: Partial<Issue> = {};
  for (const k of ["main_idea", "newsletter", "pieces"] as const) if (k in patch) (allowed as Record<string, unknown>)[k] = patch[k];

  // Learn from your edits: compare with what Ripple last learned from, then move that baseline forward.
  const cur = await getIssue(week);
  const originals = { ...(cur.originals ?? {}) };
  const evidence: string[] = [];
  for (const key of ["newsletter", "pieces"] as const) {
    const edited = allowed[key], base = originals[key];
    if (!edited || !base) continue;
    const pairs = diffFields(base as Record<string, unknown>, edited as Record<string, unknown>);
    if (!pairs.length) continue;
    for (const p of pairs) {
      await recordFeedback({ target_type: `${key}_${p.field}`, target_id: week, original: p.before, edited: p.after });
      evidence.push(`In the ${key === "newsletter" ? "newsletter" : "social posts"} (${p.field}), you wrote:\n"""\n${p.before.slice(0, 2500)}\n"""\nThey changed it to:\n"""\n${p.after.slice(0, 2500)}\n"""`);
    }
    (originals as Record<string, unknown>)[key] = edited;
  }
  const saved = await saveIssue(week, { ...allowed, originals });
  if (evidence.length) after(() => learn(evidence.join("\n\n"), `edit:${week}`));
  return ok({ ...saved, learning: evidence.length > 0 });
});
