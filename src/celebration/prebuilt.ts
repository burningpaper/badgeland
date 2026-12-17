/**
 * The built-in celebrations: two or three per level, growing in drama with
 * the level. Every badge starts on one of these; Claude can add more later.
 */
import type { Level } from "@/domain/types";
import type { Recipe } from "./recipe";

export type PrebuiltAnimation = { key: string; name: string; levelHint: Level; recipe: Recipe };

const GOLD = ["#FFC914", "#FFE680", "#FFFFFF"];
const PARTY = ["#FFC914", "#1A7BFF", "#E8212E", "#1FB34A", "#7B3FF2"];

export const PREBUILT: PrebuiltAnimation[] = [
  {
    key: "starburst",
    name: "Starburst",
    levelHint: 1,
    recipe: {
      entrance: "pop",
      effects: [
        { kind: "rays", colours: GOLD, density: 2, durationMs: 3000 },
        { kind: "sparkles", colours: GOLD, density: 2, durationMs: 2200 },
      ],
      sound: "chime",
      intensity: 1,
    },
  },
  {
    key: "twinkle",
    name: "Twinkle",
    levelHint: 1,
    recipe: {
      entrance: "drop",
      effects: [{ kind: "stars", colours: ["#FFFFFF", "#FFE680", "#C5CCF5"], density: 2, durationMs: 2500 }],
      sound: "pop",
      intensity: 1,
    },
  },
  {
    key: "bubble-pop",
    name: "Bubble pop",
    levelHint: 1,
    recipe: {
      entrance: "pop",
      effects: [{ kind: "balloons", colours: PARTY, density: 1, durationMs: 3000 }],
      sound: "pop",
      intensity: 1,
    },
  },
  {
    key: "confetti-burst",
    name: "Confetti burst",
    levelHint: 2,
    recipe: {
      entrance: "zoom-burst",
      effects: [
        { kind: "confetti", colours: PARTY, density: 2, durationMs: 3500 },
        { kind: "rays", colours: GOLD, density: 2, durationMs: 3500 },
      ],
      banner: "LEVEL 2!",
      sound: "drumroll",
      intensity: 2,
    },
  },
  {
    key: "spin-up",
    name: "Spin up",
    levelHint: 2,
    recipe: {
      entrance: "spin",
      effects: [
        { kind: "sparkles", colours: GOLD, density: 3, durationMs: 3000 },
        { kind: "rays", colours: GOLD, density: 2, durationMs: 3000 },
      ],
      sound: "drumroll",
      intensity: 2,
    },
  },
  {
    key: "fireworks-finale",
    name: "Fireworks finale",
    levelHint: 3,
    recipe: {
      entrance: "zoom-burst",
      effects: [
        { kind: "fireworks", colours: PARTY, density: 3, durationMs: 5000 },
        { kind: "confetti", colours: PARTY, density: 3, durationMs: 4500 },
        { kind: "rays", colours: GOLD, density: 3, durationMs: 5000 },
      ],
      banner: "LEVEL 3!",
      sound: "fanfare",
      intensity: 3,
    },
  },
  {
    key: "grand-parade",
    name: "Grand parade",
    levelHint: 3,
    recipe: {
      entrance: "drop",
      effects: [
        { kind: "balloons", colours: PARTY, density: 3, durationMs: 5000 },
        { kind: "confetti", colours: PARTY, density: 3, durationMs: 4500 },
        { kind: "stars", colours: GOLD, density: 2, durationMs: 4500 },
      ],
      sound: "fanfare",
      intensity: 3,
    },
  },
];

/** "Reward unlocked": a Sunshine burst of confetti behind the gift. */
export const REWARD_RECIPE: Recipe = {
  entrance: "zoom-burst",
  effects: [
    { kind: "confetti", colours: PARTY, density: 3, durationMs: 4000 },
    { kind: "rays", colours: GOLD, density: 2, durationMs: 4000 },
  ],
  sound: "fanfare",
  intensity: 3,
};

/** Which prebuilt each level starts with. */
export const DEFAULT_FOR_LEVEL: Record<Level, string> = { 1: "starburst", 2: "confetti-burst", 3: "fireworks-finale" };
