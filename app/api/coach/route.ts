import { ok, route } from "@/lib/http";
import { getCoachLetters, writeCoachLetter } from "@/lib/learning";

export const maxDuration = 300;

export const GET = route(async () => ok(await getCoachLetters()));
export const POST = route(async () => ok(await writeCoachLetter()));
