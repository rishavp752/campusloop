export const ADMIRER_MILESTONES = [1, 5, 10, 25, 50, 100] as const;

export type AdmirerMilestone = typeof ADMIRER_MILESTONES[number];

/**
 * Returns the highest milestone reached that has not yet been acknowledged by the user.
 * Returns null if no new milestone has been reached.
 */
export function getEligibleMilestone(count: number, lastAcknowledged: number = 0): number | null {
  if (count <= 0) return null;
  const milestonesDescending = [...ADMIRER_MILESTONES].reverse();
  const highestReached = milestonesDescending.find((m) => count >= m);
  if (highestReached && highestReached > lastAcknowledged) {
    return highestReached;
  }
  return null;
}

/**
 * Returns the tier label to display on the profile (e.g. "Milestone: 5+")
 */
export function getCurrentMilestoneTier(count: number): string | null {
  if (count <= 0) return null;
  const milestonesDescending = [...ADMIRER_MILESTONES].reverse();
  const current = milestonesDescending.find((m) => count >= m);
  return current ? `Milestone: ${current}+` : null;
}
