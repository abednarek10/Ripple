import { getCapture } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";
import { analyzeCapture } from "@/lib/pipeline";

export const maxDuration = 300;

export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const cap = await getCapture((await params).id);
  if (!cap) return fail("Not found", 404);
  return ok(await analyzeCapture(cap));
});
