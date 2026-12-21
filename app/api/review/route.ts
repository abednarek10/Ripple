import { checkpointReview } from "@/lib/ai";
import { getPersona } from "@/lib/learning";
import { listIssues, recentMaterial, streakState } from "@/lib/data";
import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";
import { REVIEW_DAYS } from "@/lib/playbook";

export const maxDuration = 300;

export const GET = route(async () => {
  const sql = await db();
  return ok(await sql`select checkpoint, data, created_at from reviews order by checkpoint`);
});

export const POST = route(async (req: Request) => {
  const { checkpoint, notes } = (await req.json()) as { checkpoint: number; notes: string };
  if (!REVIEW_DAYS.includes(checkpoint)) return fail("Unknown checkpoint");
  const streak = await streakState();
  const issues = (await listIssues()).slice(0, 8).map((i) => `${i.week_key}: ${i.main_idea ?? "(no main idea)"}`).join("\n");
  const context = `Streak: ${streak.completed} of ${checkpoint} days posted, current run ${streak.current}.\n\nTheir notes on what got engagement:\n${notes}\n\nRecent issues:\n${issues}\n\nRecent material:\n${await recentMaterial(15)}`;
  const review = await checkpointReview(await getPersona(true), checkpoint, context);
  const sql = await db();
  const data = { notes, review };
  await sql`insert into reviews (checkpoint, data) values (${checkpoint}, ${JSON.stringify(data)}::jsonb)
            on conflict (checkpoint) do update set data = excluded.data, created_at = now()`;
  return ok({ checkpoint, data });
});
