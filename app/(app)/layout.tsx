import { BottomNav } from "@/components/BottomNav";
import { getMe } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let avatar: string | null = null;
  try {
    avatar = (await getMe()).avatar_url;
  } catch {
    return <SetupNeeded />;
  }
  return (
    <>
      <main className="pb-20">{children}</main>
      <BottomNav avatar={avatar} />
    </>
  );
}

function SetupNeeded() {
  const missing = ["DATABASE_URL", "ANTHROPIC_API_KEY", "AUTH_SECRET", "APP_PASSCODE"].filter((k) => !process.env[k] && !(k === "DATABASE_URL" && process.env.POSTGRES_URL));
  return (
    <div className="p-6">
      <h1 className="mb-2 text-xl font-bold">Ripple needs a database</h1>
      <p className="mb-4 text-[14px] text-muted">Couldn&apos;t reach Postgres. In Vercel, open your project → Storage → connect a Neon Postgres database, then redeploy.</p>
      {missing.length > 0 && <p className="text-[14px]">Missing settings: <code>{missing.join(", ")}</code></p>}
    </div>
  );
}
