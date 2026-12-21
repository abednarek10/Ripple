// Ripple's mark: three concentric ripples.
export function RippleMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4150f7" />
          <stop offset="0.55" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#f0567a" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="4" fill="url(#rg)" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="url(#rg)" strokeWidth="2.4" opacity="0.8" />
      <circle cx="16" cy="16" r="14" fill="none" stroke="url(#rg)" strokeWidth="2" opacity="0.45" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-1.5">
      <RippleMark size={26} />
      <span className="text-[26px] font-semibold tracking-tight" style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: "italic" }}>
        Ripple
      </span>
    </span>
  );
}
