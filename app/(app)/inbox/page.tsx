import Link from "next/link";
import { Grid } from "@/components/Grid";
import { listCaptures } from "@/lib/data";
import { db } from "@/lib/db";
import { prettyDate, weekDates, weekKey } from "@/lib/time";

export default async function Inbox({ searchParams }: { searchParams: Promise<{ week?: string; kind?: string }> }) {
  const sp = await searchParams;
  const week = sp.week || weekKey();
  const kind = sp.kind;
  const sql = await db();
  const weeks = (await sql`select distinct week_key from captures order by week_key desc limit 12`).map((r) => r.week_key as string);
  if (!weeks.includes(week)) weeks.unshift(week);
  const items = await listCaptures({ week, kind });
  const needWhy = items.filter((c) => c.kind === "screenshot" && !c.why).length;
  const dates = weekDates(week);
  const href = (w: string, k?: string) => `/inbox?week=${w}${k ? `&kind=${k}` : ""}`;

  return (
    <>
      <header className="safe-top sticky top-0 z-20 bg-white px-4 pb-2 pt-3">
        <h1 className="text-[22px] font-bold">Inbox</h1>
        <p className="text-[13px] text-muted">Week of {prettyDate(dates[0])} – {prettyDate(dates[6])}</p>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {weeks.map((w) => (
            <Link key={w} href={href(w, kind)} className={`h-8 shrink-0 rounded-lg px-3 text-[13px] font-semibold leading-8 ${w === week ? "bg-ink text-white" : "bg-soft"}`}>
              {w === weekKey() ? "This week" : prettyDate(weekDates(w)[0])}
            </Link>
          ))}
        </div>
        <div className="mt-2 flex gap-4 text-[13px] font-semibold">
          {[[undefined, "All"], ["screenshot", "Screenshots"], ["voice", "Voice"], ["note", "Notes"]].map(([k, l]) => (
            <Link key={l} href={href(week, k)} className={kind === k ? "text-ink underline underline-offset-4" : "text-muted"}>{l}</Link>
          ))}
        </div>
      </header>
      {needWhy > 0 && (
        <p className="mx-4 mb-3 rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          <b>{needWhy}</b> screenshot{needWhy > 1 ? "s" : ""} still need{needWhy > 1 ? "" : "s"} a “why”. That one line is the content.
        </p>
      )}
      {items.length ? (
        <Grid items={items} />
      ) : (
        <div className="px-8 py-16 text-center text-[14px] text-muted">
          Nothing here yet. <Link href="/capture?mode=screenshots" className="font-semibold text-brand">Add screenshots</Link>
        </div>
      )}
    </>
  );
}
