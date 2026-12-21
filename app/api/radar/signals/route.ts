import { fail, ok, route } from "@/lib/http";
import { addManualSignal } from "@/lib/radar";

const PLATFORMS = ["x", "linkedin", "youtube", "instagram", "newsletter", "web"];

export const POST = route(async (req: Request) => {
  const b = (await req.json()) as { platform?: string; url?: string; text?: string; note?: string; metrics?: Record<string, number> };
  if (!b.platform || !PLATFORMS.includes(b.platform)) return fail("Pick a platform.");
  if (!b.text?.trim() && !b.url?.trim()) return fail("Paste the post or its link.");
  return ok(await addManualSignal({ platform: b.platform, url: b.url, text: b.text?.trim() || b.url!.trim(), note: b.note, metrics: b.metrics }));
});
