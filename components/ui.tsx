"use client";
import { Check, Copy, LoaderCircle } from "lucide-react";
import { useState } from "react";

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.json !== undefined ? { "Content-Type": "application/json", ...init?.headers } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; loading?: boolean; full?: boolean };
export function Button({ variant = "secondary", loading, full, className = "", children, disabled, ...rest }: BtnProps) {
  const v = {
    primary: "bg-brand text-white active:bg-brand-press",
    secondary: "bg-soft text-ink active:bg-line",
    ghost: "text-brand",
  }[variant];
  return (
    <button {...rest} disabled={disabled || loading} className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50 ${v} ${full ? "w-full" : ""} ${className}`}>
      {loading && <LoaderCircle size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      className={className}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check size={15} /> : <Copy size={15} />}
      {done ? "Copied" : label}
    </Button>
  );
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>;
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`h-8 shrink-0 rounded-lg px-3 text-[13px] font-semibold ${active ? "bg-ink text-white" : "bg-soft text-ink"}`}>
      {children}
    </button>
  );
}

export function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="border-t border-line px-4 py-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Opens X's composer with text filled in. */
export const xIntent = (text: string) => `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
export const linkedInIntent = (text: string) => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;
