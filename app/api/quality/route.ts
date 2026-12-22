import { clearQualityCache, QUALITY_MODES, type Quality } from "@/lib/ai";
import { getSetting, setSetting } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";
import { track } from "@/lib/learning";

export const GET = route(async () => ok({ quality: await getSetting<string>("quality", "budget") }));

export const PUT = route(async (req: Request) => {
  const { quality } = (await req.json()) as { quality?: string };
  if (!quality || !(quality in QUALITY_MODES)) return fail("Pick budget, balanced or best.");
  await setSetting("quality", quality as Quality);
  clearQualityCache();
  await track("quality_changed", { quality });
  return ok({ quality });
});
