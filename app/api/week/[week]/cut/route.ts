import { cutPieces } from "@/lib/ai";
import { captureText, getIssue, getProfile, listCaptures, newsletterMarkdown, saveIssue } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";

export const maxDuration = 300;

export const POST = route(async (_req: Request, { params }: { params: Promise<{ week: string }> }) => {
  const { week } = await params;
  const issue = await getIssue(week);
  if (!issue.newsletter) return fail("Write the newsletter first. Everything else is cut from it.");
  const shots = (await listCaptures({ week, kind: "screenshot" })).filter((c) => c.why || c.thoughts);
  const pieces = await cutPieces(await getProfile(), newsletterMarkdown(issue.newsletter), shots.map(captureText).join("\n\n"));
  return ok(await saveIssue(week, { pieces }));
});
