// Beehiiv: creates the weekly issue as a draft. Beehiiv only opens its "create post" API on some plans;
// when it refuses, the app falls back to copy-and-paste.
export function beehiivConfigured() {
  return !!(process.env.BEEHIIV_API_KEY && process.env.BEEHIIV_PUBLICATION_ID);
}

export async function createBeehiivDraft(opts: { title: string; subtitle: string; html: string }) {
  const key = process.env.BEEHIIV_API_KEY, pub = process.env.BEEHIIV_PUBLICATION_ID;
  if (!key || !pub) throw new Error("BEEHIIV_API_KEY and BEEHIIV_PUBLICATION_ID are not set.");
  const res = await fetch(`https://api.beehiiv.com/v2/publications/${pub}/posts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ title: opts.title, subtitle: opts.subtitle, body_content: opts.html, status: "draft" }),
  });
  if (!res.ok) throw new Error(`Beehiiv said ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as { data?: { id?: string; web_url?: string } };
}
