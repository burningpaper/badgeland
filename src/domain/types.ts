/** Shared vocabulary for Badgeworld's rules. Pure data — no database, no React. */
export type Level = 1 | 2 | 3;

/** What a reward is counting: one specific badge, or a category (optionally one level of it). */
export type RewardTarget =
  | { type: "badge"; badgeId: string }
  | { type: "category"; categoryId: string; level: Level | null };

/** The minimum an award needs to carry for reward counting. */
/** A badge earned, as reward counting sees it. */
export type CountableAward = { badgeId: string; categoryId: string; level: Level; awardedAt: Date };
