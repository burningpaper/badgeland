/**
 * Levelling up: when a category has collected enough unconsumed badges of one
 * level, the oldest of them are swapped for one badge of the next level.
 * Oldest first, so the badges that have waited longest are the ones that graduate.
 */
export function planRollup(
  unconsumed: { id: string; awardedAt: Date }[],
  threshold: number | null,
): string[] | null {
  if (threshold === null || unconsumed.length < threshold) return null;
  return [...unconsumed]
    .sort((a, b) => a.awardedAt.getTime() - b.awardedAt.getTime())
    .slice(0, threshold)
    .map((award) => award.id);
}
