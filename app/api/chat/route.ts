import { chat } from "@/lib/ai";
import { after } from "next/server";
import { getPersona, learn } from "@/lib/learning";
import { recentMaterial } from "@/lib/data";
import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";

export const maxDuration = 300;

export const GET = route(async () => {
  const sql = await db();
  return ok(await sql`select id, role, content, created_at from messages order by id desc limit 100`.then((r) => r.reverse()));
});

export const POST = route(async (req: Request) => {
  const { message } = (await req.json()) as { message?: string };
  if (!message?.trim()) return fail("Say something first.");
  const sql = await db();
  await sql`insert into messages (role, content) values ('user', ${message.trim()})`;
  const history = (await sql`select role, content from messages order by id desc limit 30`).reverse() as { role: "user" | "assistant"; content: string }[];
  const reply = await chat(await getPersona(true), await recentMaterial(10), history);
  await sql`insert into messages (role, content) values ('assistant', ${reply})`;
  // Things you say in conversation ("I hate threads", "I want to sound less formal") become lessons.
  if (message.trim().length >= 40) after(() => learn(`In conversation they said: "${message.trim().slice(0, 2000)}"\nYou replied: "${reply.slice(0, 1500)}"\nOnly record something if they revealed a preference, belief, goal or habit.`, "chat"));
  return ok({ reply });
});

export const DELETE = route(async () => {
  const sql = await db();
  await sql`delete from messages`;
  return ok();
});
