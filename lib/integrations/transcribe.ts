// Voice-memo transcription with OpenAI Whisper (Claude doesn't take audio input).
export async function transcribe(audio: Blob, filename: string) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set, so voice memos can't be transcribed yet.");
  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", process.env.OPENAI_TRANSCRIBE_MODEL || "whisper-1");
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Transcription failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { text: string };
  return data.text.trim();
}
