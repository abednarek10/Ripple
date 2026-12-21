import { ok, route } from "@/lib/http";
import { todaysPrompts } from "@/lib/prompts";

export const maxDuration = 120;
export const GET = route(async () => ok(await todaysPrompts()));
