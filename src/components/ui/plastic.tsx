/**
 * The plastic building blocks shared by every screen: buttons, pills, panels,
 * the progress tube and the night-sky backdrop. All of them are thin wrappers
 * over the CSS recipes in globals.css, so the look lives in one place.
 */
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { PLASTIC, plasticTriple } from "@/domain/colour";

type Tone = "sunshine" | "rocket" | "ghost" | "danger";

const TONE_VARS: Record<Exclude<Tone, "ghost" | "danger">, CSSProperties> = {
  sunshine: { "--b": PLASTIC.sunshine.base, "--c": PLASTIC.sunshine.shadow } as CSSProperties,
  rocket: { "--b": PLASTIC.rocket.base, "--c": PLASTIC.rocket.shadow } as CSSProperties,
};

type Size = "sm" | "md" | "lg";
type Shape = "pill" | "box";

const SIZE: Record<Size, string> = {
  sm: "min-h-11 px-4 text-[15px]",
  md: "min-h-12 px-6 text-[17px]",
  lg: "min-h-[60px] px-10 text-[19px]",
};
const SHAPE: Record<Shape, string> = { pill: "rounded-full", box: "rounded-[14px]" };

export function plasticButtonClass(tone: Tone, size: Size = "md", light = true, shape?: Shape): string {
  const base = [
    "inline-flex items-center justify-center gap-2 font-extrabold transition duration-150 select-none",
    "disabled:cursor-not-allowed disabled:opacity-50",
    SIZE[size],
    SHAPE[shape ?? (size === "lg" ? "pill" : "box")],
  ].join(" ");
  if (tone === "ghost") {
    return `${base} border-2 border-line bg-white text-ink hover:border-select hover:text-select active:scale-[0.98]`;
  }
  if (tone === "danger") {
    return `${base} border-2 border-[#E5B5AE] bg-white text-danger hover:bg-[#FDF1EF] active:scale-[0.98]`;
  }
  const text = tone === "sunshine" ? "text-ink" : "text-white";
  const lift = "[--d:5px] hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[3px] active:[--d:2px]";
  return `${base} sw ${light ? "sw-light" : ""} ${text} ${lift}`;
}

type ButtonProps = ComponentProps<"button"> & { tone?: Tone; size?: Size; shape?: Shape; onDark?: boolean };

export function PlasticButton({ tone = "sunshine", size = "md", shape, onDark = false, className, style, ...rest }: ButtonProps) {
  const toneStyle = tone === "sunshine" || tone === "rocket" ? TONE_VARS[tone] : undefined;
  return (
    <button
      className={`${plasticButtonClass(tone, size, !onDark, shape)} ${className ?? ""}`}
      style={{ ...toneStyle, ...style }}
      {...rest}
    />
  );
}

type LinkButtonProps = ComponentProps<typeof Link> & { tone?: Tone; size?: Size; shape?: Shape; onDark?: boolean };

export function PlasticLink({ tone = "sunshine", size = "md", shape, onDark = false, className, style, ...rest }: LinkButtonProps) {
  const toneStyle = tone === "sunshine" || tone === "rocket" ? TONE_VARS[tone] : undefined;
  return (
    <Link
      className={`${plasticButtonClass(tone, size, !onDark, shape)} ${className ?? ""}`}
      style={{ ...toneStyle, ...style }}
      {...rest}
    />
  );
}

/** Child-view pill (nav and filters). Active = Sunshine plastic; inactive = navy plastic or flat. */
export function pillStyle(active: boolean, flatWhenInactive = false): { className: string; style?: CSSProperties } {
  const base =
    "inline-flex min-h-11 items-center justify-center rounded-full px-5 font-display text-[18px] font-bold transition duration-150";
  if (active) {
    return {
      className: `${base} sw text-ink [--d:5px]`,
      style: { "--b": PLASTIC.sunshine.base, "--c": PLASTIC.sunshine.shadow } as CSSProperties,
    };
  }
  if (flatWhenInactive) return { className: `${base} text-white hover:bg-white/10` };
  return {
    className: `${base} sw text-white [--d:4px] hover:brightness-110`,
    style: { "--b": "#39417F", "--c": "#0C1030" } as CSSProperties,
  };
}

export function Panel({ children, className, ...rest }: ComponentProps<"section">) {
  return (
    <section className={`panel ${className ?? ""}`} {...rest}>
      {children}
    </section>
  );
}

/** The design's plastic progress tube. `value` is 0..1. */
export function ProgressTube({ value, colour, label }: { value: number; colour: string; label: string }) {
  const tones = plasticTriple(colour);
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className="tube"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <div
        className="sw"
        style={{ width: pct === 0 ? 0 : `max(${pct}%, 16px)`, "--b": tones.base, "--c": tones.shadow } as CSSProperties}
      />
    </div>
  );
}

/** The light-theme progress bar used on parent screens. */
export function FlatProgress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div
      className="h-2.5 overflow-hidden rounded-full bg-select-tint"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <div className="h-full rounded-full bg-select transition-[width] duration-700" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function NightSky({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`night-sky theme-dark min-h-dvh ${className ?? ""}`}>{children}</div>;
}

/** Small-caps section label, per the design's typography rules. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`m-0 text-[15px] font-extrabold uppercase tracking-[.05em] ${className ?? ""}`}>{children}</h2>
  );
}
