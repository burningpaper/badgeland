/**
 * The reward editor shows its target as two selects: what to count
 * ("badges of any level", "Level 2 badges", or one specific badge) and, for
 * the first kinds, which category. These two helpers translate between that
 * pair and the RewardTarget the server stores.
 */
import type { Level, RewardTarget } from "@/domain/types";

export type TargetChoice = "any" | `level-${Level}` | `badge:${string}`;

export function targetFromChoice(choice: TargetChoice, categoryId: string): RewardTarget {
  if (choice.startsWith("badge:")) return { type: "badge", badgeId: choice.slice("badge:".length) };
  if (choice === "any") return { type: "category", categoryId, level: null };
  return { type: "category", categoryId, level: Number(choice.slice("level-".length)) as Level };
}

export function choiceFromTarget(target: RewardTarget): { choice: TargetChoice; categoryId: string | null } {
  if (target.type === "badge") return { choice: `badge:${target.badgeId}`, categoryId: null };
  return { choice: target.level === null ? "any" : `level-${target.level}`, categoryId: target.categoryId };
}
