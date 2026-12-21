"use client";
import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RippleMark } from "@/components/Logo";
import { TopBar } from "@/components/TopBar";
import { api, ErrorNote } from "@/components/ui";
import { Feedback } from "@/components/Feedback";

type Msg = { id: number; role: "user" | "assistant"; content: string };
const STARTERS = ["Help me find an angle on something I saved this week", "What do I keep talking about?", "Turn my last memo into 5 tweets", "I don't feel like posting today"];

export function ChatClient({ initial }: { initial: Msg[] }) {
  const [msgs, setMsgs] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [msgs, busy]);

  const send = async (t: string) => {
    if (!t.trim() || busy) return;
    setErr(null);
    setMsgs((m) => [...m, { id: Date.now(), role: "user", content: t.trim() }]);
    setText("");
    setBusy(true);
    try {
      const { reply } = await api<{ reply: string }>("/api/chat", { method: "POST", json: { message: t } });
      setMsgs((m) => [...m, { id: Date.now() + 1, role: "assistant", content: reply }]);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="flex min-h-[calc(100dvh-5rem)] flex-col">
      <TopBar title={<span className="flex items-center gap-2"><RippleMark size={22} /> Ripple</span>} sub="Knows your memos, screenshots and voice" />
      <div className="flex-1 space-y-2 px-3 py-3">
        {msgs.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <RippleMark size={64} />
            <p className="text-[15px] font-semibold">Think out loud with Ripple</p>
            <div className="flex flex-col gap-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-full border border-line px-4 py-2 text-[14px]">{s}</button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
            <p className={`max-w-[80%] whitespace-pre-wrap rounded-3xl px-4 py-2.5 text-[15px] leading-snug ${m.role === "user" ? "bg-brand text-white" : "bg-soft"}`}>{m.content}</p>
            {m.role === "assistant" && <div className="mt-1 pl-3"><Feedback type="chat_reply" id={m.id} text={m.content} label="" /></div>}
          </div>
        ))}
        {busy && <p className="w-fit rounded-3xl bg-soft px-4 py-2.5 text-[15px] text-muted">…</p>}
        <ErrorNote error={err} />
        <div ref={end} />
      </div>
      <form
        className="sticky bottom-16 flex items-end gap-2 bg-white px-3 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} placeholder="Message…" className="max-h-32 min-h-[44px] flex-1 resize-none rounded-3xl border border-line px-4 py-2.5 text-[15px] outline-none" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
        <button aria-label="Send" disabled={!text.trim() || busy} className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white disabled:opacity-40"><ArrowUp size={20} /></button>
      </form>
    </div>
  );
}
