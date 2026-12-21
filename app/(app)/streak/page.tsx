import { db } from "@/lib/db";
import { getMe, listEvergreen, streakState } from "@/lib/data";
import type { Review } from "@/lib/ai";
import { StreakClient } from "./StreakClient";

export default async function StreakPage() {
  const sql = await db();
  const [streak, me, evergreen, reviews] = await Promise.all([
    streakState(),
    getMe(),
    listEvergreen(),
    sql`select checkpoint, data from reviews order by checkpoint`,
  ]);
  return (
    <StreakClient
      streak={streak}
      me={me}
      evergreen={evergreen}
      reviews={Object.fromEntries(reviews.map((r) => [r.checkpoint as number, r.data as { notes: string; review: Review }]))}
    />
  );
}
