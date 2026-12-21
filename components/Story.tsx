import Link from "next/link";

export function Story({ href, label, seen, children, size = 78 }: { href: string; label: string; seen?: boolean; children: React.ReactNode; size?: number }) {
  return (
    <Link href={href} className="flex w-[84px] shrink-0 flex-col items-center gap-1">
      <span className={`rounded-full p-[3px] ${seen ? "ring-seen" : "ring-story"}`} style={{ width: size, height: size }}>
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-[3px] border-white bg-soft">{children}</span>
      </span>
      <span className="w-full truncate text-center text-[12px]">{label}</span>
    </Link>
  );
}
