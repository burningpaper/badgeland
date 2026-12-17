/** Small pieces of interface copy that depend on the numbers. */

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
