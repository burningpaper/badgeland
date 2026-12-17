/**
 * Reward maths. A reward counts every matching badge earned since it was
 * added — including automatic level-ups and badges later used up by a
 * level-up — so the child's progress toward a reward only ever moves forward.
 * Badges from before the reward existed don't count: a new reward starts at 0.
 */
import type { CountableAward, RewardTarget } from "./types";

/** How many of these awards count toward a reward with this target, added at `countsFrom`. */
export function countMatching(awards: CountableAward[], target: RewardTarget, countsFrom: Date): number {
  return awards.filter((award) => award.awardedAt >= countsFrom && matches(award, target)).length;
}

function matches(award: CountableAward, target: RewardTarget): boolean {
  if (target.type === "badge") return award.badgeId === target.badgeId;
  if (award.categoryId !== target.categoryId) return false;
  return target.level === null || award.level === target.level;
}

/** How many times this reward should have unlocked, given the matching count. */
export function unlocksOwed(count: number, required: number, repeatable: boolean): number {
  const times = Math.floor(count / required);
  return repeatable ? times : Math.min(1, times);
}

export type RewardProgress = { current: number; required: number; toGo: number; complete: boolean };

/** Where the progress bar sits: toward the next unlock, or full for a finished one-off. */
export function rewardProgress(count: number, required: number, repeatable: boolean): RewardProgress {
  if (!repeatable && count >= required) {
    return { current: required, required, toGo: 0, complete: true };
  }
  const current = repeatable ? count % required : count;
  return { current, required, toGo: required - current, complete: false };
}
