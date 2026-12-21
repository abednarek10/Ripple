import { fail, ok, route } from "@/lib/http";
import { track } from "@/lib/learning";

const ALLOWED = new Set(["post_clicked", "copied", "linkedin_clicked", "opened_prompt"]);

// Small client-side signals (e.g. you opened a post in X) that help Ripple see what you actually use.
export const POST = route(async (req: Request) => {
  const { type, data } = (await req.json()) as { type?: string; data?: Record<string, unknown> };
  if (!type || !ALLOWED.has(type)) return fail("Unknown event");
  await track(type, data ?? {});
  return ok();
});
