/** Shared vocabulary for Badgeworld's rules. Pure data — no database, no React. */
export type Level = 1 | 2 | 3;

/**
 * How often a badge can be earned: up to N times a day, any time at all, or
 * just once ever — a special occasion like a first day of school.
 */
export const BADGE_KINDS = ["daily", "perennial", "once"] as const;
export type BadgeKind = (typeof BADGE_KINDS)[number];

/** What a reward is counting: one specific badge, or a category (optionally one level of it). */
export type RewardTarget =
  | { type: "badge"; badgeId: string }
  | { type: "category"; categoryId: string; level: Level | null };

/** The minimum an award needs to carry for reward counting. */
/** A badge earned, as reward counting sees it. */
export type CountableAward = { badgeId: string; categoryId: string; level: Level; awardedAt: Date };
