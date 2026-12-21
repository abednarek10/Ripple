import { draftNewsletter } from "@/lib/ai";
import { getPersona, track } from "@/lib/learning";
import { captureText, getIssue, listCaptures, saveIssue } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";

export const maxDuration = 300;

export const POST = route(async (req: Request, { params }: { params: Promise<{ week: string }> }) => {
  const { week } = await params;
  const { mainIdea, notes } = (await req.json()) as { mainIdea?: string; notes?: string };
  if (!mainIdea?.trim()) return fail("Pick this week's main idea first.");
  const caps = await listCaptures({ week });
  // Starred captures first: those are the ones they marked as material for the issue.
  caps.sort((a, b) => Number(b.starred) - Number(a.starred));
  const newsletter = await draftNewsletter(await getPersona(true), mainIdea, caps.map(captureText).join("\n\n"), notes ?? "");
  const cur = await getIssue(week);
  await track("draft_generated", { what: "newsletter" });
  return ok(await saveIssue(week, { main_idea: mainIdea, newsletter, originals: { ...(cur.originals ?? {}), newsletter } }));
});
