import { after } from "next/server";
import { fail, ok, route } from "@/lib/http";
import { ingestVoice, learnFrom } from "@/lib/pipeline";

export const maxDuration = 300;

// The browser uploads the recording to Blob first, then sends its URL here to transcribe and process.
export const POST = route(async (req: Request) => {
  const { audioUrl, transcript, prompt, slot } = (await req.json()) as { audioUrl?: string; transcript?: string | null; prompt?: string | null; slot?: string | null };
  if (!audioUrl || !new URL(audioUrl).hostname.endsWith(".blob.vercel-storage.com")) return fail("Missing recording.");
  const res = await fetch(audioUrl);
  if (!res.ok) return fail("Couldn't read the recording back from storage.");
  const audio = await res.blob();
  const ext = (audio.type.split("/")[1] || "webm").split(";")[0].replace("x-m4a", "m4a");
  const cap = await ingestVoice({ audio, filename: `memo.${ext}`, audioUrl, deviceTranscript: transcript?.slice(0, 50_000) ?? null, prompt: prompt ?? null, slot });
  after(() => learnFrom(cap.id));
  return ok(cap);
});
