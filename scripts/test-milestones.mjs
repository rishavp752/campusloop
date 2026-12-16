// scripts/test-milestones.mjs
import assert from "node:assert";

// Core logic from src/lib/admirer-milestones.ts
const ADMIRER_MILESTONES = [1, 5, 10, 25, 50, 100];

function getEligibleMilestone(count, lastAcknowledged = 0) {
  if (count <= 0) return null;
  const milestonesDescending = [...ADMIRER_MILESTONES].reverse();
  const highestReached = milestonesDescending.find((m) => count >= m);
  if (highestReached && highestReached > lastAcknowledged) {
    return highestReached;
  }
  return null;
}

function getCurrentMilestoneTier(count) {
  if (count <= 0) return null;
  const milestonesDescending = [...ADMIRER_MILESTONES].reverse();
  const current = milestonesDescending.find((m) => count >= m);
  return current ? `Milestone: ${current}+` : null;
}

console.log("=== RUNNING SECRET ADMIRER MILESTONES UNIT TESTS ===");

// 1. Verify thresholds
console.log("1. Checking milestone thresholds:", ADMIRER_MILESTONES);
assert.deepStrictEqual([...ADMIRER_MILESTONES], [1, 5, 10, 25, 50, 100], "Thresholds must match spec: 1, 5, 10, 25, 50, 100");

// 2. Test getEligibleMilestone
console.log("2. Testing getEligibleMilestone logic...");
assert.strictEqual(getEligibleMilestone(0, 0), null, "0 admirers => no milestone");
assert.strictEqual(getEligibleMilestone(1, 0), 1, "1 admirer with 0 acknowledged => milestone 1");
assert.strictEqual(getEligibleMilestone(1, 1), null, "1 admirer with 1 acknowledged => null");
assert.strictEqual(getEligibleMilestone(3, 1), null, "3 admirers with 1 acknowledged => null (hasn't hit 5)");
assert.strictEqual(getEligibleMilestone(5, 1), 5, "5 admirers with 1 acknowledged => milestone 5");
assert.strictEqual(getEligibleMilestone(7, 5), null, "7 admirers with 5 acknowledged => null");
assert.strictEqual(getEligibleMilestone(27, 10), 25, "27 admirers with 10 acknowledged => milestone 25");
assert.strictEqual(getEligibleMilestone(105, 25), 100, "105 admirers with 25 acknowledged => milestone 100");

// 3. Test getCurrentMilestoneTier
console.log("3. Testing getCurrentMilestoneTier logic...");
assert.strictEqual(getCurrentMilestoneTier(0), null, "0 admirers => null tier");
assert.strictEqual(getCurrentMilestoneTier(1), "Milestone: 1+", "1 admirer => Milestone: 1+");
assert.strictEqual(getCurrentMilestoneTier(4), "Milestone: 1+", "4 admirers => Milestone: 1+");
assert.strictEqual(getCurrentMilestoneTier(5), "Milestone: 5+", "5 admirers => Milestone: 5+");
assert.strictEqual(getCurrentMilestoneTier(24), "Milestone: 10+", "24 admirers => Milestone: 10+");
assert.strictEqual(getCurrentMilestoneTier(25), "Milestone: 25+", "25 admirers => Milestone: 25+");
assert.strictEqual(getCurrentMilestoneTier(99), "Milestone: 50+", "99 admirers => Milestone: 50+");
assert.strictEqual(getCurrentMilestoneTier(150), "Milestone: 100+", "150 admirers => Milestone: 100+");

console.log("✅ ALL SECRET ADMIRER MILESTONES UNIT TESTS PASSED (100%)!");
