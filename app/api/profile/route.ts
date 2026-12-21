import { updateProfile } from "@/lib/ai";
import { captureText, getProfile, listCaptures, saveProfile } from "@/lib/data";
import { ok, route } from "@/lib/http";
import { BrandProfileSchema } from "@/lib/profile";

export const maxDuration = 300;

export const GET = route(async () => ok(await getProfile()));

// Manual edits from the profile screen.
export const PUT = route(async (req: Request) => {
  const next = BrandProfileSchema.parse(await req.json());
  await saveProfile(next, "manual");
  return ok(next);
});

// Rebuild from the last 40 captures.
export const POST = route(async () => {
  const caps = await listCaptures({ limit: 40 });
  const next = await updateProfile(await getProfile(), caps.map(captureText).join("\n\n"));
  await saveProfile(next, "rebuild");
  return ok(next);
});
