import { after } from "next/server";
import { deleteCapture, getCapture, updateCapture, type Capture } from "@/lib/data";
import { fail, ok, route } from "@/lib/http";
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
  if ("why" in patch || "thoughts" in patch) after(() => learnFrom(id));
  return ok(cap);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await deleteCapture((await params).id);
  return ok();
});
