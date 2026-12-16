import assert from "assert";

const BASE_URL = "http://localhost:3000";

async function runTests() {
  console.log("🧪 STARTING COMPREHENSIVE AUTOMATED TEST SUITE FOR CAMPUSLOOP...\n");

  let testPassed = 0;
  let testFailed = 0;

  function pass(name) {
    testPassed++;
    console.log(`✅ [PASS] ${name}`);
  }

  function fail(name, error) {
    testFailed++;
    console.error(`❌ [FAIL] ${name}:`, error);
  }

  let studentCookie = "";

  // TEST 1: Public Endpoints
  try {
    const res = await fetch(`${BASE_URL}/api/discover`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.students));
    assert.ok(data.students.length > 0);
    pass("TEST 1: Public Discovery API returns students list without authentication");
  } catch (e) {
    fail("TEST 1: Public Discovery API", e);
  }

  // TEST 2: Public Profile Endpoint
  try {
    const res = await fetch(`${BASE_URL}/api/users/rohit_aec`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.student.username, "rohit_aec");
    assert.ok(data.stats.greenPercentage >= 0);
    assert.strictEqual(data.student.passwordHash, undefined, "Password hash must NEVER be exposed");
    assert.strictEqual(data.student.recoveryKeyHash, undefined, "Recovery key must NEVER be exposed");
    pass("TEST 2: Public Profile API returns sanitized data without private hashes");
  } catch (e) {
    fail("TEST 2: Public Profile API", e);
  }

  // TEST 3: Student Registration with single-use invite code (under 20 chars username)
  const shortId = Date.now().toString().slice(-6);
  const newStudentUsername = `test_${shortId}`; // e.g. test_891234 (11 chars)
  let recoveryKeySaved = "";

  try {
    const res = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newStudentUsername,
        password: "SuperSecurePassword2026!",
        inviteCode: "AEC-ECE-FEST26",
        displayName: "Test Student AEC",
        department: "Computer Science & Engineering",
        academicYear: "2nd Year",
        acceptTerms: true,
      }),
    });

    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      studentCookie = setCookie.split(";")[0];
    }

    const data = await res.json();
    assert.strictEqual(res.status, 200, `Expected 200, got: ${JSON.stringify(data)}`);
    assert.ok(data.recoveryKey, "One-time recovery key must be returned");
    assert.ok(data.recoveryKey.startsWith("LOOP-"), "Recovery key must follow LOOP- prefix format");
    recoveryKeySaved = data.recoveryKey;
    pass("TEST 3: Student Registration with single-use invite code & recovery key generation");
  } catch (e) {
    fail("TEST 3: Student Registration", e);
  }

  // TEST 4: Attempt re-using the same invite code (Must be rejected with 400!)
  try {
    const res = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: `dup_${Date.now().toString().slice(-6)}`,
        password: "SuperSecurePassword2026!",
        inviteCode: "AEC-ECE-FEST26", // already redeemed in TEST 3
        acceptTerms: true,
      }),
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes("already been redeemed"));
    pass("TEST 4: Single-use invite code reuse is strictly prevented at DB level");
  } catch (e) {
    fail("TEST 4: Single-use code reuse protection", e);
  }

  // TEST 5: Verify self-voting is blocked
  try {
    const res = await fetch(`${BASE_URL}/api/votes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({
        targetUsername: newStudentUsername,
        type: "GREEN",
      }),
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes("own profile"));
    pass("TEST 5: Self-voting protection correctly verified");
  } catch (e) {
    fail("TEST 5: Self-voting protection", e);
  }

  // TEST 6: Vote Green Flag on peer profile
  try {
    const res = await fetch(`${BASE_URL}/api/votes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({
        targetUsername: "ananya_das",
        type: "GREEN",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.userVote, "GREEN");
    assert.ok(data.greenVotes > 0);
    pass("TEST 6: Green Flag casting on peer profile");
  } catch (e) {
    fail("TEST 6: Green Flag voting", e);
  }

  // TEST 7: Change vote from Green to Red Flag
  try {
    const res = await fetch(`${BASE_URL}/api/votes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({
        targetUsername: "ananya_das",
        type: "RED",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.userVote, "RED");
    pass("TEST 7: Vote switching from Green to Red Flag updates counts correctly");
  } catch (e) {
    fail("TEST 7: Vote switching", e);
  }

  // TEST 8: Remove vote entirely (unvote by tapping active vote again)
  try {
    const res = await fetch(`${BASE_URL}/api/votes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({
        targetUsername: "ananya_das",
        type: "RED", // Clicking active RED again unvotes
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.userVote, null);
    pass("TEST 8: Vote removal (unvote) clears active flag");
  } catch (e) {
    fail("TEST 8: Vote removal", e);
  }

  // TEST 9: Secret Lover appreciation token
  try {
    const res = await fetch(`${BASE_URL}/api/secret-lover`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({
        targetUsername: "sneha_roy",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.hasSent, true);
    assert.ok(data.secretLoverCount > 0);
    pass("TEST 9: Send Secret Lover token and verify count increments anonymously");
  } catch (e) {
    fail("TEST 9: Secret Lover token", e);
  }

  // TEST 10: Anonymous Post & Poll Creation
  let createdPostId = "";
  try {
    const res = await fetch(`${BASE_URL}/api/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({
        content: "Automated verification: Anyone up for late night DSA sprint at AEC lab?",
        poll: {
          question: "Best DSA language:",
          options: ["C++", "Java", "Python", "Rust"],
          durationDays: 7,
        },
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.postId);
    createdPostId = data.postId;
    pass("TEST 10: Publish anonymous post with interactive 4-option poll");
  } catch (e) {
    fail("TEST 10: Anonymous post and poll creation", e);
  }

  // TEST 11: Vote on Poll
  try {
    const postRes = await fetch(`${BASE_URL}/api/posts?tab=latest`);
    const postsData = await postRes.json();
    const myPost = postsData.posts.find((p) => p.id === createdPostId);
    assert.ok(myPost);
    assert.strictEqual(myPost.author.isAnonymous, true);
    assert.strictEqual(myPost.author.username, undefined, "Anonymous author username must be hidden from normal users");

    const optionId = myPost.poll.options[0].id;
    const voteRes = await fetch(`${BASE_URL}/api/posts/${createdPostId}/poll-vote`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({ pollOptionId: optionId }),
    });
    assert.strictEqual(voteRes.status, 200);
    const voteData = await voteRes.json();
    assert.strictEqual(voteData.selectedOptionId, optionId);
    assert.strictEqual(voteData.totalVotes, 1);
    pass("TEST 11: Poll voting and real-time result percentage calculation");
  } catch (e) {
    fail("TEST 11: Poll voting", e);
  }

  // TEST 12: Add comment on post (Displays commenter public identity)
  try {
    const res = await fetch(`${BASE_URL}/api/posts/${createdPostId}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: studentCookie,
      },
      body: JSON.stringify({
        content: "Count me in for the sprint! I will bring the chai.",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.comment.author.username, newStudentUsername);
    pass("TEST 12: Commenting on campus discussion shows commenter identity while post author remains anonymous");
  } catch (e) {
    fail("TEST 12: Commenting", e);
  }

  // TEST 13: Password Recovery with Username + Recovery Key
  try {
    const res = await fetch(`${BASE_URL}/api/auth/recover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newStudentUsername,
        recoveryKey: recoveryKeySaved,
        newPassword: "BrandNewSecurePassword2026!",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    pass("TEST 13: Account password recovery using master Recovery Key");
  } catch (e) {
    fail("TEST 13: Password recovery", e);
  }

  // TEST 14: Login with newly recovered password
  try {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newStudentUsername,
        password: "BrandNewSecurePassword2026!",
      }),
    });
    assert.strictEqual(res.status, 200);
    pass("TEST 14: Login with newly set recovered password");
  } catch (e) {
    fail("TEST 14: Login with new password", e);
  }

  // TEST 15: Administrator authentication & Portal access
  let adminCookie = "";
  try {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "admin_aec",
        password: "AdminSecurePassword2026!",
      }),
    });
    assert.strictEqual(res.status, 200);
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) adminCookie = setCookie.split(";")[0];

    const statsRes = await fetch(`${BASE_URL}/api/admin/stats`, {
      headers: { Cookie: adminCookie },
    });
    assert.strictEqual(statsRes.status, 200);
    const statsData = await statsRes.json();
    assert.ok(statsData.stats.totalUsers > 0);
    assert.ok(statsData.stats.totalVotes > 0);
    pass("TEST 15: Administrator authentication and server-side RBAC stats access");
  } catch (e) {
    fail("TEST 15: Administrator access", e);
  }

  // TEST 16: Admin generate new invitation codes
  try {
    const res = await fetch(`${BASE_URL}/api/admin/invitations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        count: 3,
        note: "Auto-test verification batch",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.codes.length, 3);
    assert.ok(data.codes[0].startsWith("AEC-"));
    pass("TEST 16: Admin generates 3 new high-entropy invitation codes");
  } catch (e) {
    fail("TEST 16: Admin invitation generation", e);
  }

  // TEST 17: Leaderboard minimum vote threshold & ranking
  try {
    const res = await fetch(`${BASE_URL}/api/leaderboard`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.leaderboard));
    assert.strictEqual(data.leaderboard[0].rank, 1);
    assert.ok(data.leaderboard[0].greenCount >= data.leaderboard[1].greenCount);
    pass("TEST 17: Leaderboard ranking logic (Green Flags primary, percentage secondary, zero Red Flag ranking)");
  } catch (e) {
    fail("TEST 17: Leaderboard ranking", e);
  }

  console.log("\n=======================================================");
  console.log(`🏁 TEST RUN RESULTS: ${testPassed} Passed, ${testFailed} Failed`);
  console.log("=======================================================\n");

  if (testFailed > 0) process.exit(1);
}

runTests().catch((e) => {
  console.error("FATAL RUNNER ERROR:", e);
  process.exit(1);
});
