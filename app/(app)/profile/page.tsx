import Link from "next/link";
import { AtSign, Ellipsis, Grid3x3, Link as LinkIcon, Mic, Repeat2, SquareUser, UserPlus } from "lucide-react";
import { Grid } from "@/components/Grid";
import { RippleMark } from "@/components/Logo";
import { getMe, getProfile, listCaptures, listIssues, profileVersionCount, STREAK_LENGTH, streakState } from "@/lib/data";
import { db } from "@/lib/db";
import { NEWSLETTER, PILLARS } from "@/lib/playbook";
import { prettyDate, weekDates } from "@/lib/time";
import { BrandProfileView } from "./BrandProfileView";
import { getCoachLetters, listLessons } from "@/lib/learning";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string; pillar?: string }> }) {
  const { tab = "grid", pillar } = await searchParams;
  const sql = await db();
  const [me, profile, streak, captures, issues, versions, totals] = await Promise.all([
    getMe(),
    getProfile(),
    streakState(),
    listCaptures({ limit: 120 }),
    listIssues(),
    profileVersionCount(),
    sql`select count(*)::int as n from captures`,
  ]);
  const shown = (tab === "voice" ? captures.filter((c) => c.kind !== "screenshot") : captures).filter((c) => !pillar || c.pillar === pillar);
  const bio = me.bio || profile.summary;
  const links = Object.entries(me.links ?? {}).filter(([, v]) => v);
  const tabCls = (t: string) => `flex flex-1 justify-center py-2.5 ${tab === t ? "border-b-2 border-ink" : "text-muted"}`;

  return (
    <>
      <header className="safe-top sticky top-0 z-20 bg-white">
        <div className="flex h-12 items-center justify-between px-4">
          <span className="flex items-center gap-1.5 text-[22px] font-bold">
            {me.handle}
            <RippleMark size={18} />
          </span>
          <Link href="/profile/edit" aria-label="Settings"><Ellipsis size={26} /></Link>
        </div>
      </header>

      <div className="flex items-center gap-5 px-4 pt-2">
        <div className="ring-story shrink-0 rounded-full p-[3px]">
          <div className="h-[86px] w-[86px] overflow-hidden rounded-full border-[3px] border-white bg-soft">
            {me.avatar_url ? <img src={me.avatar_url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><RippleMark size={46} /></div>}
          </div>
        </div>
        <div className="flex-1">
          <p className="mb-1 text-[15px] font-semibold">{me.name}</p>
          <div className="flex justify-between pr-2">
            <Stat n={totals[0].n as number} label="captures" />
            <Stat n={streak.start ? Math.min(Math.max(streak.dayNum, 0), STREAK_LENGTH) : 0} label={`of ${STREAK_LENGTH} days`} />
            <Stat n={issues.filter((i) => i.newsletter).length} label="issues" />
          </div>
        </div>
      </div>

      <div className="px-4 pt-3 text-[14px] leading-snug">
        <p className="text-muted">Creator · {NEWSLETTER.name}</p>
        {bio && <p className="whitespace-pre-wrap">{bio}</p>}
        {profile.core_belief && <p className="mt-1">· {profile.core_belief}</p>}
        {links[0] && (
          <a href={links[0][1]} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1 font-semibold text-link">
            <LinkIcon size={14} /> {links[0][1].replace(/^https?:\/\//, "")}
          </a>
        )}
      </div>

      {links.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pt-3">
          {links.slice(1).map(([k, v]) => (
            <a key={k} href={v} target="_blank" rel="noreferrer" className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold">
              <AtSign size={14} /> {k}
            </a>
          ))}
        </div>
      )}

      <div className="flex gap-1.5 px-4 pt-3">
        <Link href="/profile/edit" className="flex h-9 flex-1 items-center justify-center rounded-lg bg-soft text-[14px] font-semibold">Edit profile</Link>
        <Link href="/playbook" className="flex h-9 flex-1 items-center justify-center rounded-lg bg-soft text-[14px] font-semibold">Playbook</Link>
        <Link href="/chat" aria-label="Talk to Ripple" className="flex h-9 w-10 items-center justify-center rounded-lg bg-soft"><UserPlus size={18} /></Link>
      </div>

      <div className="no-scrollbar flex gap-3 overflow-x-auto px-3 pb-1 pt-4">
        {PILLARS.map((p) => {
          const n = captures.filter((c) => c.pillar === p.key).length;
          return (
            <Link key={p.key} href={pillar === p.key ? "/profile" : `/profile?tab=grid&pillar=${p.key}`} className="flex w-[76px] shrink-0 flex-col items-center gap-1">
              <span className={`flex h-[68px] w-[68px] items-center justify-center rounded-full border ${pillar === p.key ? "border-ink border-2" : "border-line"} bg-soft text-[20px] font-bold`}>{n}</span>
              <span className="w-full truncate text-center text-[12px]">{p.short}</span>
            </Link>
          );
        })}
      </div>

      <div className="mt-3 flex border-b border-line">
        <Link href="/profile?tab=grid" className={tabCls("grid")} aria-label="All captures"><Grid3x3 size={24} /></Link>
        <Link href="/profile?tab=voice" className={tabCls("voice")} aria-label="Voice memos and notes"><Mic size={24} /></Link>
        <Link href="/profile?tab=issues" className={tabCls("issues")} aria-label="Issues"><Repeat2 size={24} /></Link>
        <Link href="/profile?tab=you" className={tabCls("you")} aria-label="Who you are"><SquareUser size={24} /></Link>
      </div>

      {(tab === "grid" || tab === "voice") &&
        (shown.length ? <Grid items={shown} /> : <p className="px-8 py-14 text-center text-[14px] text-muted">Nothing here yet.</p>)}

      {tab === "issues" && (
        <div className="divide-y divide-line">
          {issues.length === 0 && <p className="px-8 py-14 text-center text-[14px] text-muted">Your first issue shows up here on Sunday.</p>}
          {issues.map((i) => (
            <Link key={i.week_key} href={`/create?week=${i.week_key}`} className="block px-4 py-3">
              <p className="text-[12px] text-muted">Week of {prettyDate(weekDates(i.week_key)[0])}</p>
              <p className="text-[15px] font-semibold">{i.newsletter?.subject ?? i.main_idea ?? "Untitled"}</p>
              <p className="text-[12px] text-muted">{i.pieces ? "Cut into pieces" : i.newsletter ? "Drafted" : "Idea picked"}{i.scheduled ? " · scheduled" : ""}</p>
            </Link>
          ))}
        </div>
      )}

      {tab === "you" && <Growth />}
      {tab === "you" && <BrandProfileView profile={profile} versions={versions} />}
    </>
  );
}

async function Growth() {
  const [letters, lessons] = await Promise.all([getCoachLetters(2), listLessons()]);
  const [cur, prev] = letters;
  const before = new Map(prev?.letter.skills.map((s) => [s.skill, s.score]) ?? []);
  return (
    <div className="space-y-3 border-b border-line px-4 py-4">
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold">How you&apos;re growing</p>
        <Link href="/activity?tab=coach" className="text-[13px] font-semibold text-brand">Coach letters</Link>
      </div>
      {cur ? (
        <div className="grid grid-cols-3 gap-1.5">
          {cur.letter.skills.map((s) => {
            const d = before.has(s.skill) ? s.score - before.get(s.skill)! : 0;
            return (
              <div key={s.skill} className="rounded-xl bg-soft p-2 text-center">
                <div className="mx-auto mb-1 h-1.5 w-full overflow-hidden rounded-full bg-white"><div className="ring-story h-full" style={{ width: `${s.score * 10}%` }} /></div>
                <p className="text-[16px] font-bold">{s.score}{d !== 0 && <span className={`ml-1 text-[11px] ${d > 0 ? "text-green-600" : "text-red-500"}`}>{d > 0 ? `▲${d}` : `▼${-d}`}</span>}</p>
                <p className="text-[11px] text-muted">{s.skill}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[13px] text-muted">Your first coach letter arrives Sunday with scores for consistency, hooks, specificity, conviction, storytelling and range.</p>
      )}
      <Link href="/activity?tab=learned" className="flex items-center justify-between rounded-xl border border-line p-3 text-[14px]">
        <span><b>{lessons.length}</b> things Ripple has learned about you</span>
        <span className="text-brand">Review →</span>
      </Link>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="leading-tight">
      <p className="text-[17px] font-semibold">{n.toLocaleString()}</p>
      <p className="text-[14px]">{label}</p>
    </div>
  );
}
