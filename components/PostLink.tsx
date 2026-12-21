"use client";
import { xIntent, linkedInIntent } from "./ui";

/** Opens X (or LinkedIn) with the text filled in, and tells Ripple you used it. */
export function PostLink({ text, to = "x", className, children, source }: { text: string; to?: "x" | "linkedin"; className?: string; children: React.ReactNode; source?: string }) {
  return (
    <a
      href={to === "x" ? xIntent(text) : linkedInIntent(text)}
      target="_blank"
      rel="noreferrer"
      className={className}
      onClick={() => {
        const body = JSON.stringify({ type: to === "x" ? "post_clicked" : "linkedin_clicked", data: { source: source ?? null, chars: text.length } });
        navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }));
      }}
    >
      {children}
    </a>
  );
}
