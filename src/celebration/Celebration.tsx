"use client";
/**
 * Plays a recipe around its children (the badge or reward): an entrance
 * animation, up to three effects and an optional banner. With reduced motion
 * the children simply appear, with no particles and nothing looping.
 */
import type { ReactNode } from "react";
import { motion, useReducedMotion, type TargetAndTransition, type Transition } from "motion/react";
import { PLASTIC, plasticTriple } from "@/domain/colour";
import type { Level } from "@/domain/types";
import type { Effect, Recipe } from "./recipe";
import { CanvasEffect } from "./effects/canvas-effects";
import { Balloons, Rays, Sparkles, Stars } from "./effects/css-effects";

type Props = { recipe: Recipe; colour: string; level: Level; size: number; children: ReactNode };

type Entrance = { initial: TargetAndTransition; animate: TargetAndTransition; transition: Transition };

function entranceFor(recipe: Recipe): Entrance {
  const bounce = 0.35 + recipe.intensity * 0.1;
  switch (recipe.entrance) {
    case "drop":
      return { initial: { y: -420, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { type: "spring", bounce, duration: 0.9 } };
    case "spin":
      return {
        initial: { rotate: -540, scale: 0.2, opacity: 0 },
        animate: { rotate: 0, scale: 1, opacity: 1 },
        transition: { type: "spring", bounce: 0.3, duration: 1.1 },
      };
    case "zoom-burst":
      return {
        initial: { scale: 2.6, opacity: 0 },
        animate: { scale: 1, opacity: 1 },
        transition: { type: "spring", bounce, duration: 0.8 },
      };
    default:
      return { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: "spring", bounce, duration: 0.7 } };
  }
}

export function Celebration({ recipe, colour, level, size, children }: Props) {
  const reduced = useReducedMotion();
  if (reduced) return <div className="relative flex items-center justify-center">{children}</div>;

  const tones = plasticTriple(colour);
  const fallbackColours = [tones.highlight, tones.base, PLASTIC.sunshine.base, "#FFFFFF"];
  const coloursOf = (effect: Effect) => (effect.colours?.length ? effect.colours : fallbackColours);
  const entrance = entranceFor(recipe);
  const around = recipe.effects.filter((e) => e.kind === "rays" || e.kind === "sparkles");
  const across = recipe.effects.filter((e) => e.kind !== "rays" && e.kind !== "sparkles");

  return (
    <div className="relative flex items-center justify-center" data-level={level}>
      {across.map((effect, i) =>
        effect.kind === "confetti" || effect.kind === "fireworks" ? (
          <CanvasEffect
            key={i}
            kind={effect.kind}
            colours={coloursOf(effect)}
            density={effect.density}
            durationMs={effect.durationMs}
            intensity={recipe.intensity}
          />
        ) : effect.kind === "stars" ? (
          <Stars key={i} colours={coloursOf(effect)} density={effect.density} durationMs={effect.durationMs} size={size} />
        ) : (
          <Balloons key={i} colours={coloursOf(effect)} density={effect.density} durationMs={effect.durationMs} size={size} />
        ),
      )}
      {around.map((effect, i) =>
        effect.kind === "rays" ? (
          <Rays key={i} colours={coloursOf(effect)} density={effect.density} durationMs={effect.durationMs} size={size} />
        ) : (
          <Sparkles key={i} colours={coloursOf(effect)} density={effect.density} durationMs={effect.durationMs} size={size} />
        ),
      )}
      <motion.div initial={entrance.initial} animate={entrance.animate} transition={entrance.transition} className="relative z-20">
        {children}
      </motion.div>
      {recipe.banner && (
        <motion.div
          initial={{ scale: 0, rotate: -12 }}
          animate={{ scale: 1, rotate: -6 }}
          transition={{ delay: 0.45, type: "spring", bounce: 0.5 }}
          className="sw absolute -top-4 z-30 rounded-full px-5 py-1.5 font-display text-[26px] font-extrabold text-ink [--b:#FFC914] [--c:#C98A00] [--d:5px]"
        >
          {recipe.banner}
        </motion.div>
      )}
    </div>
  );
}
