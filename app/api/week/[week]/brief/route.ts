import { weeklyBrief } from "@/lib/ai";
import { captureText, getProfile, listCaptures } from "@/lib/data";
import { setSetting } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";

export const maxDuration = 300;

export const POST = route(async (_req: Request, { params }: { params: Promise<{ week: string }> }) => {
  const { week } = await params;
  const caps = await listCaptures({ week });
  if (!caps.length) return fail("Nothing captured this week yet.");
  const brief = await weeklyBrief(await getProfile(), caps.map(captureText).join("\n\n"));
  await setSetting(`brief:${week}`, brief);
  return ok(brief);
});
