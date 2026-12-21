import { getIssue, markdownToHtml, newsletterMarkdown, saveIssue } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";
import { createBeehiivDraft } from "@/lib/integrations/beehiiv";
import { createTypefullyDraft } from "@/lib/integrations/typefully";

export const maxDuration = 120;

export const POST = route(async (req: Request, { params }: { params: Promise<{ week: string }> }) => {
  const { week } = await params;
  const { target } = (await req.json()) as { target: "typefully" | "beehiiv" };
  const issue = await getIssue(week);
  const scheduled = { ...(issue.scheduled ?? {}) };

  if (target === "typefully") {
    const p = issue.pieces;
    if (!p) return fail("Cut the newsletter into pieces first.");
    // The thread plus each standalone tweet go into Typefully's next free slots, one per day.
    const drafts = [p.x_thread, ...p.x_singles.map((t) => [t]), [p.x_question], [p.x_reaction]].filter((d) => d.length && d[0]);
    const created = [];
    for (const tweets of drafts) created.push(await createTypefullyDraft({ tweets, schedule: "next-free-slot" }));
    scheduled.typefully = { at: new Date().toISOString(), count: created.length };
  } else if (target === "beehiiv") {
    const n = issue.newsletter;
    if (!n) return fail("Write the newsletter first.");
    const res = await createBeehiivDraft({ title: n.subject, subtitle: n.preview, html: markdownToHtml(newsletterMarkdown(n)) });
    scheduled.beehiiv = { at: new Date().toISOString(), id: res.data?.id ?? null, url: res.data?.web_url ?? null };
  } else return fail("Unknown target");

  return ok(await saveIssue(week, { scheduled }));
});
