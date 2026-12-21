"use client";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export function TopBar({ title, right, back = true, sub }: { title: React.ReactNode; right?: React.ReactNode; back?: boolean; sub?: string }) {
  const router = useRouter();
  return (
    <header className="safe-top sticky top-0 z-20 bg-white/95 backdrop-blur">
      <div className="flex h-12 items-center gap-2 px-3">
        {back && (
          <button onClick={() => (history.length > 1 ? router.back() : router.push("/"))} aria-label="Back" className="-ml-1 p-1">
            <ChevronLeft size={30} strokeWidth={1.8} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[20px] font-bold leading-tight">{title}</h1>
          {sub && <p className="truncate text-xs text-muted">{sub}</p>}
        </div>
        {right}
      </div>
    </header>
  );
}
