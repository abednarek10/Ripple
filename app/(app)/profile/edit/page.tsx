import { getMe } from "@/lib/data";
import { getSetting } from "@/lib/db";
import { beehiivConfigured } from "@/lib/integrations/beehiiv";
import { typefullyConfigured } from "@/lib/integrations/typefully";
import { SettingsClient } from "./SettingsClient";

export default async function EditProfile() {
  const [me, quality] = await Promise.all([getMe(), getSetting<string>("quality", "budget")]);
  const status = {
    claude: !!process.env.ANTHROPIC_API_KEY,
    whisper: !!process.env.OPENAI_API_KEY,
    blob: !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID),
    push: !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
    cron: !!process.env.CRON_SECRET,
    shortcut: !!process.env.INGEST_TOKEN,
    typefully: typefullyConfigured(),
    beehiiv: beehiivConfigured(),
  };
  return <SettingsClient me={me} status={status} quality={quality} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />;
}
