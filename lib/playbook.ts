// The rules Ripple writes by. Shown on the Playbook screen and fed to every AI prompt.

export const PILLARS = [
  { key: "ledger", name: "The Ledger", short: "Ledger", blurb: "Business teardowns: how something actually makes money and why it works." },
  { key: "experiment", name: "Experiments", short: "Experiment", blurb: "Things you tried, with what happened and what you'd change." },
  { key: "rabbit_hole", name: "Rabbit Holes", short: "Rabbit Hole", blurb: "What you can't stop thinking about this week." },
  { key: "personal", name: "Personal Story", short: "Story", blurb: "Moments, lessons and beliefs from your own life and work." },
] as const;
export type PillarKey = (typeof PILLARS)[number]["key"];
export const PILLAR_KEYS = PILLARS.map((p) => p.key) as [PillarKey, ...PillarKey[]];
export const pillarName = (k?: string | null) => PILLARS.find((p) => p.key === k)?.short ?? "Unsorted";

export const NEWSLETTER = {
  name: "Compound Interests",
  sections: [
    { key: "intro", name: "Intro", guide: "A short, personal open: what's on your mind this week and why it matters. Sets up the main idea. 80–150 words." },
    { key: "ledger", name: "The Ledger", guide: "A teardown of one business you find interesting: what it sells, how it makes money, the clever part, the risk, and the lesson anyone can steal. 250–450 words." },
    { key: "experiment", name: "The Experiment", guide: "Something you tried this week: the hypothesis, what you did, what happened, what you'd change. Honest about what didn't work. 150–250 words." },
    { key: "rabbit_hole", name: "The Rabbit Hole", guide: "Something you were obsessed with this week, and the one idea worth passing on. 120–220 words." },
  ],
} as const;
export type SectionKey = (typeof NEWSLETTER.sections)[number]["key"];

export const PIPELINE = [
  { step: "Capture", when: "Daily, under 2 min", detail: "Screenshots go to the Content Inbox album; thoughts go in as voice memos. Every screenshot gets one line on why it caught your eye — that line is the content." },
  { step: "Process", when: "Sunday, 30 min", detail: "Sort the week into pillars. Delete anything you can't react to. Keep the ones you have an opinion on. Pick one main idea." },
  { step: "Create once", when: "Sunday, 90–120 min", detail: "Write the newsletter first: one story or insight, 600–1,000 words. It's the source for everything else." },
  { step: "Cut it into pieces", when: "Sunday, 30–45 min", detail: "YouTube talking points, one LinkedIn post, 7 tweets (a thread, 3–4 single takes, a question, a screenshot reaction), and an Instagram carousel." },
  { step: "Schedule", when: "Sunday", detail: "Load the week into Typefully and Beehiiv. The streak stops depending on willpower because the posts are already queued. Keep 5–7 evergreen tweets for weeks that fall apart." },
  { step: "Film", when: "Monday or Tuesday, 60 min", detail: "One take of you talking through the newsletter from the bullet notes, 10–15 minutes." },
];

export const STREAK_RULES = [
  "A weak post still counts. A missed day doesn't.",
  "Mark the day off as soon as you post — the visible streak is the point.",
  "Review on days 14, 30 and 45: look at what got engagement and do more of that pillar.",
  "AI is your editor, not your writer. Your stories are what make it relatable.",
];

export const REVIEW_DAYS = [14, 30, 45, 60];

/** Viral content and copywriting heuristics. */
export const HEURISTICS: { group: string; items: { name: string; rule: string }[] }[] = [
  {
    group: "Hooks",
    items: [
      { name: "Lead with the conclusion", rule: "The first line is the most interesting true thing, not the setup. If it could open anyone's post, rewrite it." },
      { name: "Specific beats clever", rule: "Numbers, names, dates and dollar amounts. “$4M on a $40 product” beats “a surprising amount”." },
      { name: "Curiosity gap", rule: "Open a question the reader needs closed, then close it. Never bait without paying off." },
      { name: "Pattern interrupt", rule: "Contradict the obvious take, or put two unrelated things side by side (a hot dog stand and a SaaS company)." },
      { name: "Stakes in the first line", rule: "Say who wins, who loses, or what it costs." },
    ],
  },
  {
    group: "Structure",
    items: [
      { name: "One idea per post", rule: "If you need “also”, it's two posts. Bank the second one." },
      { name: "Problem → Agitate → Solve", rule: "Name the pain, make it felt, then give the way out." },
      { name: "Story → Lesson → Takeaway", rule: "A scene with a detail only you would know, then what it taught you, then what the reader should do." },
      { name: "The 4 U's", rule: "Useful, urgent, unique, ultra-specific. Score the hook on each; fix the weakest." },
      { name: "Short lines, white space", rule: "One thought per line on X and LinkedIn. Cut every word that doesn't earn its place." },
      { name: "End with a door", rule: "Close with a question, a strong stance, or a next step. Not “thoughts?”." },
    ],
  },
  {
    group: "Virality",
    items: [
      { name: "Shareable = says something for the sharer", rule: "People share what makes them look smart, early, or right. Write the post they'd want to be seen sharing." },
      { name: "Contrarian with receipts", rule: "Disagree with a popular belief, then show your evidence. Opinions without evidence read as noise." },
      { name: "Teardowns travel", rule: "“How X actually makes money” is a repeatable, searchable, saveable format. Make it a series." },
      { name: "Native to the platform", rule: "Threads and takes on X, a personal hook on LinkedIn, carousels and faces on Instagram, depth on YouTube." },
      { name: "Reply culture", rule: "10 minutes of real replies a day builds more than another post. Add a fact or a question, never “great post”." },
    ],
  },
  {
    group: "Building a following people belong to",
    items: [
      { name: "A clear belief", rule: "Stand for one idea you'll repeat for years. Your audience gathers around the belief, not the topics." },
      { name: "A common enemy", rule: "Name what you're against: an idea, a habit, a way of working. Never a person." },
      { name: "Shared language", rule: "Coin and reuse your own terms (“the Ledger”, “compound interests”). Insiders use the words; that's how they know they're in." },
      { name: "Rituals", rule: "The same things at the same time: the Sunday issue, the Monday video, the daily post. Consistency is the brand." },
      { name: "An origin story", rule: "Why you, why this, why now. Tell it in pieces, often." },
      { name: "Insider status", rule: "Give readers something early or behind the scenes. Make them feel like they're in it with you." },
      { name: "Show the work", rule: "Building in public turns followers into people rooting for you. Share the misses, not just the wins." },
    ],
  },
];

export function heuristicsText() {
  return HEURISTICS.map((g) => `## ${g.group}\n` + g.items.map((i) => `- ${i.name}: ${i.rule}`).join("\n")).join("\n\n");
}
