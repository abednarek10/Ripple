import { after } from "next/server";
import { deleteCapture, getCapture, updateCapture, type Capture } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";
import { track } from "@/lib/learning";
import { learnFrom } from "@/lib/pipeline";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const cap = await getCapture((await params).id);
  return cap ? ok(cap) : fail("Not found", 404);
});

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const patch = (await req.json()) as Partial<Capture>;
  const allowed: Partial<Capture> = {};
  for (const k of ["why", "thoughts", "tags", "pillar", "status", "starred"] as const) if (k in patch) (allowed as Record<string, unknown>)[k] = patch[k];
  const cap = await updateCapture(id, allowed);
  if (!cap) return fail("Not found", 404);
  if ("why" in patch || "thoughts" in patch) {
    await track("reacted", { kind: cap.kind });
    after(() => learnFrom(id));
  }
  // Moving a capture to a different pillar than Ripple guessed teaches it how you sort things.
  const guessed = (cap.analysis as { pillar?: string } | null)?.pillar;
  if (patch.pillar && guessed && patch.pillar !== guessed) await track("repillared", { from: guessed, to: patch.pillar });
  return ok(cap);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const cap = await getCapture((await params).id);
  await deleteCapture((await params).id);
  if (cap) await track("deleted_capture", { kind: cap.kind, reacted: !!(cap.why || cap.thoughts) });
  return ok();
});
