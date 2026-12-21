"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-3 p-6">
      <p className="text-[18px] font-semibold">Something went wrong</p>
      <p className="text-[14px] text-muted">{error.message}</p>
      <button onClick={reset} className="rounded-lg bg-soft px-4 py-2 text-[14px] font-semibold">Try again</button>
    </div>
  );
}
