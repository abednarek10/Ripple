import { after } from "next/server";
import { fail, ok, route } from "@/lib/http";
import { ensureDailySuggestions, learn, listSuggestions, respondToSuggestion } from "@/lib/learning";

export const maxDuration = 300;

export const GET = route(async (req: Request) => ok(await listSuggestions(new URL(req.url).searchParams.get("status") ?? undefined)));

// { refresh: true } asks Ripple for fresh suggestions now.
export const POST = route(async (req: Request) => {
  const b = (await req.json().catch(() => ({}))) as { refresh?: boolean };
  await ensureDailySuggestions(!!b.refresh);
  return ok(await listSuggestions("new"));
});

// Accept, dismiss (with an optional reason), or mark done.
export const PATCH = route(async (req: Request) => {
  const b = (await req.json()) as { id?: number; status?: "accepted" | "dismissed" | "done" | "new"; response?: string };
  if (!b.id || !b.status) return fail("Missing id or status");
  const s = await respondToSuggestion(b.id, b.status, b.response?.slice(0, 1000));
  if (!s) return fail("Not found", 404);
  if (b.response?.trim()) after(() => learn(`You suggested (${s.kind}) "${s.title}": ${s.body}\nThey ${b.status} it and said: "${b.response}"`, `suggestion:${s.id}`));
  return ok(s);
});
