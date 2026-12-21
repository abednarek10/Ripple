"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, Button } from "./ui";

export function MarkToday({ day, done }: { day: string; done: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={done ? "secondary" : "primary"}
      loading={busy}
      full
      onClick={async () => {
        setBusy(true);
        await api("/api/streak", { method: "POST", json: { day, done: !done } }).catch(() => {});
        router.refresh();
        setBusy(false);
      }}
    >
      {done ? "Posted today ✓  (undo)" : "I posted today"}
    </Button>
  );
}
