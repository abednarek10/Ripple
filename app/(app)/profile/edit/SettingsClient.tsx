"use client";
import { uploadPresigned as upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { QualityPicker } from "@/components/QualityPicker";
import { TopBar } from "@/components/TopBar";
import { api, Button, ErrorNote, Section } from "@/components/ui";
import type { Me } from "@/lib/data";

type Status = Record<"claude" | "whisper" | "blob" | "push" | "cron" | "shortcut" | "typefully" | "beehiiv", boolean>;

function b64ToUint8(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function SettingsClient({ me: initial, status, vapidKey, quality }: { me: Me; status: Status; vapidKey: string | null; quality: string }) {
  const router = useRouter();
  const [me, setMe] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [push, setPush] = useState<"unknown" | "unsupported" | "off" | "on" | "denied" | "needs-install">("unknown");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(location.origin);
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      const ios = /iPhone|iPad/.test(navigator.userAgent);
      setPush(ios && !(navigator as { standalone?: boolean }).standalone ? "needs-install" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") return setPush("denied");
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setPush(s ? "on" : "off"));
  }, []);

  const enablePush = async () => {
    setErr(null);
    try {
      if (!vapidKey) throw new Error("Push keys aren't set in Vercel yet (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setPush("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(vapidKey) });
      await api("/api/push/subscribe", { method: "POST", json: sub.toJSON() });
      setPush("on");
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const set = (k: keyof Me, v: unknown) => setMe({ ...me, [k]: v });
  const setLink = (k: string, v: string) => setMe({ ...me, links: { ...me.links, [k]: v } });
  const input = "h-10 w-full rounded-lg border border-line px-3 text-[14px] outline-none focus:border-muted";

  return (
    <>
      <TopBar title="Edit profile" />
      <div className="flex flex-col items-center gap-2 py-3">
        <label className="cursor-pointer">
          <span className="block h-20 w-20 overflow-hidden rounded-full bg-soft">{me.avatar_url && <img src={me.avatar_url} alt="" className="h-full w-full object-cover" />}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const b = await upload(`avatar/${f.name}`, f, { access: "public", handleUploadUrl: "/api/upload" });
                set("avatar_url", b.url);
              } catch (er) {
                setErr((er as Error).message);
              }
            }}
          />
          <span className="mt-1 block text-center text-[13px] font-semibold text-brand">Change photo</span>
        </label>
      </div>

      <div className="space-y-3 px-4">
        <label className="block text-[13px] font-semibold">Name<input value={me.name} onChange={(e) => set("name", e.target.value)} className={input} /></label>
        <label className="block text-[13px] font-semibold">Handle<input value={me.handle} onChange={(e) => set("handle", e.target.value.replace(/\s+/g, ""))} className={input} /></label>
        <label className="block text-[13px] font-semibold">Bio <span className="font-normal text-muted">(empty = Ripple&apos;s summary of you)</span>
          <textarea value={me.bio} onChange={(e) => set("bio", e.target.value)} className="min-h-[70px] w-full rounded-lg border border-line p-3 text-[14px] outline-none" />
        </label>
        {(["newsletter", "x", "linkedin", "youtube", "instagram"] as const).map((k) => (
          <label key={k} className="block text-[13px] font-semibold capitalize">{k === "x" ? "X" : k} link
            <input value={me.links?.[k] ?? ""} onChange={(e) => setLink(k, e.target.value)} placeholder="https://" className={input} />
          </label>
        ))}
        <Button
          variant="primary"
          full
          className="h-11"
          loading={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await api("/api/me", { method: "PUT", json: me });
              router.push("/profile");
              router.refresh();
            } catch (e) {
              setErr((e as Error).message);
            }
            setSaving(false);
          }}
        >
          Save
        </Button>
        <ErrorNote error={err} />
      </div>

      <Section title="Memo reminders · 7 AM and 12 PM Central">
        {push === "on" && (
          <div className="flex items-center gap-2 text-[14px]">
            <span className="flex-1">Notifications are on.</span>
            <Button onClick={() => api("/api/push/test", { method: "POST" }).catch((e) => setErr(e.message))}>Send a test</Button>
          </div>
        )}
        {push === "off" && <Button variant="primary" full onClick={enablePush}>Turn on notifications</Button>}
        {push === "denied" && <p className="text-[14px] text-muted">Notifications are blocked. Turn them on for Ripple in your phone&apos;s Settings → Notifications.</p>}
        {push === "needs-install" && (
          <p className="text-[14px] text-muted">On iPhone, notifications only work from the Home Screen app: tap Share → <b>Add to Home Screen</b>, open Ripple from there, then come back here.</p>
        )}
        {push === "unsupported" && <p className="text-[14px] text-muted">This browser can&apos;t receive push notifications.</p>}
      </Section>

      <Section title="AI quality">
        <QualityPicker initial={quality} />
      </Section>

      <Section title="Connections">
        <ul className="space-y-1.5 text-[14px]">
          {(
            [
              ["claude", "Claude (analysis and drafting)", "ANTHROPIC_API_KEY"],
              ["whisper", "Whisper transcription (optional: your iPhone transcribes for free)", "OPENAI_API_KEY"],
              ["blob", "Vercel Blob (screenshots and audio)", "Connect Blob in Vercel → Storage"],
              ["push", "Push notifications", "NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY"],
              ["cron", "Daily prompt schedule", "CRON_SECRET"],
              ["shortcut", "iOS Shortcut uploads", "INGEST_TOKEN"],
              ["typefully", "Typefully (X queue)", "TYPEFULLY_API_KEY"],
              ["beehiiv", "Beehiiv (newsletter drafts)", "BEEHIIV_API_KEY, BEEHIIV_PUBLICATION_ID"],
            ] as const
          ).map(([k, label, env]) => (
            <li key={k} className="flex items-start gap-2">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${status[k] ? "bg-green-500" : "bg-line"}`} />
              <span className="flex-1">{label}{!status[k] && <span className="block text-[12px] text-muted">Set {env}</span>}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="iOS Shortcut: send your Content Inbox album">
        <div id="shortcut" className="space-y-2 text-[14px]">
          <p className="text-muted">Build this once in the Shortcuts app. Run it on Sunday (or add a weekly Automation) and every screenshot in the album lands in Ripple, analyzed.</p>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li><b>Find Photos</b> where <i>Album</i> is <i>Content Inbox</i> (optionally: <i>Date Added</i> is in the last 7 days).</li>
            <li><b>Repeat with Each</b> item in Photos.</li>
            <li>Inside the repeat: <b>Get Contents of URL</b>
              <ul className="mt-1 list-disc pl-5 text-[13px]">
                <li>URL: <code className="break-all rounded bg-soft px-1">{origin}/api/ingest</code></li>
                <li>Method: POST · Request Body: <i>Form</i></li>
                <li>Add a <i>File</i> field named <code>file</code> = Repeat Item</li>
                <li>Header: <code>Authorization</code> = <code>Bearer YOUR_INGEST_TOKEN</code></li>
              </ul>
            </li>
            <li>After the repeat (optional): <b>Delete Photos</b> or remove them from the album so next week starts clean.</li>
          </ol>
          <p className="text-[12px] text-muted">YOUR_INGEST_TOKEN is the INGEST_TOKEN value you set in Vercel. {status.shortcut ? "It's set." : "It isn't set yet."}</p>
        </div>
      </Section>

      <div className="px-4 py-6">
        <Button full onClick={async () => { await api("/api/logout", { method: "POST" }); location.href = "/login"; }}>Log out</Button>
      </div>
    </>
  );
}
