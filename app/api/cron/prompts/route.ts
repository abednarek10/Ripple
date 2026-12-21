import { safeEqual } from "@/lib/auth";
import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";
import { sendPush } from "@/lib/integrations/push";
import { ensurePrompt } from "@/lib/prompts";
import { chicagoNow, PROMPT_SLOTS } from "@/lib/time";

export const maxDuration = 120;

// Vercel Cron calls this at 12, 13, 17 and 18 UTC so 7 AM and 12 PM Chicago are covered in both CST and CDT.
// Each slot is sent at most once a day.
export const GET = route(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(auth, secret)) return fail("Unauthorized", 401);

  const now = chicagoNow();
  const due = PROMPT_SLOTS.filter((s) => now.hour >= s.hour && now.hour < s.hour + 3);
  const sql = await db();
  const sent: string[] = [];
  for (const s of due) {
    const p = await ensurePrompt(now.date, s.slot);
    if (p.sent) continue;
    await sendPush({ title: s.slot === "morning" ? "Morning memo ☀️" : "Midday memo", body: p.question, url: `/capture?mode=voice&slot=${s.slot}` });
    await sql`update daily_prompts set sent = true where day = ${now.date} and slot = ${s.slot}`;
    sent.push(s.slot);
  }
  return ok({ chicago: now, sent });
});
