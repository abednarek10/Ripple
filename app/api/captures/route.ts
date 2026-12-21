import { after } from "next/server";
import { listCaptures } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";
import { ingestScreenshot, ingestText, learnFrom } from "@/lib/pipeline";

export const maxDuration = 300;

export const GET = route(async (req: Request) => {
  const u = new URL(req.url);
  return ok(await listCaptures({ week: u.searchParams.get("week") ?? undefined, kind: u.searchParams.get("kind") ?? undefined }));
});

export const POST = route(async (req: Request) => {
  const body = (await req.json()) as { kind: string; urls?: string[]; text?: string; prompt?: string | null; slot?: string | null };
  if (body.kind === "screenshot") {
    if (!body.urls?.length) return fail("No screenshots were uploaded.");
    const caps = await Promise.all(body.urls.map((u) => ingestScreenshot(u)));
    return ok(caps);
  }
  if (body.kind === "note") {
    if (!body.text?.trim()) return fail("Write something first.");
    const cap = await ingestText({ kind: "note", text: body.text.trim(), prompt: body.prompt ?? null, slot: body.slot });
    after(() => learnFrom(cap.id));
    return ok(cap);
  }
  return fail("Unknown capture type.");
});
