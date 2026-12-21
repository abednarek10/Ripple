"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, Button, ErrorNote } from "@/components/ui";
import type { BrandProfile } from "@/lib/profile";

const LISTS: [keyof BrandProfile, string][] = [
  ["themes", "What you keep coming back to"],
  ["takes", "Your strongest takes"],
  ["voice_traits", "How you sound"],
  ["signature_phrases", "Things you actually say"],
  ["shared_language", "Words you could own"],
  ["stories", "Your stories"],
  ["avoid", "Doesn't sound like you"],
  ["open_questions", "What Ripple wants to ask you next"],
];

export function BrandProfileView({ profile, versions }: { profile: BrandProfile; versions: number }) {
  const router = useRouter();
  const [p, setP] = useState(profile);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (editing)
    return (
      <div className="space-y-3 px-4 py-4">
        {(["summary", "core_belief", "against", "audience", "evolution"] as const).map((k) => (
          <label key={k} className="block text-[13px] font-semibold capitalize">
            {k.replace("_", " ")}
            <textarea value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} className="mt-1 min-h-[60px] w-full rounded-lg border border-line p-2.5 text-[14px] font-normal outline-none" />
          </label>
        ))}
        {LISTS.map(([k, label]) => (
          <label key={k} className="block text-[13px] font-semibold">
            {label} <span className="font-normal text-muted">(one per line)</span>
            <textarea value={(p[k] as string[]).join("\n")} onChange={(e) => setP({ ...p, [k]: e.target.value.split("\n") })} className="mt-1 min-h-[80px] w-full rounded-lg border border-line p-2.5 text-[14px] font-normal outline-none" />
          </label>
        ))}
        <div className="flex gap-2">
          <Button full onClick={() => { setP(profile); setEditing(false); }}>Cancel</Button>
          <Button
            variant="primary"
            full
            loading={busy}
            onClick={async () => {
              setBusy(true);
              const clean = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v.map((s) => s.trim()).filter(Boolean) : v])) as BrandProfile;
              try {
                setP(await api<BrandProfile>("/api/profile", { method: "PUT", json: clean }));
                setEditing(false);
                router.refresh();
              } catch (e) {
                setErr((e as Error).message);
              }
              setBusy(false);
            }}
          >
            Save
          </Button>
        </div>
        <ErrorNote error={err} />
      </div>
    );

  return (
    <div className="space-y-5 px-4 py-4 text-[14px]">
      <div className="rounded-2xl bg-gradient-to-br from-[#eef0ff] via-[#f6efff] to-[#fff0f3] p-4">
        <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Who you are, so far</p>
        <p className="text-[15px] leading-snug">{p.summary}</p>
        {p.evolution && <p className="mt-2 text-[13px] text-muted">Lately: {p.evolution}</p>}
      </div>
      {p.core_belief && <Block title="What you believe">{p.core_belief}</Block>}
      {p.against && <Block title="What you push back on">{p.against}</Block>}
      {p.audience && <Block title="Who you're talking to">{p.audience}</Block>}
      {LISTS.map(([k, label]) => {
        const items = p[k] as string[];
        if (!items.length) return null;
        return (
          <div key={k}>
            <p className="mb-1.5 text-[13px] font-semibold text-muted">{label}</p>
            <div className="flex flex-wrap gap-1.5">
              {items.map((t, i) => (
                <span key={i} className="rounded-lg bg-soft px-2.5 py-1.5">{t}</span>
              ))}
            </div>
          </div>
        );
      })}
      <p className="text-[12px] text-muted">Ripple has updated this {versions} time{versions === 1 ? "" : "s"}. It learns from every memo, note and screenshot “why”.</p>
      <div className="flex gap-2">
        <Button full onClick={() => setEditing(true)}>Edit</Button>
        <Button
          full
          loading={busy}
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              setP(await api<BrandProfile>("/api/profile", { method: "POST" }));
              router.refresh();
            } catch (e) {
              setErr((e as Error).message);
            }
            setBusy(false);
          }}
        >
          Rebuild from recent
        </Button>
      </div>
      <ErrorNote error={err} />
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[13px] font-semibold text-muted">{title}</p>
      <p className="text-[15px]">{children}</p>
    </div>
  );
}
