/**
 * The effects drawn with plain CSS: rays and sparkles around the badge, and
 * stars and balloons across the whole screen. Positions come from simple
 * maths on the index (no randomness), so every play looks deliberate.
 */
import type { CSSProperties } from "react";

type EffectProps = { colours: string[]; density: 1 | 2 | 3; durationMs: number; size: number };

const GOLDEN_ANGLE = 137.508;

/** Sunburst rays around the badge, slowly turning, like the design's Collect screen. */
export function Rays({ colours, density, size }: EffectProps) {
  const count = 12 + density * 2;
  const ray = Math.round(size * 0.16);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div className="fx-spin relative" style={{ width: size * 1.6, height: size * 1.6 }}>
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i}
            className="fx-ray absolute top-1/2 left-1/2 rounded-full"
            style={
              {
                width: Math.max(8, Math.round(size * 0.04)),
                height: ray,
                background: colours[i % colours.length],
                transform: `translate(-50%, -50%) rotate(${(360 / count) * i}deg) translateY(-${size * 0.72}px)`,
                animationDelay: `${(i % 4) * 120}ms`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

const SPARKLE = "M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z";

/** Four-point sparkles that twinkle around the badge. */
export function Sparkles({ colours, density, size }: EffectProps) {
  const count = 3 + density * 3;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i * GOLDEN_ANGLE * Math.PI) / 180;
        const radius = size * (0.55 + (i % 3) * 0.12);
        const s = 14 + ((i * 7) % 4) * 8;
        return (
          <svg
            key={i}
            viewBox="0 0 24 24"
            width={s}
            height={s}
            className="fx-twinkle absolute top-1/2 left-1/2"
            style={{
              transform: `translate(calc(-50% + ${Math.cos(angle) * radius}px), calc(-50% + ${Math.sin(angle) * radius}px))`,
              animationDelay: `${(i * 180) % 1400}ms`,
            }}
          >
            <path d={SPARKLE} fill={colours[i % colours.length]} />
          </svg>
        );
      })}
    </div>
  );
}

const STAR = "M12 1 L15 9 L23 9 L17 14 L19 22 L12 17 L5 22 L7 14 L1 9 L9 9 Z";

/** Stars drifting down the whole screen. */
export function Stars({ colours, density, durationMs }: EffectProps) {
  const count = 10 + density * 8;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {Array.from({ length: count }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width={10 + (i % 4) * 6}
          height={10 + (i % 4) * 6}
          className="fx-fall absolute -top-8"
          style={{
            left: `${(i * 61) % 100}%`,
            animationDuration: `${durationMs * (0.6 + ((i * 13) % 5) / 10)}ms`,
            animationDelay: `${(i * 97) % 900}ms`,
          }}
        >
          <path d={STAR} fill={colours[i % colours.length]} />
        </svg>
      ))}
    </div>
  );
}

/** Balloons floating up from the bottom of the screen. */
export function Balloons({ colours, density, durationMs }: EffectProps) {
  const count = 4 + density * 4;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {Array.from({ length: count }, (_, i) => {
        const w = 44 + (i % 3) * 14;
        return (
          <div
            key={i}
            className="fx-rise absolute -bottom-40"
            style={{
              left: `${4 + ((i * 37) % 92)}%`,
              animationDuration: `${durationMs * (0.75 + ((i * 7) % 4) / 10)}ms`,
              animationDelay: `${(i * 140) % 1100}ms`,
            }}
          >
            <div
              className="rounded-[50%_50%_48%_48%]"
              style={{
                width: w,
                height: w * 1.2,
                background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,.7), ${colours[i % colours.length]} 45%)`,
              }}
            />
            <div className="mx-auto h-16 w-px bg-white/60" />
          </div>
        );
      })}
    </div>
  );
}
