import { getMe, saveMe, type Me } from "@/lib/data";
import { ok, route } from "@/lib/http";

export const GET = route(async () => ok(await getMe()));
export const PUT = route(async (req: Request) => {
  const patch = (await req.json()) as Partial<Me>;
  const me = { ...(await getMe()), ...patch };
  await saveMe(me);
  return ok(me);
});
