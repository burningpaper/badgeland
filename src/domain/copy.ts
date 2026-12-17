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
