/**
 * Decorative Egyptian line art shared by the sign-in card and the newsletter band: a gold divider with
 * an ankh, and a soft skyline of pyramids, palms and a temple over Nile waves. Purely decorative.
 */
export function AnkhDivider({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`flex items-center gap-3 text-[#D9A441] ${className}`}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D9A441]/70" />
      <svg viewBox="0 0 24 36" className="h-6 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <ellipse cx="12" cy="8" rx="5" ry="6.5" />
        <path d="M12 14.5V34M3 17.5h18" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D9A441]/70" />
    </div>
  );
}

export function EgyptSkyline({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 600 120" preserveAspectRatio="xMidYMax slice" className={className}>
      <defs>
        <linearGradient id="sky-gold" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#D9A441" stopOpacity="0.35" />
          <stop offset="1" stopColor="#D9A441" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <g fill="url(#sky-gold)">
        <path d="M20 92 62 44l42 48ZM84 92l30-34 30 34ZM128 92l20-22 20 22Z" />
        <path d="M188 92V60h4v-6h-8l10-8 10 8h-8v6h4v32ZM214 92V64h40v28h-6V72h-28v20Z" />
        <path d="M404 92V58c0-10 10-18 22-18s22 8 22 18v34ZM420 40V26h12v14ZM458 92V40h6v52ZM474 92V50h4v42Z" />
        <path d="M520 92 548 58l28 34Z" />
      </g>
      <g stroke="#D9A441" strokeOpacity="0.45" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M300 92V54M300 54c-12-2-20 4-24 10M300 54c10-6 20-4 26 2M300 54c-6-8-16-10-24-8M300 54c4-9 14-12 22-10" />
        <path d="M352 92V62M352 62c-10-2-17 3-20 8M352 62c9-5 17-3 22 2M352 62c-4-7-12-8-19-6" />
      </g>
      <path d="M0 96c80-14 160 14 240 2s160-18 240-4 100 10 120 6v20H0Z" fill="#D9A441" fillOpacity="0.55" />
      <path d="M0 104c90-12 180 12 270 2s170-14 250-2 60 6 80 4v12H0Z" fill="#0B2F4A" />
    </svg>
  );
}
