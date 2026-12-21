import { ok, route } from "@/lib/http";
import { scanRadar } from "@/lib/radar";

export const maxDuration = 300;

export const POST = route(async () => ok(await scanRadar()));
