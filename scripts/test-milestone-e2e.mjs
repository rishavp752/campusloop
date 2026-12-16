import assert from "assert";

const BASE_URL = "http://localhost:3000";

async function testMilestoneE2E() {
  console.log("Testing Secret Admirer Milestone E2E & Security...");

  // 1. Sign in as demo student rohit_aec
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "rohit_aec",
      password: "StudentPassword2026!",
    }),
  });
  assert.strictEqual(loginRes.status, 200);
  const cookie = loginRes.headers.get("set-cookie");
  assert.ok(cookie);

  // 2. Fetch milestone status
  const milestoneRes = await fetch(`${BASE_URL}/api/secret-lover/milestone`, {
    headers: { Cookie: cookie },
  });
  assert.strictEqual(milestoneRes.status, 200);
  const milestoneData = await milestoneRes.json();
  console.log("Milestone status for rohit_aec:", milestoneData);
  assert.ok(typeof milestoneData.count === "number");
  assert.ok("eligibleMilestone" in milestoneData);
  assert.ok("currentTier" in milestoneData);

  // 3. Test unauthenticated request is blocked
  const unauthRes = await fetch(`${BASE_URL}/api/secret-lover/milestone`);
  assert.strictEqual(unauthRes.status, 401, "Unauthenticated GET should return 401");

  // 4. Test POST acknowledgment validation
  const invalidAckRes = await fetch(`${BASE_URL}/api/secret-lover/milestone`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ milestone: 999999 }), // not achieved
  });
  assert.strictEqual(invalidAckRes.status, 400, "Unachieved milestone acknowledgment must fail");

  console.log("✅ Secret Admirer Milestone E2E & Security validation PASSED!");
}

testMilestoneE2E();
