import { fail, ok, route } from "@/lib/http";
import { getRadarSettings, listMyPosts, recentSignals, sourceStatus } from "@/lib/radar";
import { formatStats, latestReport } from "@/lib/radar/market";

export const GET = route(async () => {
  const settings = await getRadarSettings();
  const [report, signals, formats, posts] = await Promise.all([latestReport(), recentSignals(7, 40), formatStats(), listMyPosts(40)]);
  return ok({ report, signals, formats, posts, settings, status: sourceStatus(settings) });
});

export const POST = route(async () => fail("Use /api/radar/scan", 405));
