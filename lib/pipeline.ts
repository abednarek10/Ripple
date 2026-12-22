import { analyzeScreenshot, processMemo, updateProfile } from "./ai";
import { getPersona, track } from "./learning";
import { captureText, getCapture, getProfile, insertCapture, saveProfile, updateCapture, type Capture } from "./data";
import { db } from "./db";
import { transcribe } from "./integrations/transcribe";
import { today } from "./time";

export async function ingestScreenshot(imageUrl: string) {
  const cap = await insertCapture({ kind: "screenshot", image_url: imageUrl });
  await track("capture", { kind: "screenshot" });
  return analyzeCapture(cap);
}

export async function analyzeCapture(cap: Capture) {
  if (cap.kind !== "screenshot" || !cap.image_url) return cap;
  try {
    const analysis = await analyzeScreenshot(cap.image_url, await getPersona());
    return (await updateCapture(cap.id, { analysis, pillar: cap.pillar ?? analysis.pillar, tags: cap.tags.length ? cap.tags : analysis.tags })) ?? cap;
  } catch (e) {
    console.error("Screenshot analysis failed", e);
    return cap;
  }
}

export async function ingestVoice(opts: { audio: Blob; filename: string; audioUrl: string; deviceTranscript?: string | null; prompt: string | null; slot?: string | null }) {
  // Whisper when it's configured (more accurate); otherwise, or if it fails, the free transcript from your phone.
  let transcript = opts.deviceTranscript?.trim() ?? "";
  if (process.env.OPENAI_API_KEY) {
    try {
      transcript = await transcribe(opts.audio, opts.filename);
    } catch (e) {
      if (!transcript) throw e;
      console.error("Whisper failed; using the on-device transcript", e);
    }
  }
  if (!transcript)
    throw new Error("Your phone didn't pick up any words, so the memo couldn't be transcribed. Try again a little closer to the mic, or type it as a note. (Adding OPENAI_API_KEY turns on Whisper as a backup.)");
  return ingestText({ kind: "voice", text: transcript, audioUrl: opts.audioUrl, prompt: opts.prompt, slot: opts.slot });
}

export async function ingestText(opts: { kind: "voice" | "note"; text: string; audioUrl?: string; prompt: string | null; slot?: string | null }) {
  const profile = await getPersona();
  let result = null;
  try {
    result = await processMemo(opts.text, opts.prompt, profile);
  } catch (e) {
    console.error("Memo processing failed", e);
  }
  const cap = await insertCapture({
    kind: opts.kind,
    audio_url: opts.audioUrl ?? null,
    transcript: opts.kind === "voice" ? opts.text : null,
    body: opts.kind === "note" ? opts.text : null,
    prompt: opts.prompt,
    pillar: result?.pillar ?? null,
    tags: result?.tags ?? [],
    analysis: result,
  });
  await track("capture", { kind: opts.kind, slot: opts.slot ?? null, prompted: !!opts.prompt });
  if (opts.slot) {
    const sql = await db();
    await sql`update daily_prompts set answered_capture = ${cap.id} where day = ${today()} and slot = ${opts.slot}`;
  }
  return cap;
}

/** Teach the brand profile about a capture. Run in the background after a response. */
export async function learnFrom(captureId: string) {
  const cap = await getCapture(captureId);
  if (!cap) return;
  if (cap.kind === "screenshot" && !cap.why && !cap.thoughts) return; // nothing of theirs to learn from yet
  try {
    const next = await updateProfile(await getProfile(), captureText(cap));
    await saveProfile(next, `${cap.kind}:${cap.id}`);
  } catch (e) {
    console.error("Profile update failed", e);
  }
}
