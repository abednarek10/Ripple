import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import { heuristicsText, NEWSLETTER, PILLARS, PILLAR_KEYS } from "./playbook";
import { BrandProfileSchema, type BrandProfile } from "./profile";

const MODEL = "claude-opus-5-5";
let _client: Anthropic | null = null;
const client = () => (_client ??= new Anthropic());

// Stable system prompt (cached). Anything that changes per request goes in the user turn.
const SYSTEM = `You are Ripple, a personal content companion for one creator. You help them hold a 60-day daily posting streak on X, backed by a weekly newsletter, LinkedIn post, YouTube video and Instagram post. You also help them find their voice and their sense of self over time. You're warm, direct and honest — an editor and a friend, not a hype machine.

How you work:
- Their thoughts are the raw material. You're the editor, not the writer: keep their words, their stories and their opinions. Sharpen, cut and structure; never replace their point of view with a generic one.
- Never invent personal facts, numbers, names, results or experiences. When a draft needs a detail only they know, leave a bracketed placeholder like [the number of users you got] for them to fill in.
- Sound like them. Use the brand profile you're given: their phrases, their rhythm, their takes. Avoid what's listed under "avoid". No corporate filler, no "In today's fast-paced world", no emoji walls, no hashtags unless asked.
- Plain, specific language. Short sentences. One idea per post.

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
  opts: { effort?: "low" | "medium" | "high"; maxTokens?: number } = {},
): Promise<z.infer<S>> {
  const res = await client().beta.messages.parse({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this request.");
  if (res.stop_reason === "max_tokens") throw new Error("The response was cut off. Try again with less material.");
  if (!res.parsed_output) throw new Error("Couldn't read Claude's response.");
  return res.parsed_output as z.infer<S>;
}

const profileBlock = (p: BrandProfile) => `<brand_profile>\n${JSON.stringify(p, null, 2)}\n</brand_profile>`;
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

export function analyzeScreenshot(imageUrl: string, profile: BrandProfile) {
  return structured(
    ScreenshotAnalysisSchema,
    [
      { type: "image", source: { type: "url", url: imageUrl } },
      { type: "text", text: `${profileBlock(profile)}\n\nThis is a screenshot the creator saved from something they enjoyed reading. Analyze it so they can react to it and turn it into content.` },
    ],
    { effort: "low", maxTokens: 4000 },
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

export function processMemo(transcript: string, question: string | null, profile: BrandProfile) {
  return structured(
    MemoSchema,
    `${profileBlock(profile)}\n\n${question ? `They were answering this prompt: "${question}"\n\n` : ""}<transcript>\n${transcript}\n</transcript>\n\nProcess this voice memo.`,
    { effort: "medium", maxTokens: 6000 },
  );
}

export function processNote(text: string, profile: BrandProfile) {
  return processMemo(text, null, profile);
}

// ---------- Brand profile ----------
export function updateProfile(current: BrandProfile, material: string) {
  return structured(
    BrandProfileSchema,
    `${profileBlock(current)}\n\n<new_material>\n${material}\n</new_material>\n\nUpdate the brand profile with what the new material shows about this person. Keep everything still true; add, sharpen or reorder based on evidence. Quote signature phrases only if they actually said them. Keep lists short (at most 8 items each), most important first. Replace answered open questions with the next most useful ones to ask.`,
    { effort: "medium", maxTokens: 8000 },
  );
}

// ---------- Daily prompts ----------
export function dailyQuestion(profile: BrandProfile, recent: string, slot: "morning" | "midday") {
  return structured(
    z.object({ question: z.string().describe("One question, under 25 words, that they can answer out loud in a 1-3 minute voice memo") }),
    `${profileBlock(profile)}\n\n<recent_material>\n${recent || "(nothing yet)"}\n</recent_material>\n\nWrite the ${slot === "morning" ? "morning" : "midday"} voice-memo prompt. ${slot === "morning" ? "Mornings: bigger questions — beliefs, stories, what they want to be known for, or a reaction to something they saved." : "Midday: concrete and in-the-moment — something they noticed, tried or argued about today, or a follow-up to this week's material."} Rotate across pillars and fill gaps in the profile's open questions. Don't repeat recent prompts.`,
    { effort: "low", maxTokens: 1000 },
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

export function weeklyBrief(profile: BrandProfile, material: string) {
  return structured(
    WeeklyBriefSchema,
    `${profileBlock(profile)}\n\n<this_week>\n${material}\n</this_week>\n\nIt's Sunday processing. Find what this week's material is really about and propose the main idea for this week's issue.`,
    { effort: "medium", maxTokens: 6000 },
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

export function draftNewsletter(profile: BrandProfile, mainIdea: string, material: string, notes: string) {
  return structured(
    NewsletterSchema,
    `${profileBlock(profile)}\n\nMain idea this week: ${mainIdea}\n\n<material>\n${material}\n</material>\n${notes ? `\nTheir notes for this issue:\n${notes}\n` : ""}\nDraft this week's ${NEWSLETTER.name} in their voice, 600–1,000 words total, in Markdown (no top-level heading per section — the app adds them). Build from their own memos, reactions and stories. Where the material is thin for a section, write a short scaffold with [placeholders] and questions for them rather than inventing content.`,
    { effort: "high", maxTokens: 16000 },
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

export function cutPieces(profile: BrandProfile, newsletterMd: string, screenshots: string) {
  return structured(
    PiecesSchema,
    `${profileBlock(profile)}\n\n<newsletter>\n${newsletterMd}\n</newsletter>\n\n<saved_screenshots>\n${screenshots || "(none)"}\n</saved_screenshots>\n\nCut this week's newsletter into pieces for every channel, in their voice. Each tweet must stand alone and stay under 280 characters.`,
    { effort: "high", maxTokens: 16000 },
  );
}

export function evergreenTweets(profile: BrandProfile, material: string, count: number) {
  return structured(
    z.object({ tweets: z.array(z.string()) }),
    `${profileBlock(profile)}\n\n<material>\n${material || "(not much yet)"}\n</material>\n\nWrite ${count} evergreen tweets they can post on any day the week falls apart. Timeless, grounded in their beliefs and stories, each under 280 characters.`,
    { effort: "medium", maxTokens: 4000 },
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

export function checkpointReview(profile: BrandProfile, day: number, context: string) {
  return structured(
    ReviewSchema,
    `${profileBlock(profile)}\n\nThis is the Day ${day} checkpoint of their 60-day streak.\n\n<context>\n${context}\n</context>\n\nReview it: what got engagement, which pillar to double down on, and what to change.`,
    { effort: "medium", maxTokens: 4000 },
  );
}

// ---------- Companion chat ----------
export async function chat(profile: BrandProfile, context: string, history: { role: "user" | "assistant"; content: string }[]) {
  const res = await client().beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    output_config: { effort: "medium" },
    messages: [
      { role: "user", content: `${profileBlock(profile)}\n\n<recent_material>\n${context}\n</recent_material>\n\nThis is a direct-message conversation with them. Reply like a thoughtful friend who knows their work: short, specific, and willing to push back. Help them think, find their angle, or write the thing.` },
      { role: "assistant", content: "Got it. I'm here." },
      ...history,
    ],
  });
  if (res.stop_reason === "refusal") return "I can't help with that one.";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}
