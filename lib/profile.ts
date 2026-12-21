import { z } from "zod/v4";

// "Who you are": Ripple's running model of your voice and brand. Rebuilt a little after every memo and screenshot.
export const BrandProfileSchema = z.object({
  summary: z.string().describe("2-3 sentences: who this person is as a creator, in plain words"),
  core_belief: z.string().describe("The one idea they keep coming back to, phrased as they would say it. Empty if not yet clear."),
  against: z.string().describe("What they push back on: an idea, habit or way of working (never a person). Empty if not yet clear."),
  themes: z.array(z.string()).describe("Recurring topics and obsessions, most frequent first"),
  voice_traits: z.array(z.string()).describe("How they sound: sentence length, humor, directness, vocabulary"),
  signature_phrases: z.array(z.string()).describe("Phrases and words they actually use, quoted from their memos"),
  avoid: z.array(z.string()).describe("Words, tones or moves that don't sound like them"),
  audience: z.string().describe("Who they seem to be talking to"),
  stories: z.array(z.string()).describe("Personal stories and experiences they've mentioned, one line each, usable as material"),
  shared_language: z.array(z.string()).describe("Terms they've coined or could own; the words insiders would use"),
  takes: z.array(z.string()).describe("Their strongest opinions so far, one line each"),
  open_questions: z.array(z.string()).describe("Things Ripple still doesn't know about them and should ask next"),
  evolution: z.string().describe("How their voice and focus have shifted recently; empty at the start"),
});
export type BrandProfile = z.infer<typeof BrandProfileSchema>;

export const EMPTY_PROFILE: BrandProfile = {
  summary: "Just getting started. Ripple will learn who you are from your memos and screenshots.",
  core_belief: "",
  against: "",
  themes: [],
  voice_traits: [],
  signature_phrases: [],
  avoid: [],
  audience: "",
  stories: [],
  shared_language: [],
  takes: [],
  open_questions: [
    "What do you want people to think of when they hear your name a year from now?",
    "What's a business you can't stop thinking about, and why?",
    "What's something most people in your field believe that you think is wrong?",
  ],
  evolution: "",
};
