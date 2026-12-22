"use client";
import { ArrowUpRight, Flame, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Critique } from "@/components/Critique";
import { Feedback } from "@/components/Feedback";
import { PostLink } from "@/components/PostLink";
import { api, Button, Chip, CopyButton, ErrorNote } from "@/components/ui";
import type { RadarReport } from "@/lib/ai";
import type { RadarSettings } from "@/lib/radar";
import type { FormatRow } from "@/lib/radar/market";
import { timeAgo } from "@/lib/time";

type Metrics = Record<string, number>;
type SignalRow = { id: number; platform: string; source: string; url: string | null; author: string | null; text: string; metrics: Metrics; score: number; note: string | null; created_at: string };
type PostRow = { id: number; platform: string; url: string | null; text: string; format: string | null; metrics: Metrics; score: number | null; source: string; posted_at: string };
export type RadarData = {
  report: { id: number; report: RadarReport; sources: Record<string, string>; created_at: string } | null;
  signals: SignalRow[];
  formats: FormatRow[];
  posts: PostRow[];
  settings: RadarSettings;
  status: Record<string, string>;
};

const PLATFORM_LABEL: Record<string, string> = { x: "X", linkedin: "LinkedIn", youtube: "YouTube", instagram: "Instagram", newsletter: "Newsletter", hackernews: "Hacker News", web: "Web" };
const METRIC_FIELDS: Record<string, [string, string][]> = {
  x: [["likes", "Likes"], ["reposts", "Reposts"], ["replies", "Replies"], ["views", "Views"]],
  linkedin: [["likes", "Reactions"], ["comments", "Comments"], ["reposts", "Reposts"], ["views", "Impressions"]],
  instagram: [["likes", "Likes"], ["comments", "Comments"], ["shares", "Shares"], ["saves", "Saves"], ["views", "Reach"]],
  youtube: [["views", "Views"], ["likes", "Likes"], ["comments", "Comments"]],
  newsletter: [["open_rate", "Open %"], ["click_rate", "Click %"], ["recipients", "Recipients"]],
};
const TABS = [["trends", "Trends"], ["formats", "Formats"], ["results", "Your results"], ["sources", "Sources"]] as const;

const compact = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : String(Math.round(n * 10) / 10));
const metricLine = (m: Metrics) => Object.entries(m).filter(([k]) => k !== "x_their_median").slice(0, 4).map(([k, v]) => `${compact(v)} ${k.replace(/_/g, " ")}`).join(" · ");
const domain = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

function Momentum({ m }: { m: string }) {
  const map: Record<string, [string, React.ReactNode]> = {
    rising: ["bg-emerald-50 text-emerald-700", <TrendingUp key="i" size={12} />],
    peaking: ["bg-orange-50 text-orange-700", <Flame key="i" size={12} />],
    steady: ["bg-soft text-muted", null],
    fading: ["bg-soft text-muted", <TrendingDown key="i" size={12} />],
  };
  const [cls, icon] = map[m] ?? map.steady;
  return <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${cls}`}>{icon}{m}</span>;
}

function Ratio({ r }: { r: number | null }) {
  if (r == null) return null;
  const cls = r >= 1.5 ? "bg-emerald-50 text-emerald-700" : r <= 0.6 ? "bg-red-50 text-red-600" : "bg-soft text-muted";
  return <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${cls}`}>{r}× your usual</span>;
}

export function RadarClient({ initial, tab: initialTab }: { initial: RadarData; tab: string }) {
  const router = useRouter();
  const [tab, setTab] = useState(initialTab);
  const [data, setData] = useState(initial);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scan = async () => {
    setScanning(true);
    setError(null);
    try {
      await api("/api/radar/scan", { method: "POST" });
      setData(await api<RadarData>("/api/radar"));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  return (
    <>
      <div className="sticky top-12 z-10 flex border-b border-line bg-white">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => { setTab(k); history.replaceState(null, "", `/explore?tab=${k}`); }} className={`flex-1 py-3 text-center text-[13px] font-semibold ${tab === k ? "border-b-2 border-ink" : "text-muted"}`}>{l}</button>
        ))}
      </div>
      <div className="flex items-center justify-between px-4 pt-3 text-[12px] text-muted">
        <span>{data.report ? `Last scan ${timeAgo(data.report.created_at)}` : "No scan yet"} · scans {data.settings.frequency === "daily" ? "daily" : "Saturdays"} at 5 AM</span>
        <Button variant="ghost" className="h-7 px-0" loading={scanning} onClick={scan}>{!scanning && <RefreshCw size={14} />}{scanning ? "Scanning… 1–3 min" : "Scan now"}</Button>
      </div>
      <div className="px-4 pt-2"><ErrorNote error={error} /></div>
      {tab === "trends" && <Trends data={data} onScan={scan} scanning={scanning} />}
      {tab === "formats" && <Formats formats={data.formats} onChange={(formats) => setData({ ...data, formats })} />}
      {tab === "results" && <Results data={data} onPosts={(posts) => setData({ ...data, posts })} />}
      {tab === "sources" && <Sources data={data} onChange={(d) => setData({ ...data, ...d })} />}
    </>
  );
}

// ---------------------------------------------------------------- Trends
function Trends({ data, onScan, scanning }: { data: RadarData; onScan: () => void; scanning: boolean }) {
  const r = data.report?.report;
  if (!r)
    return (
      <div className="space-y-3 px-4 py-8 text-center">
        <p className="text-[17px] font-semibold">Your radar hasn&apos;t run yet</p>
        <p className="text-[14px] text-muted">Ripple scans X first, then YouTube, LinkedIn, Instagram, newsletters and Hacker News for what&apos;s catching on in your space. It distils the formats behind the outliers and checks them against your own numbers.</p>
        <Button variant="primary" loading={scanning} onClick={onScan}>Run the first scan</Button>
      </div>
    );
  const outliers = data.signals.slice(0, 12);
  return (
    <div className="space-y-6 px-4 py-3">
      <div className="rounded-2xl bg-gradient-to-br from-[#eef0ff] via-[#f6efff] to-[#fff0f3] p-4">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">The pulse</p>
        <p className="mt-1 text-[15px] leading-snug">{r.pulse}</p>
        <div className="mt-2"><Feedback type="radar_report" id={data.report!.id} text={r.pulse} label="Is this reading right?" /></div>
      </div>

      {r.opportunities.length > 0 && (
        <section>
          <h2 className="mb-2 text-[15px] font-semibold">Post this next</h2>
          <div className="space-y-3">
            {r.opportunities.map((o, i) => (
              <div key={i} className="rounded-2xl border border-line p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-fuchsia-600">{PLATFORM_LABEL[o.platform]} · {o.format}</p>
                <p className="mt-0.5 text-[15px] font-semibold">{o.title}</p>
                <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-snug">{o.draft}</p>
                <p className="mt-1.5 text-[12px] text-muted">Why now: {o.why_now}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {o.platform === "x" && <PostLink text={o.draft} source="radar" className="inline-flex h-9 items-center rounded-lg bg-ink px-4 text-[14px] font-semibold text-white">Post on X</PostLink>}
                  {o.platform === "linkedin" && <PostLink to="linkedin" text={o.draft} source="radar" className="inline-flex h-9 items-center rounded-lg bg-ink px-4 text-[14px] font-semibold text-white">Open LinkedIn</PostLink>}
                  <CopyButton text={o.draft} />
                </div>
                <div className="mt-2"><Critique kind={`${o.platform} post`} text={o.draft} /></div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-[15px] font-semibold">Conversations</h2>
        <div className="space-y-3">
          {r.topics.map((t, i) => (
            <div key={i} className={`rounded-2xl border border-line p-3.5 ${t.fit === "skip" ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="mr-1 text-[15px] font-semibold">{t.topic}</p>
                <Momentum m={t.momentum} />
                {t.fit === "skip" ? <span className="rounded-md bg-soft px-1.5 py-0.5 text-[11px] font-semibold text-muted">stay out</span> : t.fit === "stretch" ? <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700">stretch</span> : null}
              </div>
              <p className="mt-0.5 text-[12px] text-muted">{t.platforms.map((p) => PLATFORM_LABEL[p]).join(" · ")}</p>
              <p className="mt-1.5 text-[14px] leading-snug">{t.why}</p>
              <p className="mt-2 text-[14px] leading-snug"><span className="font-semibold">{t.fit === "skip" ? "Why to skip: " : "Your angle: "}</span>{t.angle}</p>
              {t.evidence_urls.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {t.evidence_urls.slice(0, 4).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="inline-flex items-center text-[12px] text-brand">{domain(u)}<ArrowUpRight size={12} /></a>)}
                </div>
              )}
              {t.fit !== "skip" && (
                <div className="mt-3">
                  <Link href={`/capture?mode=voice&q=${encodeURIComponent(`${t.topic}: ${t.angle} What's your take?`)}`} className="inline-flex h-9 items-center rounded-lg bg-soft px-4 text-[14px] font-semibold">Talk it out</Link>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {r.hooks.length > 0 && (
        <section>
          <h2 className="mb-2 text-[15px] font-semibold">Hooks pulling attention</h2>
          <div className="space-y-2">
            {r.hooks.map((h, i) => (
              <div key={i} className="rounded-xl bg-soft p-3">
                <p className="text-[12px] font-semibold text-muted">{h.pattern}</p>
                <p className="mt-0.5 text-[14px]">{h.example}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {r.saturated.length > 0 && (
        <section>
          <h2 className="mb-2 text-[15px] font-semibold">Overdone right now</h2>
          <div className="flex flex-wrap gap-1.5">{r.saturated.map((s) => <span key={s} className="rounded-lg bg-soft px-2.5 py-1 text-[13px] text-muted line-through decoration-muted/50">{s}</span>)}</div>
        </section>
      )}

      {outliers.length > 0 && (
        <section>
          <h2 className="mb-1 text-[15px] font-semibold">Outliers this week</h2>
          <p className="mb-2 text-[12px] text-muted">Posts that beat what their author usually gets, or what an account that size usually gets.</p>
          <div className="divide-y divide-line">
            {outliers.map((s) => (
              <a key={s.id} href={s.url ?? undefined} target="_blank" rel="noreferrer" className="block py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[12px] font-semibold">{PLATFORM_LABEL[s.platform] ?? s.platform}{s.author ? ` · ${s.author}` : ""}{s.source === "you" ? " · you flagged" : ""}</p>
                  <span className="shrink-0 rounded-md bg-orange-50 px-1.5 py-0.5 text-[11px] font-bold text-orange-700">{s.source === "you" ? "★" : `${s.score}×`}</span>
                </div>
                <p className="mt-0.5 line-clamp-3 text-[14px] leading-snug">{s.text}</p>
                {Object.keys(s.metrics).length > 0 && <p className="mt-0.5 text-[12px] text-muted">{metricLine(s.metrics)}</p>}
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Formats
function Formats({ formats, onChange }: { formats: FormatRow[]; onChange: (f: FormatRow[]) => void }) {
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  if (!formats.length) return <p className="px-4 py-8 text-center text-[14px] text-muted">Formats appear here after the first scan. Ripple keeps the ones that work out there, then scores them by how they work for you.</p>;
  return (
    <div className="space-y-3 px-4 py-3">
      <p className="text-[13px] text-muted">Structures behind this week&apos;s outliers. Ripple tags your posts with the format they used, so each one gets scored against your own median.</p>
      {formats.map((f) => (
        <div key={f.id} className="rounded-2xl border border-line p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="mr-1 text-[15px] font-semibold">{f.name}</p>
            <Momentum m={f.momentum} />
            <span className="text-[12px] text-muted">{PLATFORM_LABEL[f.platform]}</span>
          </div>
          <p className="mt-1 text-[12px] font-semibold">
            {f.my_uses ? <span className={f.my_avg && f.my_avg >= 1.2 ? "text-emerald-700" : f.my_avg && f.my_avg < 0.8 ? "text-red-600" : "text-muted"}>You&apos;ve used it {f.my_uses}× · {f.my_avg}× your median</span> : <span className="text-fuchsia-600">Untested by you. Try it.</span>}
          </p>
          <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-soft p-3 font-sans text-[13px] leading-snug">{f.template}</pre>
          {f.why && <p className="mt-2 text-[13px] text-muted">{f.why}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href={`/capture?mode=voice&q=${encodeURIComponent(`Talk through an idea that would fit the "${f.name}" format: ${f.template.split("\n")[0]}`)}`} className="inline-flex h-9 items-center rounded-lg bg-brand px-4 text-[14px] font-semibold text-white">Try it</Link>
            <CopyButton text={f.template} label="Copy template" />
            {f.example_url && <a href={f.example_url} target="_blank" rel="noreferrer" className="inline-flex items-center text-[13px] text-brand">Example<ArrowUpRight size={13} /></a>}
            <button onClick={() => setRejecting(rejecting === f.id ? null : f.id)} className="ml-auto text-[13px] font-semibold text-muted">Not me</button>
          </div>
          {rejecting === f.id && (
            <div className="mt-2 flex gap-2">
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why not? Ripple will learn from it." className="h-9 flex-1 rounded-lg border border-line px-3 text-[13px] outline-none" />
              <Button onClick={async () => { onChange(await api<FormatRow[]>("/api/radar/formats", { method: "PATCH", json: { id: f.id, status: "retired", reason: reason.trim() || undefined } })); setRejecting(null); setReason(""); }}>Retire</Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Your results
function MetricInputs({ platform, value, onChange }: { platform: string; value: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(METRIC_FIELDS[platform] ?? []).map(([k, l]) => (
        <label key={k} className="text-[11px] font-semibold text-muted">
          {l}
          <input inputMode="decimal" value={value[k] ?? ""} onChange={(e) => onChange({ ...value, [k]: e.target.value })} className="mt-0.5 h-9 w-full rounded-lg border border-line px-2 text-[14px] font-normal text-ink outline-none" />
        </label>
      ))}
    </div>
  );
}

function Results({ data, onPosts }: { data: RadarData; onPosts: (p: PostRow[]) => void }) {
  const mr = data.report?.report.my_results;
  const [platform, setPlatform] = useState("linkedin");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [metrics, setMetrics] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<Record<string, string> | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [editMetrics, setEditMetrics] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const log = async () => {
    setBusy(true);
    setError(null);
    try {
      onPosts(await api<PostRow[]>("/api/radar/posts", { method: "POST", json: { platform, text, url, metrics } }));
      setText(""); setUrl(""); setMetrics({});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };
  const sync = async () => {
    setSyncing(true);
    try {
      const r = await api<{ status: Record<string, string>; posts: PostRow[] }>("/api/radar/sync", { method: "POST" });
      setSyncStatus(r.status);
      onPosts(r.posts);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6 px-4 py-3">
      {mr && (mr.summary || mr.what_works.length > 0) && (
        <div className="rounded-2xl bg-soft p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">What your numbers say</p>
          {mr.summary && <p className="mt-1 text-[15px] leading-snug">{mr.summary}</p>}
          {mr.what_works.length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[14px]">{mr.what_works.map((w) => <li key={w}>{w}</li>)}</ul>}
        </div>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Log a post</h2>
          <Button variant="ghost" className="h-7 px-0" loading={syncing} onClick={sync}>Sync X / YouTube / Beehiiv</Button>
        </div>
        {syncStatus && <p className="text-[12px] text-muted">{Object.keys(syncStatus).length ? Object.entries(syncStatus).map(([k, v]) => `${k}: ${v}`).join(" · ") : "Nothing connected yet. Add your handles in Sources."}</p>}
        <p className="text-[12px] text-muted">LinkedIn and Instagram have no public API for your stats. Paste the numbers a day or two after posting and Ripple will learn what works.</p>
        <div className="flex gap-1.5 overflow-x-auto">{Object.keys(METRIC_FIELDS).map((p) => <Chip key={p} active={platform === p} onClick={() => setPlatform(p)}>{PLATFORM_LABEL[p]}</Chip>)}</div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="What you posted (or its first lines)" className="w-full rounded-xl border border-line p-3 text-[14px] outline-none" />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link (optional)" className="h-10 w-full rounded-xl border border-line px-3 text-[14px] outline-none" />
        <MetricInputs platform={platform} value={metrics} onChange={setMetrics} />
        <ErrorNote error={error} />
        <Button variant="primary" full loading={busy} disabled={!text.trim()} onClick={log}>Save results</Button>
      </section>

      <section>
        <h2 className="mb-1 text-[15px] font-semibold">Your posts</h2>
        {data.posts.length === 0 ? <p className="text-[13px] text-muted">Nothing tracked yet.</p> : (
          <div className="divide-y divide-line">
            {data.posts.map((p) => (
              <div key={p.id} className="py-2.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span className="font-semibold">{PLATFORM_LABEL[p.platform]}</span>
                  <span className="text-muted">{timeAgo(p.posted_at)}</span>
                  <Ratio r={p.score} />
                  {p.format && <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700">{p.format}</span>}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug">{p.text}</p>
                <div className="flex items-center justify-between">
                  <p className="text-[12px] text-muted">{metricLine(p.metrics) || "No numbers yet"}</p>
                  {p.source === "manual" && <button className="text-[12px] font-semibold text-brand" onClick={() => { setEditing(editing === p.id ? null : p.id); setEditMetrics(Object.fromEntries(Object.entries(p.metrics).map(([k, v]) => [k, String(v)]))); }}>Update</button>}
                </div>
                {editing === p.id && (
                  <div className="mt-2 space-y-2">
                    <MetricInputs platform={p.platform} value={editMetrics} onChange={setEditMetrics} />
                    <Button onClick={async () => { onPosts(await api<PostRow[]>("/api/radar/posts", { method: "PATCH", json: { id: p.id, metrics: editMetrics } })); setEditing(null); }}>Save</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- Sources
function Sources({ data, onChange }: { data: RadarData; onChange: (d: Partial<RadarData>) => void }) {
  const s = data.settings;
  const [topics, setTopics] = useState(s.topics.join("\n"));
  const [watch, setWatch] = useState(s.watch_x.map((h) => "@" + h).join(" "));
  const [myX, setMyX] = useState(s.my_x);
  const [myYT, setMyYT] = useState(s.my_youtube_channel);
  const [web, setWeb] = useState(s.web_scan);
  const [freq, setFreq] = useState(s.frequency);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState({ platform: "x", url: "", text: "", note: "" });
  const [sigDone, setSigDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    try {
      const r = await api<{ settings: RadarSettings; status: Record<string, string> }>("/api/radar/settings", {
        method: "PUT",
        json: { topics: topics.split(/\n|,/), watch_x: watch.split(/[\s,]+/), my_x: myX, my_youtube_channel: myYT, web_scan: web, frequency: freq },
      });
      onChange(r);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };
  const field = "mt-1 w-full rounded-xl border border-line px-3 py-2 text-[14px] outline-none";

  return (
    <div className="space-y-6 px-4 py-3">
      <section className="space-y-2">
        <h2 className="text-[15px] font-semibold">Spotted something taking off?</h2>
        <p className="text-[12px] text-muted">Your eye is the best signal. Paste a post that&apos;s blowing up (any platform) and say what caught you. It goes into the next scan with extra weight.</p>
        <div className="flex gap-1.5 overflow-x-auto">{["x", "linkedin", "youtube", "instagram", "newsletter", "web"].map((p) => <Chip key={p} active={sig.platform === p} onClick={() => setSig({ ...sig, platform: p })}>{PLATFORM_LABEL[p]}</Chip>)}</div>
        <input value={sig.url} onChange={(e) => setSig({ ...sig, url: e.target.value })} placeholder="Link" className={field} />
        <textarea value={sig.text} onChange={(e) => setSig({ ...sig, text: e.target.value })} rows={3} placeholder="The post's text, or what it does" className={field} />
        <input value={sig.note} onChange={(e) => setSig({ ...sig, note: e.target.value })} placeholder="Why it's working, in your words (optional)" className={field} />
        <Button variant="primary" full disabled={!sig.text.trim() && !sig.url.trim()} onClick={async () => {
          try {
            await api("/api/radar/signals", { method: "POST", json: sig });
            setSig({ ...sig, url: "", text: "", note: "" });
            setSigDone(true);
            setTimeout(() => setSigDone(false), 2000);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Couldn't save");
          }
        }}>{sigDone ? "Added to the radar" : "Add signal"}</Button>
      </section>

      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold">What to watch</h2>
        <label className="block text-[13px] font-semibold">Topics<span className="font-normal text-muted"> (one per line; defaults to your profile&apos;s themes)</span>
          <textarea value={topics} onChange={(e) => setTopics(e.target.value)} rows={4} placeholder={"business teardowns\nmembership pricing\nbuilding in public"} className={field} />
        </label>
        <label className="block text-[13px] font-semibold">X accounts to learn from<span className="font-normal text-muted"> (Ripple flags their posts that beat their own average)</span>
          <input value={watch} onChange={(e) => setWatch(e.target.value)} placeholder="@handle @handle" className={field} />
        </label>
        <label className="block text-[13px] font-semibold">Your X handle
          <input value={myX} onChange={(e) => setMyX(e.target.value)} placeholder="@you" className={field} />
        </label>
        <label className="block text-[13px] font-semibold">Your YouTube channel ID
          <input value={myYT} onChange={(e) => setMyYT(e.target.value)} placeholder="UC…" className={field} />
        </label>
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} className="h-4 w-4" />
          Scan the web with Claude (covers X, LinkedIn, Instagram and newsletters without extra keys)
        </label>
        <div>
          <p className="text-[13px] font-semibold">How often to scan</p>
          <div className="mt-1 flex gap-1.5">
            <Chip active={freq === "weekly"} onClick={() => setFreq("weekly")}>Weekly (Saturday)</Chip>
            <Chip active={freq === "daily"} onClick={() => setFreq("daily")}>Daily</Chip>
          </div>
          <p className="mt-1 text-[12px] text-muted">Weekly costs under $1 a month and lines up with your Sunday processing. Daily costs about $3–5 a month.</p>
        </div>
        <ErrorNote error={error} />
        <Button variant="primary" full loading={busy} onClick={save}>{saved ? "Saved" : "Save"}</Button>
      </section>

      <section>
        <h2 className="mb-2 text-[15px] font-semibold">Sources</h2>
        <div className="divide-y divide-line rounded-xl border border-line">
          {Object.entries(data.status).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between px-3 py-2.5 text-[14px]">
              <span>{PLATFORM_LABEL[k] ?? (k === "beehiiv" ? "Beehiiv stats" : k === "web" ? "Web scan" : k)}</span>
              <span className={`text-[12px] font-semibold ${v === "on" ? "text-emerald-700" : "text-muted"}`}>{v}</span>
            </div>
          ))}
        </div>
        {data.report && (
          <p className="mt-2 text-[12px] text-muted">Last scan: {Object.entries(data.report.sources).map(([k, v]) => `${k} ${v}`).join(" · ") || "no sources"}</p>
        )}
      </section>
    </div>
  );
}
