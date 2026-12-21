import Link from "next/link";
import { BookOpen, Flame, Heart, Inbox, Mic, Repeat2, Rocket, Send, Sun, Sunset } from "lucide-react";
import { CaptureCard } from "@/components/CaptureCard";
import { Wordmark } from "@/components/Logo";
import { MarkToday } from "@/components/MarkToday";
import { Story } from "@/components/Story";
import { getIssue, getMe, listCaptures, listEvergreen, STREAK_LENGTH, streakState } from "@/lib/data";
import { getPrompt } from "@/lib/prompts";
import { chicagoNow, PROMPT_SLOTS, weekKey } from "@/lib/time";
import { TodayPost } from "@/components/TodayPost";
import { SuggestionList } from "@/components/Suggestions";
import { getCoachLetters, listSuggestions } from "@/lib/learning";

export default async function Home() {
  const now = chicagoNow();
  const week = weekKey(now.date);
  const [me, streak, captures, issue, evergreen, prompts, suggestions, letters] = await Promise.all([
    getMe(),
    streakState(),
    listCaptures({ limit: 15 }),
    getIssue(week),
    listEvergreen(),
    Promise.all(PROMPT_SLOTS.map((s) => getPrompt(now.date, s.slot))),
    listSuggestions("new", 6),
    getCoachLetters(1),
  ]);
  const challenge = suggestions.find((s) => s.kind === "stretch");
  const forYou = suggestions.filter((s) => s.kind !== "stretch").slice(0, 3);
  const freshLetter = letters[0]?.week_key === week;
  const inboxCount = captures.filter((c) => c.week_key === week && c.kind === "screenshot" && !c.why).length;

  // Seven tweets a week, one per day: Monday gets the thread, then the singles, the question and the reaction.
  const p = issue.pieces;
  const weekTweets = p ? [p.x_thread.join("\n\n"), ...p.x_singles, p.x_question, p.x_reaction].filter(Boolean) : [];
  const dayIdx = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(now.weekday);
  const fromIssue = weekTweets[dayIdx] ?? null;
  const spare = evergreen.find((e) => !e.used);
  const suggestion = fromIssue ? { text: fromIssue, source: "From this week's issue", thread: dayIdx === 0 && !!p } : spare ? { text: spare.body, source: "From your evergreen buffer", evergreenId: spare.id } : null;

  return (
    <>
      <header className="safe-top sticky top-0 z-20 bg-white">
        <div className="flex h-14 items-center justify-between px-4">
          <Wordmark />
          <div className="flex items-center gap-5">
            <Link href="/activity" aria-label="Activity" className="relative"><Heart size={26} strokeWidth={1.8} />{suggestions.length > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />}</Link>
            <Link href="/chat" aria-label="Talk to Ripple"><Send size={25} strokeWidth={1.8} /></Link>
          </div>
        </div>
      </header>

      <div className="no-scrollbar flex gap-1 overflow-x-auto px-2 pb-3 pt-1">
        {PROMPT_SLOTS.map((s, i) => {
          const pr = prompts[i];
          const open = now.hour >= s.hour;
          return (
            <Story key={s.slot} href={`/capture?mode=voice&slot=${s.slot}`} label={s.slot === "morning" ? "7 AM memo" : "Noon memo"} seen={!open || !!pr?.answered_capture}>
              {s.slot === "morning" ? <Sun size={30} className="text-amber-500" /> : <Sunset size={30} className="text-rose-500" />}
            </Story>
          );
        })}
        <Story href="/inbox" label={`Inbox${inboxCount ? ` · ${inboxCount}` : ""}`} seen={!inboxCount}><Inbox size={28} /></Story>
        <Story href="/create" label="This week" seen={!!issue.pieces}><Repeat2 size={28} /></Story>
        <Story href="/streak" label={`Day ${Math.max(streak.dayNum, 0)}`} seen={streak.doneToday}><Flame size={30} className="text-orange-500" /></Story>
        <Story href="/activity?tab=coach" label="Coach" seen={!freshLetter}><Rocket size={28} className="text-rose-500" /></Story>
        <Story href="/playbook" label="Playbook" seen><BookOpen size={26} /></Story>
      </div>

      <section className="mx-3 mb-4 rounded-2xl border border-line p-4">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">60-day X streak</p>
            <p className="text-[26px] font-bold leading-tight">
              {streak.start ? <>Day {Math.min(Math.max(streak.dayNum, 0), STREAK_LENGTH)}<span className="text-muted">/{STREAK_LENGTH}</span></> : "Not started"}
            </p>
          </div>
          <div className="text-right text-[13px] text-muted">
            <p><span className="font-semibold text-ink">{streak.current}</span> in a row</p>
            <p><span className="font-semibold text-ink">{streak.completed}</span> posted</p>
          </div>
        </div>
        {streak.start ? <MarkToday day={streak.today} done={streak.doneToday} /> : <Link href="/streak" className="block rounded-lg bg-brand py-2 text-center text-[14px] font-semibold text-white">Set your start date</Link>}
      </section>

      <TodayPost suggestion={suggestion} />

      {challenge && (
        <Link href="/activity" className="mx-3 mb-4 block rounded-2xl border-2 border-rose-200 p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-rose-600">Your challenge{challenge.status === "accepted" ? " · accepted" : ""}</p>
          <p className="text-[15px] font-semibold">{challenge.title}</p>
        </Link>
      )}

      {forYou.length > 0 && (
        <section className="mx-3 mb-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[15px] font-semibold">Ripple suggests</p>
            <Link href="/activity" className="text-[13px] font-semibold text-brand">See all</Link>
          </div>
          <SuggestionList initial={forYou} compact />
        </section>
      )}

      {PROMPT_SLOTS.map((s, i) => {
        const pr = prompts[i];
        if (now.hour < s.hour || pr?.answered_capture) return null;
        return (
          <Link key={s.slot} href={`/capture?mode=voice&slot=${s.slot}`} className="mx-3 mb-4 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#4150f7] via-[#8b5cf6] to-[#f0567a] p-4 text-white">
            <Mic size={28} className="shrink-0" />
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide opacity-80">{s.label}</p>
              <p className="text-[15px] font-semibold leading-snug">{pr?.question ?? "Tap for today's question."}</p>
            </div>
          </Link>
        );
      })}

      {captures.length === 0 ? (
        <div className="px-8 py-12 text-center">
          <p className="mb-1 text-[16px] font-semibold">Your feed starts with you</p>
          <p className="text-[14px] text-muted">Record a voice memo or drop in this week&apos;s screenshots. Everything you capture shows up here.</p>
          <Link href="/capture" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-[14px] font-semibold text-white">Capture something</Link>
        </div>
      ) : (
        captures.map((c) => <CaptureCard key={c.id} c={c} handle={me.handle} />)
      )}
    </>
  );
}
