export function OrbitMark({ size = 40, spin = false }: { size?: number; spin?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="om-planet" cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#ff8a95" />
          <stop offset="35%" stopColor="#d42a40" />
          <stop offset="100%" stopColor="#4a0812" />
        </radialGradient>
        <linearGradient id="om-gold" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#f6e7b8" />
          <stop offset="55%" stopColor="#d9c07f" />
          <stop offset="100%" stopColor="#8a6a2e" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="none" stroke="url(#om-gold)" strokeWidth="1.2" />
      <g className={spin ? "animate-orbit" : undefined}>
        <circle cx="32" cy="32" r="24" fill="none" stroke="url(#om-gold)" strokeWidth="0.6" strokeDasharray="1 3" opacity="0.7" />
        <circle cx="32" cy="8" r="1.6" fill="#f2dfa6" />
        <circle cx="56" cy="32" r="1.1" fill="#f2dfa6" />
      </g>
      <circle cx="32" cy="32" r="11" fill="url(#om-planet)" />
      <ellipse cx="32" cy="32" rx="19" ry="5.2" fill="none" stroke="url(#om-gold)" strokeWidth="1.3" transform="rotate(-18 32 32)" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display tracking-[0.34em] text-gilded ${className}`}>L&apos;ORBIT</span>
  );
}
