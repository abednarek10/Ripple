import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { SuggestionList } from "@/components/Suggestions";
import { db } from "@/lib/db";
import { getCoachLetters, listLessons, listSuggestions } from "@/lib/learning";
import { timeAgo } from "@/lib/time";
import { CoachTab } from "./CoachTab";
import { LearnedTab } from "./LearnedTab";

export default async function Activity({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "foryou" } = await searchParams;
  const sql = await db();
  const tabs = [["foryou", "For you"], ["coach", "Coach"], ["learned", "Learned"]] as const;
  return (
    <>
      <TopBar title="Activity" sub="Ripple's side of the relationship" />
      <div className="sticky top-12 z-10 flex border-b border-line bg-white">
        {tabs.map(([k, l]) => (
          <Link key={k} href={`/activity?tab=${k}`} className={`flex-1 py-3 text-center text-[14px] font-semibold ${tab === k ? "border-b-2 border-ink" : "text-muted"}`}>{l}</Link>
        ))}
      </div>
      {tab === "foryou" && <ForYou />}
      {tab === "coach" && <CoachTab initial={await getCoachLetters()} />}
      {tab === "learned" && (
        <LearnedTab
          initial={await listLessons(true)}
          noticed={(await sql`select data->>'noticed' as noticed, created_at from events where type = 'learned' order by id desc limit 12`).map((r) => ({ text: r.noticed as string, ago: timeAgo(r.created_at as string) }))}
        />
      )}
    </>
  );
}

async function ForYou() {
  const [open, past] = await Promise.all([listSuggestions("new"), listSuggestions(undefined, 30)]);
  const history = past.filter((s) => s.status !== "new");
  return (
    <div className="space-y-6 px-4 py-4">
      <SuggestionList initial={open} />
      {history.length > 0 && (
        <div>
          <p className="mb-2 text-[13px] font-semibold text-muted">Earlier</p>
          <ul className="divide-y divide-line">
            {history.map((s) => (
              <li key={s.id} className="py-2.5 text-[14px]">
                <p><span className="font-semibold">{s.title}</span> <span className="text-muted">· {s.status}</span></p>
                {s.response && <p className="text-[12px] italic text-muted">“{s.response}”</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
