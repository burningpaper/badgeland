/**
 * A glossy toy-plastic badge, drawn entirely in CSS from the design notes:
 * an outer shell (.b) with a hard lip underneath, a raised face (.f) with a
 * gloss highlight, and a white silhouette icon. Shape tells you the level
 * (round, rounded square, shield); colour comes from the badge itself.
 */
import type { CSSProperties } from "react";
import { PLASTIC, plasticTriple } from "@/domain/colour";
import type { Level } from "@/domain/types";
import { SEED_ICONS } from "./icons";

export const LEVEL_RADIUS: Record<Level, string> = {
  1: "50%",
  2: "28%",
  3: "50% 50% 50% 50% / 38% 38% 62% 62%",
};

type BadgeProps = {
  level: Level;
  colour: string;
  /** Sanitised white-silhouette SVG markup, or null for the star placeholder. */
  iconSvg: string | null;
  size: number;
  locked?: boolean;
  label?: string;
  className?: string;
};

export function Badge({ level, colour, iconSvg, size, locked = false, label, className }: BadgeProps) {
  const tones = locked ? PLASTIC.locked : plasticTriple(colour);
  const icon = locked ? SEED_ICONS.lock : (iconSvg ?? SEED_ICONS.star);
  const style = {
    "--s": `${size}px`,
    "--d": `${Math.max(2, Math.round(size / 16))}px`,
    "--r": LEVEL_RADIUS[level],
    "--a": tones.highlight,
    "--b": tones.base,
    "--c": tones.shadow,
  } as CSSProperties;

  return (
    <div
      className={`b${className ? ` ${className}` : ""}`}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* Icons are sanitised before they are stored, and seed icons are our own. */}
      <div className="f" dangerouslySetInnerHTML={{ __html: icon }} />
    </div>
  );
}
