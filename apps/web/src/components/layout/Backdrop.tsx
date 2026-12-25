import { cn } from '@/lib/utils';

/**
 * Fondo animado de LifeOS: luces suaves en movimiento, ondas que viajan sin parar
 * y destellos que flotan. Es puramente decorativo y no captura clics.
 */

const WAVE_A = 'M0 190 C 240 90 480 90 720 190 C 960 290 1200 290 1440 190';
const WAVE_B = 'M0 205 C 200 285 420 285 700 198 C 980 111 1220 111 1440 205';

function Wave({ id, path, className }: { id: string; path: string; className?: string }) {
  return (
    <div className={cn('backdrop-wave', className)} aria-hidden>
      <div className="backdrop-wave-track">
        {[0, 1].map((copy) => (
          <svg key={copy} viewBox="0 0 1440 320" preserveAspectRatio="none" className="h-full w-1/2 shrink-0">
            <defs>
              <linearGradient id={`${id}-${copy}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${path} L1440 320 L0 320 Z`} fill={`url(#${id}-${copy})`} />
            <path d={path} fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          </svg>
        ))}
      </div>
    </div>
  );
}

interface SparkleDef {
  left: number;
  top: number;
  size: number;
  kind: 'star' | 'dot';
  tone: 'primary' | 'secondary' | 'fg';
  delay: number;
  duration: number;
}

const SPARKLES: SparkleDef[] = [
  { left: 7, top: 14, size: 11, kind: 'star', tone: 'primary', delay: -2, duration: 11 },
  { left: 22, top: 62, size: 3, kind: 'dot', tone: 'primary', delay: -7, duration: 9 },
  { left: 15, top: 84, size: 12, kind: 'star', tone: 'secondary', delay: -4, duration: 13 },
  { left: 34, top: 9, size: 3, kind: 'dot', tone: 'fg', delay: -1, duration: 12 },
  { left: 46, top: 76, size: 10, kind: 'star', tone: 'primary', delay: -9, duration: 15 },
  { left: 55, top: 19, size: 4, kind: 'dot', tone: 'secondary', delay: -5, duration: 10 },
  { left: 63, top: 47, size: 12, kind: 'star', tone: 'primary', delay: -3, duration: 14 },
  { left: 72, top: 11, size: 3, kind: 'dot', tone: 'fg', delay: -8, duration: 11 },
  { left: 79, top: 78, size: 14, kind: 'star', tone: 'secondary', delay: -6, duration: 16 },
  { left: 89, top: 33, size: 4, kind: 'dot', tone: 'primary', delay: -2, duration: 10 },
  { left: 93, top: 63, size: 11, kind: 'star', tone: 'primary', delay: -10, duration: 13 },
  { left: 5, top: 42, size: 9, kind: 'star', tone: 'primary', delay: -12, duration: 12 },
  { left: 40, top: 34, size: 3, kind: 'dot', tone: 'primary', delay: -4, duration: 9 },
  { left: 60, top: 89, size: 4, kind: 'dot', tone: 'fg', delay: -11, duration: 14 },
  { left: 27, top: 29, size: 2, kind: 'dot', tone: 'secondary', delay: -6, duration: 8 },
  { left: 84, top: 52, size: 2, kind: 'dot', tone: 'fg', delay: -3, duration: 9 },
];

const TONE_COLOR: Record<SparkleDef['tone'], string> = {
  primary: 'rgb(var(--c-primary))',
  secondary: 'rgb(var(--c-secondary))',
  fg: 'rgb(var(--c-fg))',
};

export function Backdrop({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('backdrop-root', className)}>
      <div className="backdrop-grid" />
      <div className="backdrop-glow backdrop-glow-a" />
      <div className="backdrop-glow backdrop-glow-b" />
      <div className="backdrop-glow backdrop-glow-c" />

      <Wave id="bd-wave-top" path={WAVE_B} className="backdrop-wave-top" />
      <Wave id="bd-wave-teal" path={WAVE_A} className="backdrop-wave-teal" />
      <Wave id="bd-wave-amber" path={WAVE_B} className="backdrop-wave-amber" />

      <div className="backdrop-sparkles">
        {SPARKLES.map((s, i) => {
          const color = TONE_COLOR[s.tone];
          return (
            <span
              key={i}
              className={cn('backdrop-sparkle', s.kind === 'star' ? 'backdrop-sparkle-star' : 'backdrop-sparkle-dot')}
              style={{
                left: `${s.left}%`,
                top: `${s.top}%`,
                width: s.size,
                height: s.size,
                color,
                animationDuration: `${s.duration}s`,
                animationDelay: `${s.delay}s`,
              }}
            >
              {s.kind === 'star' && (
                <svg viewBox="0 0 24 24" className="h-full w-full" fill="currentColor">
                  <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
                </svg>
              )}
            </span>
          );
        })}
      </div>

      <div className="backdrop-vignette" />
    </div>
  );
}
