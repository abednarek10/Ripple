import { getIssue, saveIssue, type Issue } from "@/lib/data";
import { ok, route } from "@/lib/http";

type Ctx = { params: Promise<{ week: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => ok(await getIssue((await params).week)));

export const PUT = route(async (req: Request, { params }: Ctx) => {
  const patch = (await req.json()) as Partial<Issue>;
  const allowed: Partial<Issue> = {};
  for (const k of ["main_idea", "newsletter", "pieces"] as const) if (k in patch) (allowed as Record<string, unknown>)[k] = patch[k];
  return ok(await saveIssue((await params).week, allowed));
});
