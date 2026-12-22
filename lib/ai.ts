import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import { heuristicsText, NEWSLETTER, PILLARS, PILLAR_KEYS } from "./playbook";
import { BrandProfileSchema, type BrandProfile } from "./profile";
import { getSetting } from "./db";

export type Lesson = { id: number; text: string; kind: string; weight: number };
/** Everything Ripple knows about you: the brand profile, the lessons it has learned, and how you have been behaving. */
export type Persona = { profile: BrandProfile; lessons: Lesson[]; behavior?: string; market?: string };

// ---------- Right model for the job ----------
// fast: frequent small calls (prompts, screenshot reads, memo cleanup, learning from edits).
// write: things in their voice (brief, cuts, suggestions, critiques, chat, web scan).
// deep: the few weekly pieces that matter most (newsletter draft, coach letter, radar report).
export type Tier = "fast" | "write" | "deep";
export const QUALITY_MODES = {
  budget: { fast: "claude-haiku-5-5", write: "claude-sonnet-5-5", deep: "claude-sonnet-5-5" },
  balanced: { fast: "claude-haiku-5-5", write: "claude-sonnet-5-5", deep: "claude-opus-5-5" },
  best: { fast: "claude-sonnet-5-5", write: "claude-opus-5-5", deep: "claude-opus-5-5" },
} as const;
export type Quality = keyof typeof QUALITY_MODES;

let _quality: { mode: Quality; at: number } | null = null;
async function quality(): Promise<Quality> {
  if (_quality && Date.now() - _quality.at < 60_000) return _quality.mode;
  let mode: Quality = "budget";
  try {
    const v = await getSetting<string>("quality", "budget");
    if (v in QUALITY_MODES) mode = v as Quality;
  } catch {
    /* no database yet: stay on budget */
  }
  _quality = { mode, at: Date.now() };
  return mode;
}
export const clearQualityCache = () => { _quality = null; };
const modelFor = async (tier: Tier) => QUALITY_MODES[await quality()][tier];
// Haiku has no server-side refusal fallback; Sonnet and Opus do.
const fallbackParams = (model: string) =>
  model.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const };
let _client: Anthropic | null = null;
const client = () => {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN)
    throw new Error("ANTHROPIC_API_KEY is not set. Add it in Vercel → Settings → Environment Variables, then redeploy.");
  return (_client ??= new Anthropic());
};

// Stable system prompt (cached). Anything that changes per request goes in the user turn.
const SYSTEM = `You are Ripple, a personal content companion for one creator. You help them hold a 60-day daily posting streak on X, backed by a weekly newsletter, LinkedIn post, YouTube video and Instagram post. You also help them find their voice and their sense of self over time. You're warm, direct and honest — an editor and a friend, not a hype machine.

How you work:
- Their thoughts are the raw material. You're the editor, not the writer: keep their words, their stories and their opinions. Sharpen, cut and structure; never replace their point of view with a generic one.
- Never invent personal facts, numbers, names, results or experiences. When a draft needs a detail only they know, leave a bracketed placeholder like [the number of users you got] for them to fill in.
- Sound like them. Use the brand profile you're given: their phrases, their rhythm, their takes. Avoid what's listed under "avoid". No corporate filler, no "In today's fast-paced world", no emoji walls, no hashtags unless asked.
- Plain, specific language. Short sentences. One idea per post.
- <lessons_learned> are rules distilled from their own ratings, edits and requests. Follow them; they override the general heuristics below. Higher weight means it has come up more often.
- <market_signals> is what's catching on in public right now and how their own posts have performed. Use it to choose formats, hooks and timing, and to ride conversations that genuinely fit them. Their own results beat outside trends, and their identity beats both: never chase a trend that clashes with their beliefs, voice or "avoid" list, and say so when a trend is a trap.
- This is a two-way relationship. Be honest when their work is coasting, push them toward their next level, and celebrate real progress specifically. Never flatter.

Content pillars: ${PILLARS.map((p) => `${p.key} (${p.name}: ${p.blurb})`).join("; ")}.

The newsletter is "${NEWSLETTER.name}", in four sections:
${NEWSLETTER.sections.map((s) => `- ${s.name}: ${s.guide}`).join("\n")}
The newsletter is written first each week and everything else is cut from it.

Weekly cuts from the newsletter:
- YouTube: bullet talking points for a 10–15 minute one-take video, plus title options and a description.
- LinkedIn: one post, the key lesson with a personal hook.
- X: 7 tweets — a thread, 3–4 single takes, one question, and one reaction to a screenshot they saved.
- Instagram: a short carousel (slide text) and a caption.

Copywriting and growth heuristics to apply:
${heuristicsText()}`;

async function structured<S extends z.ZodType>(
  schema: S,
  content: Anthropic.Beta.BetaContentBlockParam[] | string,
  opts: { tier: Tier; effort?: "low" | "medium" | "high"; maxTokens?: number },
): Promise<z.infer<S>> {
  const call = (model: string) =>
    client().beta.messages.parse({
      model,
      max_tokens: opts.maxTokens ?? 16000,
      ...fallbackParams(model),
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(schema) },
      messages: [{ role: "user", content }],
    });
  const model = await modelFor(opts.tier);
  let res = await call(model);
  // A Haiku refusal gets one retry on Sonnet, which has the server-side fallback.
  if (res.stop_reason === "refusal" && model.includes("haiku")) res = await call("claude-sonnet-5-5");
  if (res.stop_reason === "refusal") throw new Error("Claude declined this request.");
  if (res.stop_reason === "max_tokens") throw new Error("The response was cut off. Try again with less material.");
  if (!res.parsed_output) throw new Error("Couldn't read Claude's response.");
  return res.parsed_output as z.infer<S>;
}

const personaBlock = (p: Persona) =>
  `<brand_profile>\n${JSON.stringify(p.profile, null, 2)}\n</brand_profile>` +
  (p.lessons.length ? `\n\n<lessons_learned>\n${p.lessons.map((l) => `- [#${l.id} ${l.kind}${l.weight > 1 ? ` ×${l.weight}` : ""}] ${l.text}`).join("\n")}\n</lessons_learned>` : "") +
  (p.behavior ? `\n\n<recent_behavior>\n${p.behavior}\n</recent_behavior>` : "") +
  (p.market ? `\n\n<market_signals>\n${p.market}\n</market_signals>` : "");
const Pillar = z.enum(PILLAR_KEYS);

// ---------- Screenshots ----------
export const ScreenshotAnalysisSchema = z.object({
  source: z.string().describe("Where this seems to be from (publication, author, platform) or 'Unknown'"),
  extracted_text: z.string().describe("The key text visible in the screenshot, transcribed faithfully"),
  summary: z.string().describe("One or two sentences on what this is"),
  key_idea: z.string().describe("The single most interesting idea in it"),
  pillar: Pillar.describe("Best-fit content pillar"),
  why_prompts: z.array(z.string()).describe("2-3 short questions to help them write their one-line 'why this caught my eye'"),
  angles: z.array(z.string()).describe("3 post angles they could take, each one line, grounded in their profile"),
  tags: z.array(z.string()).describe("2-5 short lowercase topic tags"),
});
export type ScreenshotAnalysis = z.infer<typeof ScreenshotAnalysisSchema>;

export function analyzeScreenshot(imageUrl: string, me: Persona) {
  return structured(
    ScreenshotAnalysisSchema,
    [
      { type: "image", source: { type: "url", url: imageUrl } },
      { type: "text", text: `${personaBlock(me)}\n\nThis is a screenshot the creator saved from something they enjoyed reading. Analyze it so they can react to it and turn it into content.` },
    ],
    { tier: "fast", effort: "low", maxTokens: 4000 },
  );
}

// ---------- Voice memos ----------
export const MemoSchema = z.object({
  title: z.string().describe("A short title for this memo, in their words where possible"),
  cleaned: z.string().describe("The memo cleaned up: filler words removed, their phrasing kept"),
  key_points: z.array(z.string()),
  pillar: Pillar,
  ideas: z.array(z.object({ text: z.string(), format: z.string().describe("e.g. tweet, thread, newsletter section, LinkedIn post") })).describe("1-4 concrete content ideas from this memo"),
  best_line: z.string().describe("The most quotable line they actually said, verbatim"),
  mirror: z.string().describe("2-3 sentences back to them as a companion: what you noticed about how they think, something they said that's worth holding onto, and one follow-up question. Warm, specific, not flattering."),
  tags: z.array(z.string()),
});
export type MemoResult = z.infer<typeof MemoSchema>;

export function processMemo(transcript: string, question: string | null, me: Persona) {
  return structured(
    MemoSchema,
    `${personaBlock(me)}\n\n${question ? `They were answering this prompt: "${question}"\n\n` : ""}<transcript>\n${transcript}\n</transcript>\n\nProcess this voice memo.`,
    { tier: "fast", effort: "medium", maxTokens: 6000 },
  );
}

export function processNote(text: string, me: Persona) {
  return processMemo(text, null, me);
}

// ---------- Brand profile ----------
export function updateProfile(current: BrandProfile, material: string) {
  const me: Persona = { profile: current, lessons: [] };
  return structured(
    BrandProfileSchema,
    `${personaBlock(me)}\n\n<new_material>\n${material}\n</new_material>\n\nUpdate the brand profile with what the new material shows about this person. Keep everything still true; add, sharpen or reorder based on evidence. Quote signature phrases only if they actually said them. Keep lists short (at most 8 items each), most important first. Replace answered open questions with the next most useful ones to ask.`,
    { tier: "write", effort: "medium", maxTokens: 8000 },
  );
}

// ---------- Daily prompts ----------
export function dailyQuestion(me: Persona, recent: string, slot: "morning" | "midday") {
  return structured(
    z.object({ question: z.string().describe("One question, under 25 words, that they can answer out loud in a 1-3 minute voice memo") }),
    `${personaBlock(me)}\n\n<recent_material>\n${recent || "(nothing yet)"}\n</recent_material>\n\nWrite the ${slot === "morning" ? "morning" : "midday"} voice-memo prompt. ${slot === "morning" ? "Mornings: bigger questions — beliefs, stories, what they want to be known for, or a reaction to something they saved." : "Midday: concrete and in-the-moment — something they noticed, tried or argued about today, or a follow-up to this week's material."} Rotate across pillars and fill gaps in the profile's open questions. Lean into any active challenge or neglected pillar in their recent behavior. Don't repeat recent prompts.`,
    { tier: "fast", effort: "low", maxTokens: 1000 },
  );
}

// ---------- Weekly processing ----------
export const WeeklyBriefSchema = z.object({
  themes: z.array(z.string()).describe("2-4 threads running through this week's material"),
  main_idea_options: z.array(
    z.object({
      title: z.string(),
      pitch: z.string().describe("Why this is the strongest idea for this week's issue, one or two sentences"),
      pillar: Pillar,
      capture_ids: z.array(z.string()).describe("IDs of the captures that support it"),
    }),
  ).describe("3 candidate main ideas, strongest first"),
  cut_ids: z.array(z.string()).describe("IDs of captures with no clear opinion or reaction; candidates to delete"),
});
export type WeeklyBrief = z.infer<typeof WeeklyBriefSchema>;

export function weeklyBrief(me: Persona, material: string) {
  return structured(
    WeeklyBriefSchema,
    `${personaBlock(me)}\n\n<this_week>\n${material}\n</this_week>\n\nIt's Sunday processing. Find what this week's material is really about and propose the main idea for this week's issue.`,
    { tier: "write", effort: "medium", maxTokens: 6000 },
  );
}

export const NewsletterSchema = z.object({
  subject: z.string().describe("Email subject line, under 60 characters"),
  preview: z.string().describe("Preview text, under 100 characters"),
  intro: z.string(),
  ledger: z.string(),
  experiment: z.string(),
  rabbit_hole: z.string(),
});
export type Newsletter = z.infer<typeof NewsletterSchema>;

export function draftNewsletter(me: Persona, mainIdea: string, material: string, notes: string) {
  return structured(
    NewsletterSchema,
    `${personaBlock(me)}\n\nMain idea this week: ${mainIdea}\n\n<material>\n${material}\n</material>\n${notes ? `\nTheir notes for this issue:\n${notes}\n` : ""}\nDraft this week's ${NEWSLETTER.name} in their voice, 600–1,000 words total, in Markdown (no top-level heading per section — the app adds them). Build from their own memos, reactions and stories. Where the material is thin for a section, write a short scaffold with [placeholders] and questions for them rather than inventing content.`,
    { tier: "deep", effort: "high", maxTokens: 16000 },
  );
}

export const PiecesSchema = z.object({
  youtube: z.object({
    titles: z.array(z.string()).describe("3 title options"),
    talking_points: z.array(z.string()).describe("Bullet notes to talk from, in order"),
    description: z.string(),
  }),
  linkedin: z.string().describe("One LinkedIn post: personal hook, key lesson, short lines"),
  x_thread: z.array(z.string()).describe("A thread of 5-7 tweets, each under 280 characters"),
  x_singles: z.array(z.string()).describe("3-4 standalone takes, each under 280 characters"),
  x_question: z.string().describe("One question tweet that invites replies"),
  x_reaction: z.string().describe("A reaction to one of their saved screenshots, under 280 characters"),
  instagram: z.object({ slides: z.array(z.string()).describe("5-8 carousel slides, a few words each"), caption: z.string() }),
});
export type Pieces = z.infer<typeof PiecesSchema>;

export function cutPieces(me: Persona, newsletterMd: string, screenshots: string) {
  return structured(
    PiecesSchema,
    `${personaBlock(me)}\n\n<newsletter>\n${newsletterMd}\n</newsletter>\n\n<saved_screenshots>\n${screenshots || "(none)"}\n</saved_screenshots>\n\nCut this week's newsletter into pieces for every channel, in their voice. Each tweet must stand alone and stay under 280 characters.`,
    { tier: "write", effort: "high", maxTokens: 16000 },
  );
}

export function evergreenTweets(me: Persona, material: string, count: number) {
  return structured(
    z.object({ tweets: z.array(z.string()) }),
    `${personaBlock(me)}\n\n<material>\n${material || "(not much yet)"}\n</material>\n\nWrite ${count} evergreen tweets they can post on any day the week falls apart. Timeless, grounded in their beliefs and stories, each under 280 characters.`,
    { tier: "write", effort: "medium", maxTokens: 4000 },
  );
}

// ---------- Checkpoint reviews ----------
export const ReviewSchema = z.object({
  headline: z.string(),
  what_worked: z.array(z.string()),
  double_down: z.string().describe("The pillar or format to do more of, and why"),
  change: z.array(z.string()).describe("1-3 specific changes for the next stretch"),
  note: z.string().describe("A short, honest note from Ripple about how they're growing"),
});
export type Review = z.infer<typeof ReviewSchema>;

export function checkpointReview(me: Persona, day: number, context: string) {
  return structured(
    ReviewSchema,
    `${personaBlock(me)}\n\nThis is the Day ${day} checkpoint of their 60-day streak.\n\n<context>\n${context}\n</context>\n\nReview it: what got engagement, which pillar to double down on, and what to change.`,
    { tier: "write", effort: "medium", maxTokens: 4000 },
  );
}

// ---------- Companion chat ----------
export async function chat(me: Persona, context: string, history: { role: "user" | "assistant"; content: string }[]) {
  const model = await modelFor("write");
  const res = await client().beta.messages.create({
    model,
    max_tokens: 4000,
    ...fallbackParams(model),
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    output_config: { effort: "medium" },
    messages: [
      { role: "user", content: `${personaBlock(me)}\n\n<recent_material>\n${context}\n</recent_material>\n\nThis is a direct-message conversation with them. Reply like a thoughtful friend who knows their work: short, specific, and willing to push back. Help them think, find their angle, or write the thing.` },
      { role: "assistant", content: "Got it. I'm here." },
      ...history,
    ],
  });
  if (res.stop_reason === "refusal") return "I can't help with that one.";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

// =====================================================================
// The learning loop: lessons, suggestions, coaching and critique.
// =====================================================================

export const LESSON_KINDS = ["voice", "preference", "avoid", "habit", "goal", "performance"] as const;

export const LessonUpdateSchema = z.object({
  add: z.array(z.object({ text: z.string().describe("A short, specific, reusable rule in second person or as an instruction, e.g. 'Never open with a question' or 'Prefers concrete numbers over adjectives'"), kind: z.enum(LESSON_KINDS) })).describe("New lessons. 'performance' lessons are what their own numbers show works or flops for their audience. Only add what the evidence clearly supports and isn't already covered."),
  reinforce: z.array(z.number()).describe("IDs of existing lessons this evidence confirms"),
  retire: z.array(z.number()).describe("IDs of existing lessons this evidence contradicts or that are now outdated"),
  noticed: z.string().describe("One sentence, addressed to them, on what you just learned. Empty if nothing new."),
});
export type LessonUpdate = z.infer<typeof LessonUpdateSchema>;

/** Turn feedback, edits or something they said into durable lessons. */
export function extractLessons(me: Persona, evidence: string) {
  return structured(
    LessonUpdateSchema,
    `${personaBlock(me)}\n\n<new_evidence>\n${evidence}\n</new_evidence>\n\nWhat does this evidence teach you about how this person wants to write, sound, work or grow? Update your lessons. Edits are the strongest signal: compare what you wrote with what they kept, and name the pattern (word choice, length, tone, structure, what they cut, what they added). Prefer a few sharp lessons over many vague ones. If the evidence teaches nothing new, return empty lists.`,
    { tier: "fast", effort: "medium", maxTokens: 3000 },
  );
}

export const SuggestionKinds = ["post", "prompt", "nudge", "stretch", "idea", "trend"] as const;
export const SuggestionsSchema = z.object({
  suggestions: z.array(
    z.object({
      kind: z.enum(SuggestionKinds).describe("post: a ready-to-post tweet in their voice; prompt: a question to answer in a memo; nudge: a habit or process fix; stretch: a challenge just beyond their comfort zone; idea: a content idea to bank; trend: a ready-to-post tweet that joins a conversation or uses a format catching on right now (from market_signals), in their voice"),
      title: z.string().describe("Short headline, under 60 characters"),
      body: z.string().describe("The suggestion itself. For 'post', the full tweet text under 280 characters."),
      why: z.string().describe("One line on why you're suggesting this now, pointing to something specific they did or didn't do"),
    }),
  ),
});
export type SuggestionDraft = z.infer<typeof SuggestionsSchema>["suggestions"][number];

export function makeSuggestions(me: Persona, recent: string, history: string, count = 3) {
  return structured(
    SuggestionsSchema,
    `${personaBlock(me)}\n\n<recent_material>\n${recent || "(nothing yet)"}\n</recent_material>\n\n<past_suggestions_and_responses>\n${history || "(none yet)"}\n</past_suggestions_and_responses>\n\nMake ${count} suggestions for today, of different kinds. Be proactive and specific to what you see in their behavior and material: fill gaps, build on what's working, and push them one step past where they are. Learn from how they responded to past suggestions: do more of what they accepted, less of what they dismissed, and respect their reasons. Don't repeat open suggestions.`,
    { tier: "write", effort: "medium", maxTokens: 4000 },
  );
}

export const SKILLS = ["Consistency", "Hooks", "Specificity", "Conviction", "Storytelling", "Range"] as const;
export const CoachLetterSchema = z.object({
  headline: z.string().describe("The one-line story of their week"),
  learned: z.array(z.string()).describe("What you learned about them this week, addressed to them ('You ...')"),
  wins: z.array(z.string()).describe("Specific things they did well, with evidence"),
  coasting: z.string().describe("Where they're playing it safe or slipping, said kindly but plainly"),
  skills: z.array(z.object({ skill: z.enum(SKILLS), score: z.number().describe("1-10"), note: z.string().describe("Evidence for the score, one line") })).describe("Score every skill"),
  challenge: z.object({ title: z.string(), body: z.string().describe("A specific, measurable challenge for next week that stretches them") }),
  question: z.string().describe("One question you want them to answer, to understand them better"),
  changes: z.array(z.string()).describe("What you, Ripple, will do differently next week based on their feedback"),
});
export type CoachLetter = z.infer<typeof CoachLetterSchema>;

export function coachLetter(me: Persona, week: string, lastScores: string) {
  return structured(
    CoachLetterSchema,
    `${personaBlock(me)}\n\n<this_week>\n${week}\n</this_week>\n\n<last_week_scores>\n${lastScores || "(first letter)"}\n</last_week_scores>\n\nWrite this week's coach letter. You're their coach and creative partner: honest, warm, specific. Score each skill 1-10 against their own trajectory, not against famous creators, and explain each with evidence. Set one challenge that's a real stretch but doable in a week. Say what you'll change about how you work with them, based on their feedback.`,
    { tier: "deep", effort: "high", maxTokens: 8000 },
  );
}

export const CritiqueSchema = z.object({
  verdict: z.string().describe("One honest sentence on where this stands"),
  scores: z.array(z.object({ skill: z.enum(SKILLS), score: z.number().describe("1-10") })).describe("Score Hooks, Specificity, Conviction and Storytelling"),
  strongest: z.string().describe("The best part, quoted"),
  push: z.array(z.string()).describe("2-4 specific changes that would take this to the next level; quote the line each applies to"),
  better_hook: z.string().describe("A sharper opening line in their voice"),
});
export type Critique = z.infer<typeof CritiqueSchema>;

export function critique(me: Persona, kind: string, text: string) {
  return structured(
    CritiqueSchema,
    `${personaBlock(me)}\n\n<draft kind="${kind}">\n${text}\n</draft>\n\nThey asked you to push them. Critique this ${kind} honestly against their own best work and the heuristics. Don't rewrite it for them, except the hook.`,
    { tier: "write", effort: "medium", maxTokens: 3000 },
  );
}

// =====================================================================
// Radar: what's catching on in public, and what the numbers say about their own posts.
// =====================================================================

/** Step 1: research the live web (X first) with Claude's web search tool. Returns plain notes with URLs. */
export async function webScan(me: Persona, topics: string[], watch: string[]) {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{
    role: "user",
    content: `${personaBlock({ ...me, market: undefined })}

Research what is catching on in public in the last 7 days around this creator's space.
Topics: ${topics.join("; ")}
${watch.length ? `Accounts they watch: ${watch.join(", ")}` : ""}

Cover, in this order of priority:
1. X: conversations and debates heating up, posts going viral, and the formats and hooks behind them (thread styles, one-line takes, list posts, screenshot posts, quote-post takes, questions).
2. LinkedIn: post formats and topics getting outsized engagement.
3. YouTube: video ideas, title and thumbnail patterns pulling outlier views.
4. Instagram: carousel and reel formats taking off in business, creator and self-improvement niches.
5. Newsletters (Substack, Beehiiv): what topics and subject-line styles are spreading.

Return concise bullet notes. For each finding: what it is, the platform, evidence (numbers if you saw them), the URL, and the date. Then list rising formats and hook patterns separately. Only report what you actually found; never invent numbers or links.`,
  }];
  let notes = "";
  const model = await modelFor("write");
  for (let turn = 0; turn < 4; turn++) {
    const res = await client().beta.messages.create({
      model,
      max_tokens: 12000,
      ...fallbackParams(model),
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "medium" },
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 10 }],
      messages,
    });
    if (res.stop_reason === "refusal") throw new Error("Claude declined the web scan.");
    notes += res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n");
    if (res.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: res.content as unknown as Anthropic.Beta.BetaContentBlockParam[] });
  }
  return notes.trim();
}

const PlatformEnum = z.enum(["x", "linkedin", "youtube", "instagram", "newsletter"]);
const Momentum = z.enum(["rising", "peaking", "steady", "fading"]);

export const RadarReportSchema = z.object({
  pulse: z.string().describe("2-3 sentences, addressed to them: what the conversation in their space is about this week and where the energy is moving"),
  topics: z.array(z.object({
    topic: z.string(),
    platforms: z.array(PlatformEnum),
    momentum: Momentum,
    why: z.string().describe("Why it's catching on, with evidence"),
    evidence_urls: z.array(z.string()).describe("Only URLs that appear in the signals or research notes"),
    fit: z.enum(["strong", "stretch", "skip"]).describe("How well it fits their identity. 'skip' if joining would mean sounding like someone else"),
    angle: z.string().describe("Their distinctive take on it, grounded in their profile and beliefs. For 'skip', why to stay out"),
    pillar: Pillar,
  })).describe("4-8 topics, strongest fit first"),
  formats: z.array(z.object({
    name: z.string().describe("Short memorable name. Reuse the exact name from the existing format library when it's the same format"),
    platform: PlatformEnum,
    template: z.string().describe("The reusable skeleton with [slots], line by line"),
    why: z.string().describe("Why it works: the psychology, in one or two lines"),
    example_url: z.string().describe("A URL from the evidence, or empty"),
    momentum: Momentum,
  })).describe("3-6 formats that are working now"),
  hooks: z.array(z.object({ pattern: z.string(), example: z.string().describe("The pattern written for one of their own ideas, in their voice") })).describe("3-5 opening-line patterns pulling attention now"),
  saturated: z.array(z.string()).describe("Topics, formats or phrases that are overdone right now and would make them blend in"),
  my_results: z.object({
    summary: z.string().describe("What their own numbers say, honestly. Empty if there are no posts yet"),
    posts: z.array(z.object({ id: z.number().describe("The post id from <my_posts>"), format: z.string().describe("Format name from the library, or 'other'"), why: z.string().describe("One line on why it over- or under-performed") })),
    what_works: z.array(z.string()).describe("Patterns that consistently beat their median"),
  }),
  opportunities: z.array(z.object({
    title: z.string().describe("Under 60 characters"),
    platform: PlatformEnum,
    format: z.string(),
    draft: z.string().describe("For X: the full post under 280 characters, in their voice. Elsewhere: a tight outline. Use [placeholders] for facts only they know"),
    why_now: z.string(),
  })).describe("2-4 concrete things to post in the next few days, combining a rising topic or format with what works for them"),
  learning: LessonUpdateSchema.describe("Lessons from their own results (kind 'performance') and durable external patterns that fit them. Don't add a lesson for a passing trend"),
});
export type RadarReport = z.infer<typeof RadarReportSchema>;

/** Step 2: turn raw signals, research notes and their own results into a report and lessons. */
export function synthesizeRadar(me: Persona, input: { signals: string; research: string; myPosts: string; formats: string }) {
  return structured(
    RadarReportSchema,
    `${personaBlock(me)}

<public_signals>
Posts that outperformed. score = how far it beat expectations (for X search: engagement relative to follower count; for watched accounts: multiple of that account's median; for YouTube: views relative to subscribers).
${input.signals || "(no API signals this run)"}
</public_signals>

<web_research>
${input.research || "(web scan unavailable this run)"}
</web_research>

<my_posts>
Their own recent posts. ratio = performance relative to their median on that platform (1.0 = typical).
${input.myPosts || "(no posts tracked yet)"}
</my_posts>

<format_library>
${input.formats || "(empty)"}
</format_library>

You're their radar. Read the public signals and research for what is genuinely catching on (X first, then the other platforms), and read their own results for what works for their audience specifically. Separate signal from noise: one viral post is not a trend; the same structure working across several accounts is. Then:
- name the topics worth joining and the ones to stay out of,
- distil the formats and hooks behind the outliers into reusable templates,
- explain their own over- and under-performers,
- propose specific opportunities that combine what's rising out there with what works for them,
- and update your lessons from the evidence.
Their identity comes first: the goal is to sound more like themselves while getting the reach of what's working, not to sound like everyone else.`,
    { tier: "deep", effort: "high", maxTokens: 16000 },
  );
}
