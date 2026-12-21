import { ok, route } from "@/lib/http";
import { listMyPosts, syncMyPosts } from "@/lib/radar";

export const maxDuration = 120;

export const POST = route(async () => ok({ status: await syncMyPosts(), posts: await listMyPosts() }));
