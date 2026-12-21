"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PostLink } from "./PostLink";
import { api, Button, CopyButton } from "./ui";

type Suggestion = { text: string; source: string; thread?: boolean; evergreenId?: number } | null;

export function TodayPost({ suggestion }: { suggestion: Suggestion }) {
  const router = useRouter();
  if (!suggestion)
    return (
      <section className="mx-3 mb-4 rounded-2xl border border-dashed border-line p-4 text-[14px]">
        <p className="font-semibold">Nothing queued for today</p>
        <p className="mt-1 text-muted">Cut this week&apos;s issue into tweets, or build your evergreen buffer so a bad day never breaks the streak.</p>
        <div className="mt-3 flex gap-2">
          <Link href="/create" className="rounded-lg bg-soft px-3 py-2 text-[13px] font-semibold">Open this week</Link>
          <Link href="/streak#evergreen" className="rounded-lg bg-soft px-3 py-2 text-[13px] font-semibold">Evergreen buffer</Link>
        </div>
      </section>
    );
  return (
    <section className="mx-3 mb-4 rounded-2xl border border-line p-4">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Today&apos;s post · {suggestion.source}</p>
      <p className="mt-2 whitespace-pre-wrap text-[15px] leading-snug">{suggestion.text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!suggestion.thread && (
          <PostLink text={suggestion.text} source="today" className="inline-flex h-9 items-center rounded-lg bg-ink px-4 text-[14px] font-semibold text-white">
            Post on X
          </PostLink>
        )}
        <CopyButton text={suggestion.text} />
        {suggestion.evergreenId && (
          <Button
            onClick={async () => {
              await api("/api/evergreen", { method: "POST", json: { id: suggestion.evergreenId, used: true } });
              router.refresh();
            }}
          >
            Mark used
          </Button>
        )}
      </div>
      {suggestion.thread && <p className="mt-2 text-[12px] text-muted">This is a thread — post it from Typefully, or copy it tweet by tweet.</p>}
    </section>
  );
}
