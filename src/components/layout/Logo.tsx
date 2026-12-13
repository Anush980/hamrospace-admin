/** The HamroSpace pin-and-house mark with the wordmark. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="10 0 80 98" width={(size * 80) / 98} height={size} aria-hidden>
        <path fill="#C8102E" d="M50 94C50 94 16 62 16 38a34 34 0 0 1 68 0C84 62 50 94 50 94Z" />
        <path fill="#fff" d="M50 22 71 39h-5v18H34V39h-5Z" />
        <rect x="45.5" y="43" width="9" height="14" rx="1.5" fill="#C8102E" />
      </svg>
      <div className="leading-none">
        <p className="text-lg font-extrabold tracking-tight text-ink">
          Hamro<span className="text-brand">Space</span>
        </p>
        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Admin</p>
      </div>
    </div>
  );
}
