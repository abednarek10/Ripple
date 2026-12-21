import webpush from "web-push";
import { db } from "../db";

let configured = false;
function setup() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:ripple@example.com", pub, priv);
  configured = true;
  return true;
}

export async function sendPush(payload: { title: string; body: string; url: string }) {
  if (!setup()) return { sent: 0, reason: "VAPID keys are not set" };
  const sql = await db();
  const subs = await sql`select endpoint, sub from push_subscriptions`;
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(s.sub as webpush.PushSubscription, JSON.stringify(payload));
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sql`delete from push_subscriptions where endpoint = ${s.endpoint}`;
    }
  }
  return { sent };
}
