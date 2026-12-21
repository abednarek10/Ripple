import { after } from "next/server";
import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";
import { learn, listLessons, recordFeedback, track } from "@/lib/learning";

const KINDS = ["voice", "preference", "avoid", "habit", "goal"];

export const GET = route(async () => ok(await listLessons(true)));

// { text, kind } adds a lesson in your own words. { tell } is free text Ripple interprets into lessons.
export const POST = route(async (req: Request) => {
  const b = (await req.json()) as { text?: string; kind?: string; tell?: string };
  const sql = await db();
  if (b.text?.trim()) {
    await sql`insert into lessons (text, kind, source, weight) values (${b.text.trim().slice(0, 300)}, ${KINDS.includes(b.kind ?? "") ? b.kind! : "preference"}, 'you', 3)`;
    await track("taught", {});
    return ok(await listLessons(true));
  }
  if (b.tell?.trim()) {
    await track("taught", {});
    const upd = await learn(`They told you directly: "${b.tell.trim().slice(0, 2000)}"`, "you");
    return ok({ lessons: await listLessons(true), noticed: upd?.noticed ?? "" });
  }
  return fail("Nothing to add");
});

export const PATCH = route(async (req: Request) => {
  const b = (await req.json()) as { id?: number; text?: string; active?: boolean };
  if (!b.id) return fail("Missing id");
  const sql = await db();
  const [cur] = await sql`select * from lessons where id = ${b.id}`;
  if (!cur) return fail("Not found", 404);
  const text = b.text?.trim() || (cur.text as string);
  const active = b.active ?? (cur.active as boolean);
  await sql`update lessons set text = ${text}, active = ${active}, updated_at = now() where id = ${b.id}`;
  // Correcting or switching off a lesson is feedback too.
  if (text !== cur.text || active === false) {
    const fb = { target_type: "lesson", target_id: String(b.id), original: cur.text as string, edited: active ? text : null, reason: active ? "They rewrote this lesson" : "They said this lesson is wrong" };
    await recordFeedback(fb);
    if (text !== cur.text) after(() => learn(`They corrected one of your lessons about them. You had: "${cur.text}". They changed it to: "${text}".`, "lesson-edit"));
  }
  return ok(await listLessons(true));
});

export const DELETE = route(async (req: Request) => {
  const { id } = (await req.json()) as { id?: number };
  if (!id) return fail("Missing id");
  const sql = await db();
  await sql`delete from lessons where id = ${id}`;
  return ok(await listLessons(true));
});
