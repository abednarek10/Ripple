import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";

export const POST = route(async (req: Request) => {
  const sub = (await req.json()) as { endpoint?: string };
  if (!sub?.endpoint) return fail("Invalid subscription");
  const sql = await db();
  await sql`insert into push_subscriptions (endpoint, sub) values (${sub.endpoint}, ${JSON.stringify(sub)}::jsonb)
            on conflict (endpoint) do update set sub = excluded.sub`;
  return ok();
});
