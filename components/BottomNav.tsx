"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clapperboard, House, Search, SquarePlus } from "lucide-react";

export function BottomNav({ avatar }: { avatar?: string | null }) {
  const path = usePathname();
  const is = (p: string) => (p === "/" ? path === "/" : path.startsWith(p));
  const item = "flex h-12 flex-1 items-center justify-center";
  const stroke = (p: string) => (is(p) ? 2.6 : 1.8);
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] border-t border-line bg-white">
      <div className="flex">
        <Link href="/" className={item} aria-label="Home"><House size={27} strokeWidth={stroke("/")} /></Link>
        <Link href="/explore" className={item} aria-label="Radar: what's catching on"><Search size={27} strokeWidth={stroke("/explore")} /></Link>
        <Link href="/capture" className={item} aria-label="Capture"><SquarePlus size={27} strokeWidth={stroke("/capture")} /></Link>
        <Link href="/create" className={item} aria-label="Create this week"><Clapperboard size={27} strokeWidth={stroke("/create")} /></Link>
        <Link href="/profile" className={item} aria-label="Profile">
          <span className={`block h-[28px] w-[28px] overflow-hidden rounded-full ${is("/profile") ? "ring-2 ring-black ring-offset-1" : ""}`}>
            {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full bg-gradient-to-br from-[#4150f7] via-[#8b5cf6] to-[#f0567a]" />}
          </span>
        </Link>
      </div>
    </nav>
  );
}
