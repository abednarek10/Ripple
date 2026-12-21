import { ok, route } from "@/lib/http";
import { sendPush } from "@/lib/integrations/push";

export const POST = route(async () => ok(await sendPush({ title: "Ripple", body: "Notifications are on. See you at 7.", url: "/" })));
