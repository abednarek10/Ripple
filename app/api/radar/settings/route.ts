import { ok, route } from "@/lib/http";
import { saveRadarSettings, sourceStatus, type RadarSettings } from "@/lib/radar";

export const PUT = route(async (req: Request) => {
  const settings = await saveRadarSettings((await req.json()) as Partial<RadarSettings>);
  return ok({ settings, status: sourceStatus(settings) });
});
