"use client";
/**
 * Confetti and fireworks, drawn by canvas-confetti on one full-screen canvas.
 * Bursts are scheduled across the effect's duration and all cancelled if the
 * celebration closes early.
 */
import { useEffect, useRef } from "react";
import confetti from "canvas-confetti";

type Props = { kind: "confetti" | "fireworks"; colours: string[]; density: 1 | 2 | 3; durationMs: number; intensity: 1 | 2 | 3 };

export function CanvasEffect({ kind, colours, density, durationMs, intensity }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const fire = confetti.create(canvas.current, { resize: true, useWorker: false });
    const timers: number[] = [];
    const at = (ms: number, burst: () => void) => timers.push(window.setTimeout(burst, ms));
    const particles = 40 * density * intensity;

    if (kind === "confetti") {
      at(0, () => fire({ particleCount: particles * 2, spread: 100, startVelocity: 45, origin: { y: 0.45 }, colors: colours }));
      for (let t = 450; t < durationMs - 600; t += 700) {
        at(t, () => fire({ particleCount: particles / 2, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: colours }));
        at(t, () => fire({ particleCount: particles / 2, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: colours }));
      }
    } else {
      let i = 0;
      for (let t = 0; t < durationMs - 500; t += 520 - density * 90) {
        const x = 0.15 + ((i * 0.618) % 0.7);
        const y = 0.15 + ((i * 0.37) % 0.35);
        at(t, () =>
          fire({ particleCount: particles, spread: 360, startVelocity: 28, gravity: 0.7, ticks: 120, origin: { x, y }, colors: colours }),
        );
        i++;
      }
    }
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      fire.reset();
    };
  }, [kind, colours, density, durationMs, intensity]);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-10 h-full w-full" />;
}
