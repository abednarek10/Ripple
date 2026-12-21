// Typefully queues posts for X (and LinkedIn, if connected in Typefully).
// Uses Typefully's public drafts API. Threads are split with four newlines.
const ENDPOINT = "https://api.typefully.com/v1/drafts/";

export function typefullyConfigured() {
  return !!process.env.TYPEFULLY_API_KEY;
}

export async function createTypefullyDraft(opts: { tweets: string[]; schedule?: string | "next-free-slot" }) {
  const key = process.env.TYPEFULLY_API_KEY;
  if (!key) throw new Error("TYPEFULLY_API_KEY is not set.");
  const body: Record<string, unknown> = { content: opts.tweets.join("\n\n\n\n"), threadify: false, share: false };
  if (opts.schedule) body["schedule-date"] = opts.schedule;
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "X-API-KEY": `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Typefully said ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as { id?: number | string; share_url?: string };
}
