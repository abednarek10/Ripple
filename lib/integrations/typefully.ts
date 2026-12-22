// Typefully queues posts for X and LinkedIn. Uses Typefully API v2 (v1 keys don't work with v2).
// Create a key in Typefully: Settings → API. Each draft belongs to a "social set" (your connected accounts);
// Ripple finds yours automatically, or set TYPEFULLY_SOCIAL_SET_ID if you have more than one.
const API = "https://api.typefully.com/v2";

export function typefullyConfigured() {
  return !!process.env.TYPEFULLY_API_KEY;
}

async function tf<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = process.env.TYPEFULLY_API_KEY;
  if (!key) throw new Error("TYPEFULLY_API_KEY is not set.");
  const res = await fetch(API + path, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    if (res.status === 401) throw new Error("Typefully rejected the API key. Make sure it's a current key from Typefully → Settings → API (older v1 keys don't work).");
    throw new Error(`Typefully said ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

type SocialSet = { id: string | number; username: string; name: string };
let _socialSet: string | null = null;

export async function socialSetId() {
  if (process.env.TYPEFULLY_SOCIAL_SET_ID) return process.env.TYPEFULLY_SOCIAL_SET_ID.trim();
  if (_socialSet) return _socialSet;
  const { results } = await tf<{ results: SocialSet[] }>("/social-sets?limit=50");
  if (!results.length) throw new Error("No accounts are connected in Typefully yet. Connect your X account in Typefully first.");
  if (results.length > 1)
    throw new Error(`You have ${results.length} account sets in Typefully. Set TYPEFULLY_SOCIAL_SET_ID in Vercel to one of: ${results.map((s) => `${s.id} (@${s.username})`).join(", ")}.`);
  _socialSet = String(results[0].id);
  return _socialSet;
}

export type TypefullyDraft = { id: string | number; status: string; scheduled_date: string | null; share_url: string | null; private_url: string | null };

/**
 * Queue a post. `when`: "next-free-slot" puts it in your Typefully queue to publish automatically;
 * "draft" just saves it in Typefully for you to review.
 */
export async function createTypefullyDraft(opts: { platform?: "x" | "linkedin"; posts: string[]; when?: "next-free-slot" | "draft"; title?: string }) {
  const platform = opts.platform ?? "x";
  const body: Record<string, unknown> = {
    platforms: { [platform]: { enabled: true, posts: opts.posts.filter((t) => t.trim()).map((text) => ({ text })) } },
  };
  if ((opts.when ?? "next-free-slot") === "next-free-slot") body.publish_at = "next-free-slot";
  if (opts.title) body.draft_title = opts.title.slice(0, 120);
  return tf<TypefullyDraft>(`/social-sets/${await socialSetId()}/drafts`, { method: "POST", body: JSON.stringify(body) });
}
