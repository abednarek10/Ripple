import { evergreenTweets } from "@/lib/ai";
import { getPersona } from "@/lib/learning";
import { listEvergreen, recentMaterial } from "@/lib/data";
import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";

export const maxDuration = 300;

export const GET = route(async () => ok(await listEvergreen()));

// { generate: n } asks Claude for n more; { body } adds your own; { id, used } / { id, delete } update one.
export const POST = route(async (req: Request) => {
  const b = (await req.json()) as { generate?: number; body?: string; id?: number; used?: boolean; delete?: boolean };
  const sql = await db();
  if (b.generate) {
    const { tweets } = await evergreenTweets(await getPersona(true), await recentMaterial(20), Math.min(b.generate, 10));
    for (const t of tweets) await sql`insert into evergreen (body) values (${t})`;
  } else if (b.body?.trim()) {
    await sql`insert into evergreen (body) values (${b.body.trim()})`;
  } else if (b.id && b.delete) {
    await sql`delete from evergreen where id = ${b.id}`;
  } else if (b.id) {
    await sql`update evergreen set used = ${!!b.used} where id = ${b.id}`;
  } else return fail("Nothing to do");
  return ok(await listEvergreen());
});
