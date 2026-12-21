/** Small pieces of interface copy that depend on the numbers. */
import { dayLabel } from "./when";
import type { BadgeKind } from "./types";

export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th";
  return `${n}${suffix}`;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The forecast under the Award button: "This will be Sam's 5th Bedtime badge. It unlocks Movie night pick." */
export function awardForecast(
  childName: string,
  categoryName: string,
  nthInCategory: number,
  unlockedRewardNames: string[],
): string {
  const first = `This will be ${childName}'s ${ordinal(nthInCategory)} ${categoryName} badge.`;
  if (unlockedRewardNames.length === 0) return first;
  return `${first} It unlocks ${joinNames(unlockedRewardNames)}.`;
}

export type BadgeCountSubject = { badgeName: string } | { categoryName: string; level: 1 | 2 | 3 | null };

/**
 * How many of what a reward needs: "5 Bedtime badges", "1 Teeth first time
 * badge", "2 Level 2 Bedtime badges" — or, with `progress`, "4 of 5 Bedtime badges".
 */
export function badgeCount(required: number, subject: BadgeCountSubject, progress?: number): string {
  const name =
    "badgeName" in subject
      ? subject.badgeName
      : `${subject.level === null ? "" : `Level ${subject.level} `}${subject.categoryName}`;
  const amount = progress === undefined ? `${required}` : `${progress} of ${required}`;
  return `${amount} ${name} ${required === 1 ? "badge" : "badges"}`;
}

/** "3 days", "about 2 weeks", "about 3 months" — rough on purpose; it's a forecast. */
function roughDuration(days: number): string {
  if (days <= 7) return `${days} ${days === 1 ? "day" : "days"}`;
  if (days <= 56) return `about ${Math.ceil(days / 7)} weeks`;
  return `about ${Math.max(2, Math.round(days / 30))} months`;
}

/**
 * The hint under the Levels table: how soon, at the recent pace, a child
 * starting from nothing would reach Level 2 and Level 3 in a category.
 */
export function levelForecast(categoryName: string, perDay: number, l1ToL2: number, l2ToL3: number): string {
  if (!(perDay > 0)) {
    return `Once ${categoryName} badges start coming in, this shows how soon the first Level 2 and Level 3 land.`;
  }
  const weekly = perDay < 1;
  const rate = Math.max(1, Math.round(weekly ? perDay * 7 : perDay));
  const pace = `${rate} ${categoryName} ${rate === 1 ? "badge" : "badges"} a ${weekly ? "week" : "day"}`;
  const toL2 = roughDuration(Math.ceil(l1ToL2 / perDay));
  const toL3 = roughDuration(Math.ceil((l1ToL2 * l2ToL3) / perDay));
  return `At about ${pace}, the first Level 2 lands in ${toL2} and the first Level 3 in ${toL3}.`;
}

/** Under "Unlocks when…" for a reward that hasn't been saved yet. */
export const NEW_REWARD_COUNTING = "Only badges earned from now on count toward it.";

/** Which badges an existing reward counts, from the moment it was added. */
export function rewardCounting(countsFrom: Date, now: Date, timeZone: string): string {
  if (countsFrom.getTime() === 0) return "Every badge earned counts toward it."; // made before this rule existed
  const day = dayLabel(countsFrom, now, timeZone);
  return day === "today" ? "Counting badges earned since it was added today." : `Counting badges earned since ${day}.`;
}

/** The badge type as the admin list names it. */
export const BADGE_KIND_LABEL: Record<BadgeKind, string> = {
  daily: "Daily",
  perennial: "Anytime",
  once: "One time only",
};
