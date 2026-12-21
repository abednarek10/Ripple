import { fail, ok, route } from "@/lib/http";
import { listMyPosts, logPost, updatePost } from "@/lib/radar";

const PLATFORMS = ["x", "linkedin", "youtube", "instagram", "newsletter"];
const nums = (m: unknown) =>
  Object.fromEntries(Object.entries((m ?? {}) as Record<string, unknown>).map(([k, v]) => [k, Number(v)]).filter(([, v]) => Number.isFinite(v as number))) as Record<string, number>;

export const POST = route(async (req: Request) => {
  const b = (await req.json()) as { platform?: string; url?: string; text?: string; metrics?: Record<string, unknown>; posted_at?: string; format?: string };
  if (!b.platform || !PLATFORMS.includes(b.platform)) return fail("Pick a platform.");
  if (!b.text?.trim()) return fail("Paste what you posted.");
  await logPost({ platform: b.platform, url: b.url, text: b.text.trim(), metrics: nums(b.metrics), posted_at: b.posted_at, format: b.format });
  return ok(await listMyPosts());
});

export const PATCH = route(async (req: Request) => {
  const b = (await req.json()) as { id?: number; metrics?: Record<string, unknown>; format?: string | null };
  if (!b.id) return fail("Missing id");
  await updatePost(b.id, { metrics: b.metrics ? nums(b.metrics) : undefined, format: b.format });
  return ok(await listMyPosts());
});
