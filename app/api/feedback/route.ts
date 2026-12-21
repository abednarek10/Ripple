import { after } from "next/server";
import { fail, ok, route } from "@/lib/http";
import { feedbackEvidence, learn, recordFeedback, worthLearning } from "@/lib/learning";

// 👍/👎 (with an optional reason) on anything Ripple made.
export const POST = route(async (req: Request) => {
  const f = (await req.json()) as { target_type?: string; target_id?: string | null; rating?: number | null; reason?: string | null; original?: string | null; edited?: string | null };
  if (!f.target_type) return fail("Missing target");
  const clean = { target_type: f.target_type.slice(0, 60), target_id: f.target_id ?? null, rating: f.rating ? Math.sign(f.rating) : null, reason: f.reason?.slice(0, 1000) ?? null, original: f.original?.slice(0, 6000) ?? null, edited: f.edited?.slice(0, 6000) ?? null };
  await recordFeedback(clean);
  const willLearn = worthLearning(clean);
  if (willLearn) after(() => learn(feedbackEvidence(clean), `feedback:${clean.target_type}`));
  return ok({ ok: true, learning: willLearn });
});
