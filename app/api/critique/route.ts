import { critique } from "@/lib/ai";
import { fail, ok, route } from "@/lib/http";
import { getPersona, track } from "@/lib/learning";

export const maxDuration = 300;

export const POST = route(async (req: Request) => {
  const { kind, text } = (await req.json()) as { kind?: string; text?: string };
  if (!text?.trim()) return fail("Nothing to critique yet.");
  const result = await critique(await getPersona(), (kind ?? "draft").slice(0, 40), text.slice(0, 12000));
  await track("critique", { kind: kind ?? "draft", verdict: result.verdict });
  return ok(result);
});
