"use client";
import { uploadPresigned as upload } from "@vercel/blob/client";
import { ImagePlus, Mic, Square } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TopBar } from "@/components/TopBar";
import { api, Button, Chip, ErrorNote } from "@/components/ui";
import { Feedback } from "@/components/Feedback";
import type { Capture } from "@/lib/data";
import type { MemoResult } from "@/lib/ai";

type Mode = "voice" | "screenshots" | "note";
type Prompt = { slot: string; question: string; answered_capture: string | null };

export function CaptureClient() {
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>((params.get("mode") as Mode) || "voice");
  const slot = params.get("slot");
  return (
    <>
      <TopBar title="New capture" />
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
        <Chip active={mode === "voice"} onClick={() => setMode("voice")}>Voice memo</Chip>
        <Chip active={mode === "screenshots"} onClick={() => setMode("screenshots")}>Screenshots</Chip>
        <Chip active={mode === "note"} onClick={() => setMode("note")}>Quick note</Chip>
      </div>
      {mode === "voice" && <Voice slot={slot} override={params.get("q")} />}
      {mode === "screenshots" && <Screenshots />}
      {mode === "note" && <Note />}
    </>
  );
}

function usePrompt(slot: string | null) {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<Prompt[]>("/api/prompts")
      .then((ps) => setPrompt((slot ? ps.find((p) => p.slot === slot) : null) ?? ps.filter((p) => !p.answered_capture).at(-1) ?? ps.at(-1) ?? null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [slot]);
  return { prompt, loading };
}

function Result({ cap }: { cap: Capture }) {
  const a = cap.analysis as MemoResult | null;
  return (
    <div className="space-y-4 px-4 pb-6">
      {a ? (
        <>
          <div className="rounded-2xl bg-gradient-to-br from-[#eef0ff] via-[#f6efff] to-[#fff0f3] p-4">
            <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Ripple</p>
            <p className="text-[15px] leading-snug">{a.mirror}</p>
            <div className="mt-2"><Feedback type="memo_reflection" id={cap.id} text={a.mirror} label="Did I get you right?" /></div>
          </div>
          <div>
            <p className="mb-1 text-[13px] font-semibold text-muted">Best line</p>
            <p className="text-[17px] font-semibold">“{a.best_line}”</p>
          </div>
          <div>
            <p className="mb-1 text-[13px] font-semibold text-muted">Ideas from this</p>
            <ul className="space-y-2">
              {a.ideas.map((i, k) => (
                <li key={k} className="rounded-xl border border-line p-3 text-[14px]">
                  <span className="mr-1 text-[11px] font-semibold uppercase text-brand">{i.format}</span> {i.text}
                </li>
              ))}
            </ul>
            <div className="mt-2"><Feedback type="memo_ideas" id={cap.id} text={a.ideas.map((i) => i.text).join("\n")} label="Useful ideas?" /></div>
          </div>
        </>
      ) : (
        <p className="text-[14px] text-muted">Saved. Ripple couldn&apos;t process it just now; the transcript is kept.</p>
      )}
      <div className="flex gap-2">
        <Link href={`/c/${cap.id}`} className="flex-1 rounded-lg bg-soft py-2 text-center text-[14px] font-semibold">Open memo</Link>
        <Link href="/" className="flex-1 rounded-lg bg-brand py-2 text-center text-[14px] font-semibold text-white">Done</Link>
      </div>
    </div>
  );
}

// Free, on-device transcription (Safari and Chrome). Ripple uses it unless Whisper is configured, and as a backup if Whisper fails.
type Recognizer = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
function makeRecognizer(): Recognizer | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const r = new Ctor();
  r.lang = navigator.language || "en-US";
  r.continuous = true;
  r.interimResults = false;
  return r;
}

function Voice({ slot, override }: { slot: string | null; override: string | null }) {
  const fetched = usePrompt(override ? "__none__" : slot);
  const prompt: Prompt | null = override ? { slot: "", question: override, answered_capture: null } : fetched.prompt;
  const loading = !override && fetched.loading;
  const [state, setState] = useState<"idle" | "recording" | "processing" | "done">("idle");
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [cap, setCap] = useState<Capture | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const speech = useRef<Recognizer | null>(null);
  const heard = useRef<string[]>([]);
  const listening = useRef(false);

  function startListening() {
    const s = makeRecognizer();
    if (!s) return;
    heard.current = [];
    listening.current = true;
    s.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) heard.current.push(e.results[i][0].transcript.trim());
    };
    // iOS stops listening after a pause; pick back up while still recording.
    s.onend = () => { if (listening.current) try { s.start(); } catch { /* already running */ } };
    s.onerror = () => {};
    try { s.start(); speech.current = s; } catch { speech.current = null; }
  }

  function stopListening() {
    listening.current = false;
    const s = speech.current;
    if (!s) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => resolve();
      s.onend = done;
      setTimeout(done, 1500);
      try { s.stop(); } catch { done(); }
    });
  }

  async function start() {
    setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        void finish(new Blob(chunks.current, { type: r.mimeType || "audio/webm" }));
      };
      r.start(1000);
      rec.current = r;
      startListening();
      setSecs(0);
      timer.current = setInterval(() => setSecs((s) => s + 1), 1000);
      setState("recording");
    } catch {
      setErr("Ripple needs microphone access. Allow it in Settings → Safari (or your browser) and try again.");
    }
  }

  async function stop() {
    if (timer.current) clearInterval(timer.current);
    setState("processing");
    await stopListening();
    rec.current?.stop();
  }

  async function finish(audio: Blob) {
    try {
      const ext = audio.type.includes("mp4") ? "m4a" : "webm";
      const blob = await upload(`memos/memo.${ext}`, audio, { access: "public", handleUploadUrl: "/api/upload", contentType: audio.type.split(";")[0] });
      const c = await api<Capture>("/api/voice", { method: "POST", json: { audioUrl: blob.url, transcript: heard.current.join(" ").trim() || null, prompt: prompt?.question ?? null, slot: prompt?.slot || null } });
      setCap(c);
      setState("done");
    } catch (e) {
      setErr((e as Error).message);
      setState("idle");
    }
  }

  if (state === "done" && cap) return <Result cap={cap} />;
  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="flex flex-col items-center px-6 pt-6 text-center">
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">{prompt ? (prompt.slot === "morning" ? "This morning's question" : "This afternoon's question") : "Say what's on your mind"}</p>
      <p className="mb-3 min-h-[3em] text-[21px] font-semibold leading-snug">{loading ? "…" : prompt?.question ?? "Anything you've been thinking about. Half-formed is fine."}</p>
      <div className="mb-8 h-5">{prompt?.slot && state === "idle" && <Feedback type="daily_prompt" id={prompt.slot} text={prompt.question} label="Good question?" />}</div>
      {state === "recording" ? (
        <button onClick={stop} aria-label="Stop recording" className="flex h-24 w-24 items-center justify-center rounded-full bg-red-500 text-white shadow-lg">
          <Square size={34} className="fill-white" />
        </button>
      ) : (
        <button onClick={start} disabled={state === "processing"} aria-label="Start recording" className="ring-story flex h-24 w-24 items-center justify-center rounded-full p-[4px] disabled:opacity-50">
          <span className="flex h-full w-full items-center justify-center rounded-full border-4 border-white bg-white"><Mic size={36} /></span>
        </button>
      )}
      <p className="mt-4 h-5 text-[14px] text-muted">
        {state === "recording" ? `Recording · ${mm}` : state === "processing" ? "Transcribing and thinking…" : "Tap to record. 1–3 minutes is plenty."}
      </p>
      <div className="mt-6 w-full"><ErrorNote error={err} /></div>
    </div>
  );
}

function Screenshots() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    setErr(null);
    try {
      const urls: string[] = [];
      for (const [i, f] of files.entries()) {
        setProgress(`Uploading ${i + 1} of ${files.length}…`);
        const b = await upload(`screenshots/${f.name || "shot.png"}`, f, { access: "public", handleUploadUrl: "/api/upload" });
        urls.push(b.url);
      }
      // Analyze in small batches so each request stays well inside the time limit.
      for (let i = 0; i < urls.length; i += 4) {
        setProgress(`Reading screenshots ${i + 1}–${Math.min(i + 4, urls.length)} of ${urls.length}…`);
        await api("/api/captures", { method: "POST", json: { kind: "screenshot", urls: urls.slice(i, i + 4) } });
      }
      router.push("/inbox");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setProgress(null);
    }
  }

  return (
    <div className="space-y-4 px-4">
      <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-center">
        <ImagePlus size={40} strokeWidth={1.5} />
        <span className="text-[15px] font-semibold">{files.length ? `${files.length} selected` : "Choose screenshots"}</span>
        <span className="px-8 text-[13px] text-muted">Pick everything from your Content Inbox album at once.</span>
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
      </label>
      {files.length > 0 && (
        <div className="grid grid-cols-4 gap-1">
          {files.slice(0, 16).map((f, i) => (
            <img key={i} src={URL.createObjectURL(f)} alt="" className="aspect-square w-full object-cover" />
          ))}
        </div>
      )}
      <Button variant="primary" full className="h-11" disabled={!files.length} loading={!!progress} onClick={send}>
        {progress ?? "Add to inbox"}
      </Button>
      <ErrorNote error={err} />
      <p className="text-center text-[13px] text-muted">
        Want this automatic? <Link href="/profile/edit#shortcut" className="font-semibold text-brand">Set up the iOS Shortcut</Link>
      </p>
    </div>
  );
}

function Note() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [cap, setCap] = useState<Capture | null>(null);
  if (cap) return <Result cap={cap} />;
  return (
    <div className="space-y-3 px-4">
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="A thought, a take, a story. Rough is fine." className="min-h-[180px] w-full rounded-xl border border-line p-3 text-[15px] outline-none focus:border-muted" />
      <Button
        variant="primary"
        full
        className="h-11"
        loading={busy}
        disabled={!text.trim()}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            setCap(await api<Capture>("/api/captures", { method: "POST", json: { kind: "note", text } }));
          } catch (e) {
            setErr((e as Error).message);
          }
          setBusy(false);
        }}
      >
        Save note
      </Button>
      <ErrorNote error={err} />
    </div>
  );
}
