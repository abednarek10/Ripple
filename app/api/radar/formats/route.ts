import { db } from "@/lib/db";
import { fail, ok, route } from "@/lib/http";
import { learn, recordFeedback } from "@/lib/learning";
import { formatStats } from "@/lib/radar/market";
import { after } from "next/server";

/** Retire a format ("not me") or bring it back. Retiring teaches Ripple why. */
export const PATCH = route(async (req: Request) => {
  const b = (await req.json()) as { id?: number; status?: "active" | "retired"; reason?: string };
  if (!b.id || !b.status) return fail("Missing id or status");
  const sql = await db();
  const rows = await sql`update formats set status = ${b.status}, updated_at = now() where id = ${b.id} returning name, template`;
  if (!rows[0]) return fail("Format not found", 404);
  if (b.status === "retired") {
    await recordFeedback({ target_type: "format", target_id: String(b.id), rating: -1, reason: b.reason ?? null, original: `${rows[0].name}: ${rows[0].template}` });
    after(() => learn(`They rejected the "${rows[0].name}" format (${rows[0].template}).${b.reason ? ` Their reason: ${b.reason}` : ""}`, "format"));
  }
  return ok(await formatStats());
});
