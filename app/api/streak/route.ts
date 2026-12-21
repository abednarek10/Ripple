import { setStreakDay, streakState } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";
import { track } from "@/lib/learning";

export const GET = route(async () => ok(await streakState()));

export const POST = route(async (req: Request) => {
  const { day, done } = (await req.json()) as { day?: string; done?: boolean };
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return fail("Bad date");
  await setStreakDay(day, done !== false);
  await track(done !== false ? "streak_marked" : "streak_unmarked", { day });
  return ok(await streakState());
});
