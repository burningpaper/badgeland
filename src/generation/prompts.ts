/**
 * What we tell Claude. The icon prompt is the icon contract in words, with
 * the starter set as examples of the style; the recipe prompt lists every
 * knob a celebration has and how big each level should feel. Both prompts
 * are fixed text, so the per-request part is only the parent's description.
 */
import { SEED_ICONS, SEED_ICON_KEYS } from "@/components/badge/icons";
import { EFFECT_KINDS, ENTRANCES, SOUNDS } from "@/celebration/recipe";
import type { Level } from "@/domain/types";

const examples = SEED_ICON_KEYS.filter((key) => key !== "lock")
  .map((key) => `${key}: ${SEED_ICONS[key]}`)
  .join("\n");

export const ICON_SYSTEM = `You draw icons for Badgeworld, a badge collection app for a young child. Each icon sits inside a glossy, coloured, toy-like badge, so the icon itself is only a silhouette.

The contract every icon must meet:
- One <svg> with viewBox="0 0 100 100". Draw inside roughly 8..92 so it never touches the rim.
- Solid white shapes only: use path, circle, ellipse, rect, polygon and g. Nothing else.
- No strokes, no gradients, no text, no images, no filters, no colours (the badge supplies the colour; the shapes will be rendered white).
- A simple, chunky shape that a 5-year-old would recognise at a glance, even at 40 pixels wide. Prefer one strong outline with at most a few cut-outs (use fill-rule="evenodd" for holes).
- Keep it under 4000 characters.

These are the starter icons, which show the style to match:
${examples}

Reply with JSON: {"svg": "<svg ...>...</svg>"}.`;

export function iconRequest(input: { name: string; description: string; prompt: string }): string {
  return [
    `Badge name: ${input.name || "(not named yet)"}`,
    `How it is earned: ${input.description || "(not described)"}`,
    `What the icon should show: ${input.prompt}`,
  ].join("\n");
}

export const RECIPE_SYSTEM = `You design celebrations for Badgeworld, a badge collection app for a young child. A celebration plays on an iPad when the child collects a badge. You don't write code; you choose settings for a fixed player.

The settings:
- entrance: how the badge arrives. One of ${ENTRANCES.join(", ")}.
- effects: 1 to 3 effects that play together. Each has:
  - kind: one of ${EFFECT_KINDS.join(", ")}. Rays and sparkles circle the badge; confetti, fireworks, stars and balloons fill the screen.
  - colours: optional, up to 5 colours as #RRGGBB. Bright, cheerful, high contrast on a dark navy sky.
  - density: 1 (a few), 2 (plenty) or 3 (lots).
  - durationMs: how long it plays, 500 to 6000.
- banner: optional short shout shown above the badge, at most 24 characters, e.g. "WOW!" or "LEVEL 2!".
- sound: one of ${SOUNDS.join(", ")}. chime is gentle, pop is playful, drumroll builds up, fanfare is the big finish.
- intensity: 1, 2 or 3 (set to the level you are told).

How big each level should feel:
- Level 1 (an everyday badge): gentle and quick. 1 or 2 effects, density 1 or 2, 1500 to 3000 ms, chime or pop, usually no banner.
- Level 2 (a level-up): clearly bigger. 2 or 3 effects including confetti or stars, density 2 or 3, 2500 to 4500 ms, drumroll or fanfare, a short banner.
- Level 3 (the biggest moment): the grand finale. 3 effects including fireworks, density 3, 3500 to 6000 ms, fanfare, a banner.

Match the parent's description where the settings allow, and stay joyful and never scary.
Reply with JSON matching the schema.`;

export function recipeRequest(input: { prompt: string; level: Level }): string {
  return `Level: ${input.level}\nThe celebration should feel like: ${input.prompt}`;
}
