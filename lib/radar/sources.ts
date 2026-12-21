// Public signal sources. Each one is optional: it runs only when its key is set,
// and a failure in one never stops the others.

export type Signal = {
  platform: "x" | "youtube" | "hackernews" | "linkedin" | "instagram" | "newsletter" | "web";
  source: string;
  external_id: string;
  url: string | null;
  author: string | null;
  text: string;
  metrics: Record<string, number>;
  /** How far this post outran what you'd expect. ~1 = normal; higher = outlier. */
  score: number;
  query?: string;
  posted_at?: string | null;
};

export type MyPost = {
  platform: "x" | "youtube" | "newsletter" | "linkedin" | "instagram";
  external_id: string;
  url: string | null;
  text: string;
  metrics: Record<string, number>;
  posted_at: string;
  source: string;
};

const DAY = 86_400_000;

async function getJSON<T>(url: string, init: RequestInit = {}, label = "request"): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// ---------------------------------------------------------------- X
// Needs an X API bearer token with read access (X's paid tiers). Without it, X is covered by the web scan instead.
type XMetrics = { like_count: number; retweet_count: number; reply_count: number; quote_count: number; bookmark_count?: number; impression_count?: number };
type XTweet = { id: string; text: string; author_id: string; created_at: string; public_metrics: XMetrics };
type XUser = { id: string; username: string; public_metrics?: { followers_count: number } };

const X_API = "https://api.x.com/2";
const xHeaders = () => ({ Authorization: `Bearer ${process.env.X_BEARER_TOKEN}` });
export const xEnabled = () => !!process.env.X_BEARER_TOKEN;

const engagement = (m: XMetrics) => m.like_count + 2 * m.retweet_count + 3 * m.quote_count + m.reply_count + (m.bookmark_count ?? 0);
const xMetrics = (m: XMetrics) => ({
  likes: m.like_count, reposts: m.retweet_count, replies: m.reply_count, quotes: m.quote_count,
  ...(m.bookmark_count != null ? { bookmarks: m.bookmark_count } : {}),
  ...(m.impression_count != null ? { views: m.impression_count } : {}),
});

/** Recent posts on your topics that are outperforming the size of the account that wrote them. */
export async function xSearch(topics: string[]): Promise<Signal[]> {
  const out: Signal[] = [];
  for (const topic of topics.slice(0, 6)) {
    const q = `(${topic}) -is:retweet -is:reply lang:en`;
    const url = `${X_API}/tweets/search/recent?query=${encodeURIComponent(q)}&max_results=100&sort_order=relevancy&tweet.fields=public_metrics,created_at,author_id&expansions=author_id&user.fields=username,public_metrics`;
    const j = await getJSON<{ data?: XTweet[]; includes?: { users?: XUser[] } }>(url, { headers: xHeaders() }, "X search");
    const users = new Map((j.includes?.users ?? []).map((u) => [u.id, u]));
    const scored = (j.data ?? []).map((t) => {
      const u = users.get(t.author_id);
      const followers = u?.public_metrics?.followers_count ?? 0;
      const eng = engagement(t.public_metrics);
      return { t, u, eng, followers, score: eng / Math.sqrt(followers + 1000) };
    }).filter((x) => x.eng >= 25).sort((a, b) => b.score - a.score).slice(0, 12);
    for (const { t, u, followers, score } of scored)
      out.push({
        platform: "x", source: "x_search", external_id: t.id, url: `https://x.com/${u?.username ?? "i"}/status/${t.id}`,
        author: u ? `@${u.username}` : null, text: t.text, metrics: { ...xMetrics(t.public_metrics), followers },
        score: Math.round(score * 100) / 100, query: topic, posted_at: t.created_at,
      });
  }
  return out;
}

async function xUserIds(handles: string[]) {
  const names = handles.map((h) => h.replace(/^@/, "").trim()).filter(Boolean).slice(0, 100);
  if (!names.length) return [];
  const j = await getJSON<{ data?: XUser[] }>(`${X_API}/users/by?usernames=${names.join(",")}&user.fields=public_metrics`, { headers: xHeaders() }, "X users");
  return j.data ?? [];
}

async function xTimeline(user: XUser, max = 30) {
  const j = await getJSON<{ data?: XTweet[] }>(
    `${X_API}/users/${user.id}/tweets?max_results=${Math.max(5, Math.min(100, max))}&exclude=retweets,replies&tweet.fields=public_metrics,created_at`,
    { headers: xHeaders() }, `X timeline @${user.username}`,
  );
  return j.data ?? [];
}

/** Posts from accounts you watch that beat that account's own median by 2× or more. */
export async function xWatchlist(handles: string[]): Promise<Signal[]> {
  const out: Signal[] = [];
  for (const u of (await xUserIds(handles)).slice(0, 15)) {
    const tweets = await xTimeline(u, 30);
    const med = median(tweets.map((t) => engagement(t.public_metrics))) || 1;
    for (const t of tweets) {
      const ratio = engagement(t.public_metrics) / med;
      if (ratio < 2 || Date.now() - Date.parse(t.created_at) > 14 * DAY) continue;
      out.push({
        platform: "x", source: "x_watch", external_id: t.id, url: `https://x.com/${u.username}/status/${t.id}`, author: `@${u.username}`,
        text: t.text, metrics: { ...xMetrics(t.public_metrics), x_their_median: Math.round(ratio * 10) / 10 }, score: Math.round(ratio * 100) / 100, posted_at: t.created_at,
      });
    }
  }
  return out;
}

export async function xMine(handle: string): Promise<MyPost[]> {
  const [u] = await xUserIds([handle]);
  if (!u) throw new Error(`X account @${handle} not found`);
  return (await xTimeline(u, 50)).map((t) => ({
    platform: "x", external_id: t.id, url: `https://x.com/${u.username}/status/${t.id}`, text: t.text,
    metrics: xMetrics(t.public_metrics), posted_at: t.created_at, source: "x_api",
  }));
}

// ---------------------------------------------------------------- YouTube
// Free YouTube Data API key. Each search costs 100 of the 10,000 daily quota units.
const YT = "https://www.googleapis.com/youtube/v3";
export const youtubeEnabled = () => !!process.env.YOUTUBE_API_KEY;
type YTVideo = { id: string; snippet: { title: string; channelTitle: string; channelId: string; publishedAt: string; description?: string }; statistics: { viewCount?: string; likeCount?: string; commentCount?: string } };

async function ytVideos(ids: string[]) {
  if (!ids.length) return [];
  const j = await getJSON<{ items: YTVideo[] }>(`${YT}/videos?part=snippet,statistics&id=${ids.join(",")}&key=${process.env.YOUTUBE_API_KEY}`, {}, "YouTube videos");
  return j.items;
}

/** Videos from the last week on your topics with the most views relative to the channel's size. */
export async function youtubeSearch(topics: string[]): Promise<Signal[]> {
  const out: Signal[] = [];
  const after = new Date(Date.now() - 10 * DAY).toISOString();
  for (const topic of topics.slice(0, 4)) {
    const s = await getJSON<{ items: { id: { videoId: string } }[] }>(
      `${YT}/search?part=id&type=video&order=viewCount&maxResults=15&relevanceLanguage=en&publishedAfter=${after}&q=${encodeURIComponent(topic)}&key=${process.env.YOUTUBE_API_KEY}`, {}, "YouTube search",
    );
    const vids = await ytVideos(s.items.map((i) => i.id.videoId));
    const chIds = [...new Set(vids.map((v) => v.snippet.channelId))];
    const ch = chIds.length
      ? await getJSON<{ items: { id: string; statistics: { subscriberCount?: string } }[] }>(`${YT}/channels?part=statistics&id=${chIds.join(",")}&key=${process.env.YOUTUBE_API_KEY}`, {}, "YouTube channels")
      : { items: [] };
    const subs = new Map(ch.items.map((c) => [c.id, Number(c.statistics.subscriberCount ?? 0)]));
    for (const v of vids) {
      const views = Number(v.statistics.viewCount ?? 0);
      const sub = subs.get(v.snippet.channelId) ?? 0;
      const days = Math.max(1, (Date.now() - Date.parse(v.snippet.publishedAt)) / DAY);
      const ratio = views / Math.max(sub, 1000);
      if (views < 5000) continue;
      out.push({
        platform: "youtube", source: "youtube_search", external_id: v.id, url: `https://www.youtube.com/watch?v=${v.id}`, author: v.snippet.channelTitle,
        text: v.snippet.title, metrics: { views, likes: Number(v.statistics.likeCount ?? 0), comments: Number(v.statistics.commentCount ?? 0), subscribers: sub, views_per_day: Math.round(views / days) },
        score: Math.round(ratio * 100) / 100, query: topic, posted_at: v.snippet.publishedAt,
      });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 20);
}

export async function youtubeMine(channelId: string): Promise<MyPost[]> {
  const s = await getJSON<{ items: { id: { videoId?: string } }[] }>(
    `${YT}/search?part=id&type=video&order=date&maxResults=15&channelId=${encodeURIComponent(channelId)}&key=${process.env.YOUTUBE_API_KEY}`, {}, "YouTube my videos",
  );
  const vids = await ytVideos(s.items.map((i) => i.id.videoId).filter((x): x is string => !!x));
  return vids.map((v) => ({
    platform: "youtube", external_id: v.id, url: `https://www.youtube.com/watch?v=${v.id}`, text: v.snippet.title,
    metrics: { views: Number(v.statistics.viewCount ?? 0), likes: Number(v.statistics.likeCount ?? 0), comments: Number(v.statistics.commentCount ?? 0) },
    posted_at: v.snippet.publishedAt, source: "youtube_api",
  }));
}

// ---------------------------------------------------------------- Hacker News (free, no key)
// A good early-warning system for business and tech discourse before it reaches X.
export async function hackerNews(topics: string[]): Promise<Signal[]> {
  const out: Signal[] = [];
  const since = Math.floor((Date.now() - 7 * DAY) / 1000);
  for (const topic of topics.slice(0, 5)) {
    const j = await getJSON<{ hits: { objectID: string; title: string; url?: string; author: string; points: number; num_comments: number; created_at: string }[] }>(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(topic)}&tags=story&numericFilters=created_at_i>${since},points>40&hitsPerPage=8`, {}, "Hacker News",
    );
    for (const h of j.hits)
      out.push({
        platform: "hackernews", source: "hn", external_id: h.objectID, url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, author: h.author,
        text: h.title, metrics: { points: h.points, comments: h.num_comments }, score: Math.round(((h.points + 2 * h.num_comments) / 100) * 100) / 100, query: topic, posted_at: h.created_at,
      });
  }
  return out;
}

// ---------------------------------------------------------------- Beehiiv (your newsletter's own numbers)
export const beehiivEnabled = () => !!(process.env.BEEHIIV_API_KEY && process.env.BEEHIIV_PUBLICATION_ID);

type BeehiivPost = { id: string; title: string; subtitle?: string; web_url?: string; publish_date?: number; stats?: { email?: { recipients?: number; open_rate?: number; click_rate?: number; unique_opens?: number; unique_clicks?: number; unsubscribes?: number }; web?: { views?: number } } };

export async function beehiivMine(): Promise<MyPost[]> {
  const j = await getJSON<{ data: BeehiivPost[] }>(
    `https://api.beehiiv.com/v2/publications/${process.env.BEEHIIV_PUBLICATION_ID}/posts?expand[]=stats&status=confirmed&limit=10&order_by=publish_date&direction=desc`,
    { headers: { Authorization: `Bearer ${process.env.BEEHIIV_API_KEY}` } }, "Beehiiv posts",
  );
  return j.data.map((p) => {
    const e = p.stats?.email ?? {};
    const metrics: Record<string, number> = {};
    for (const [k, v] of Object.entries({ recipients: e.recipients, open_rate: e.open_rate, click_rate: e.click_rate, opens: e.unique_opens, clicks: e.unique_clicks, unsubscribes: e.unsubscribes, web_views: p.stats?.web?.views }))
      if (typeof v === "number") metrics[k] = v;
    return {
      platform: "newsletter", external_id: p.id, url: p.web_url ?? null, text: [p.title, p.subtitle].filter(Boolean).join(" — "),
      metrics, posted_at: new Date((p.publish_date ?? Date.now() / 1000) * 1000).toISOString(), source: "beehiiv",
    };
  });
}

// ---------------------------------------------------------------- scoring your own posts
/** One number per post: weighted engagement (or opens for the newsletter), comparable within a platform. */
export function rawPerformance(platform: string, m: Record<string, number>) {
  const n = (k: string) => m[k] ?? 0;
  if (platform === "newsletter") return n("open_rate") + 3 * n("click_rate");
  if (platform === "youtube") return n("views") + 20 * n("likes") + 50 * n("comments");
  // X, LinkedIn, Instagram: interactions matter more than impressions.
  return n("likes") + 2 * n("reposts") + 3 * n("quotes") + 2 * n("replies") + 2 * n("comments") + 3 * n("shares") + 2 * n("saves") + n("bookmarks") + n("views") / 200;
}
