import { TopBar } from "@/components/TopBar";
import { Section } from "@/components/ui";
import { HEURISTICS, NEWSLETTER, PILLARS, PIPELINE, STREAK_RULES } from "@/lib/playbook";

export default function Playbook() {
  return (
    <>
      <TopBar title="Playbook" sub="How Ripple turns your week into content" />
      <div className="px-4 pb-4">
        <div className="rounded-2xl bg-ink p-4 text-white">
          <p className="text-[12px] font-semibold uppercase tracking-wide opacity-60">The key habit</p>
          <p className="mt-1 text-[17px] font-semibold leading-snug">Write one line of “why” on every screenshot. That turns a messy camera roll into a backlog of ideas.</p>
        </div>
      </div>
      <Section title="The weekly pipeline">
        <ol className="space-y-3">
          {PIPELINE.map((s, i) => (
            <li key={s.step} className="flex gap-3">
              <span className="ring-story flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white">{i + 1}</span>
              <div className="text-[14px]">
                <p className="font-semibold">{s.step} <span className="font-normal text-muted">· {s.when}</span></p>
                <p>{s.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>
      <Section title={`${NEWSLETTER.name}: the format`}>
        <ul className="space-y-2 text-[14px]">
          {NEWSLETTER.sections.map((s) => <li key={s.key}><b>{s.name}.</b> {s.guide}</li>)}
        </ul>
      </Section>
      <Section title="Content pillars">
        <ul className="space-y-2 text-[14px]">{PILLARS.map((p) => <li key={p.key}><b>{p.name}.</b> {p.blurb}</li>)}</ul>
      </Section>
      <Section title="Making 60 days stick">
        <ul className="space-y-1.5 text-[14px]">{STREAK_RULES.map((r) => <li key={r}>· {r}</li>)}</ul>
      </Section>
      {HEURISTICS.map((g) => (
        <Section key={g.group} title={g.group}>
          <ul className="space-y-2 text-[14px]">{g.items.map((i) => <li key={i.name}><b>{i.name}.</b> {i.rule}</li>)}</ul>
        </Section>
      ))}
    </>
  );
}
