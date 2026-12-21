"use client";
import { useState } from "react";
import { Wordmark } from "@/components/Logo";
import { api, Button, ErrorNote } from "@/components/ui";

export default function Login() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-10">
      <Wordmark />
      <form
        className="flex w-full flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            await api("/api/login", { method: "POST", json: { passcode: code } });
            const next = new URLSearchParams(location.search).get("next");
            location.href = next && next.startsWith("/") ? next : "/";
          } catch (e) {
            setErr((e as Error).message);
            setBusy(false);
          }
        }}
      >
        <input type="password" autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="Passcode" className="h-11 rounded-lg border border-line bg-soft/60 px-3 text-[15px] outline-none focus:border-muted" />
        <Button variant="primary" loading={busy} full className="h-11">Log in</Button>
        <ErrorNote error={err} />
      </form>
    </div>
  );
}
