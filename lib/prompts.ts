import { dailyQuestion } from "./ai";
import { getPersona } from "./learning";
import { recentMaterial } from "./data";
import { db } from "./db";
import { chicagoNow, PROMPT_SLOTS, type Slot } from "./time";

const FALLBACK: Record<Slot, string> = {
  morning: "What's one thing you believe about business that most people around you don't?",
  midday: "What did you notice this morning that you can't stop thinking about?",
};

export type DailyPrompt = { day: string; slot: Slot; question: string; sent: boolean; answered_capture: string | null };

export async function getPrompt(day: string, slot: Slot) {
  const sql = await db();
  const rows = await sql`select to_char(day,'YYYY-MM-DD') as day, slot, question, sent, answered_capture from daily_prompts where day = ${day} and slot = ${slot}`;
  return (rows[0] as DailyPrompt) ?? null;
}

export async function ensurePrompt(day: string, slot: Slot) {
  const existing = await getPrompt(day, slot);
  if (existing) return existing;
  let question = FALLBACK[slot];
  try {
    const sql = await db();
    const past = await sql`select question from daily_prompts order by day desc limit 10`;
    const recent = (await recentMaterial(10)) + "\n\nRecent prompts (don't repeat):\n" + past.map((p) => `- ${p.question}`).join("\n");
    question = (await dailyQuestion(await getPersona(true), recent, slot)).question;
  } catch (e) {
    console.error("Prompt generation failed, using fallback", e);
  }
  const sql = await db();
  await sql`insert into daily_prompts (day, slot, question) values (${day}, ${slot}, ${question}) on conflict do nothing`;
  return (await getPrompt(day, slot))!;
}

/** The slots that have opened today (Chicago time), latest first. */
export function openSlots(now = chicagoNow()) {
  return PROMPT_SLOTS.filter((s) => now.hour >= s.hour).reverse();
}

export async function todaysPrompts() {
  const now = chicagoNow();
  const out: DailyPrompt[] = [];
  for (const s of PROMPT_SLOTS) {
    if (now.hour >= s.hour) out.push(await ensurePrompt(now.date, s.slot));
    else {
      const p = await getPrompt(now.date, s.slot);
      if (p) out.push(p);
    }
  }
  return out;
}
