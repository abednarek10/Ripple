import { safeEqual } from "@/lib/auth";
import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";
import { sendPush } from "@/lib/integrations/push";
import { ensureDailySuggestions, getCoachLetters, writeCoachLetter } from "@/lib/learning";
import { ensurePrompt } from "@/lib/prompts";
import { weekKey } from "@/lib/time";
import { chicagoNow, PROMPT_SLOTS } from "@/lib/time";

export const maxDuration = 300;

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
  // Morning: fresh suggestions for the day. Sunday midday: the weekly coach letter.
  const extra: string[] = [];
  if (sent.includes("morning")) {
    try {
      if ((await ensureDailySuggestions()).length) extra.push("suggestions");
    } catch (e) {
      console.error("Suggestions failed", e);
    }
  }
  if (now.weekday === "Sun" && now.hour >= 12) {
    try {
      const letters = await getCoachLetters(1);
      if (letters[0]?.week_key !== weekKey(now.date)) {
        const letter = await writeCoachLetter(weekKey(now.date));
        await sendPush({ title: "Your week, from Ripple", body: letter.headline, url: "/activity?tab=coach" });
        extra.push("coach");
      }
    } catch (e) {
      console.error("Coach letter failed", e);
    }
  }
  return ok({ chicago: now, sent, extra });
});
