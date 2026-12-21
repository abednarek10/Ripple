import { safeEqual } from "@/lib/auth";
import { fail, ok, route } from "@/lib/http";
import { sendPush } from "@/lib/integrations/push";
import { scanRadar } from "@/lib/radar";

export const maxDuration = 300;

// Daily, before the morning prompt, so the day's suggestions use fresh signals.
export const GET = route(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(auth, secret)) return fail("Unauthorized", 401);
  const { report, sources } = await scanRadar();
  const hot = report.topics.find((t) => t.fit === "strong" && (t.momentum === "rising" || t.momentum === "peaking"));
  if (hot) await sendPush({ title: "Catching on: " + hot.topic, body: hot.angle, url: "/explore" }).catch(() => {});
  return ok({ sources, topics: report.topics.length });
});
