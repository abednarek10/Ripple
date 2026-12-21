import { cutPieces } from "@/lib/ai";
import { getPersona, track } from "@/lib/learning";
import { captureText, getIssue, listCaptures, newsletterMarkdown, saveIssue } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";

export const maxDuration = 300;

export const POST = route(async (_req: Request, { params }: { params: Promise<{ week: string }> }) => {
  const { week } = await params;
  const issue = await getIssue(week);
  if (!issue.newsletter) return fail("Write the newsletter first. Everything else is cut from it.");
  const shots = (await listCaptures({ week, kind: "screenshot" })).filter((c) => c.why || c.thoughts);
  const pieces = await cutPieces(await getPersona(true), newsletterMarkdown(issue.newsletter), shots.map(captureText).join("\n\n"));
  await track("draft_generated", { what: "pieces" });
  return ok(await saveIssue(week, { pieces, originals: { ...(issue.originals ?? {}), pieces } }));
});
