"use client";
import { useState } from "react";
import { api } from "./ui";

const MODES = [
  { key: "budget", name: "Budget", cost: "≈ $3–6/mo", blurb: "Haiku for quick reads and prompts. Sonnet for everything in your voice, including the newsletter and coach letter." },
  { key: "balanced", name: "Balanced", cost: "≈ $6–12/mo", blurb: "Budget, plus Opus for the newsletter draft, coach letter and radar report." },
  { key: "best", name: "Best", cost: "≈ $25–45/mo", blurb: "Sonnet for quick reads, Opus for everything else." },
] as const;

/** Choose how much Ripple spends on Claude. Takes effect within a minute. */
export function QualityPicker({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      {MODES.map((m) => (
        <button
          key={m.key}
          onClick={async () => {
            const prev = q;
            setQ(m.key);
            setErr(null);
            try {
              await api("/api/quality", { method: "PUT", json: { quality: m.key } });
            } catch (e) {
              setQ(prev);
              setErr(e instanceof Error ? e.message : "Couldn't save");
            }
          }}
          className={`block w-full rounded-xl border p-3 text-left ${q === m.key ? "border-ink ring-1 ring-ink" : "border-line"}`}
        >
          <span className="flex items-center justify-between text-[14px] font-semibold">{m.name}<span className="text-[12px] font-normal text-muted">{m.cost}</span></span>
          <span className="mt-0.5 block text-[13px] text-muted">{m.blurb}</span>
        </button>
      ))}
      <p className="text-[12px] text-muted">Rough monthly Claude cost at daily use. Weekly radar scans add under $1.</p>
      {err && <p className="text-[13px] text-red-600">{err}</p>}
    </div>
  );
}
