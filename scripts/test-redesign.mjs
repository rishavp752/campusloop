import assert from "assert";

const BASE_URL = "http://localhost:3000";

async function runTests() {
  console.log("🧪 STARTING CAMPUSLOOP REDESIGN & ANONYMOUS MESSAGING TEST SUITE...\n");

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

  // TEST 1: Public Discovery API
  try {
    const res = await fetch(`${BASE_URL}/api/discover`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.students));
    assert.ok(data.students.length > 0);
    pass("TEST 1: Public Discovery API works without authentication");
  } catch (e) {
    fail("TEST 1: Public Discovery API", e);
  }

  // TEST 2: Public Profile Sanitization
  try {
    const res = await fetch(`${BASE_URL}/api/users/rohit_aec`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.student.username, "rohit_aec");
    assert.strictEqual(data.student.passwordHash, undefined, "Password hash must NEVER be exposed");
    assert.strictEqual(data.student.recoveryKeyHash, undefined, "Recovery key must NEVER be exposed");
    pass("TEST 2: Public Profile returns sanitized student data");
  } catch (e) {
    fail("TEST 2: Public Profile Sanitization", e);
  }

  // TEST 3: Direct Registration WITHOUT Invitation Code
  const uniqueNum = Date.now().toString().slice(-6);
  const testUserA = `std_a_${uniqueNum}`;
  const testUserB = `std_b_${uniqueNum}`;
  let cookieA = "";
  let cookieB = "";
  let userAId = "";
  let userBId = "";
  let recoveryKeyA = "";

  try {
    const resA = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: testUserA,
        password: "Password2026!Secure",
        displayName: "Student Alpha",
        department: "Computer Science & Engineering",
        academicYear: "2nd Year",
        acceptTerms: true,
      }),
    });

    assert.strictEqual(resA.status, 200);
    const dataA = await resA.json();
    assert.ok(dataA.recoveryKey.startsWith("LOOP-"));
    recoveryKeyA = dataA.recoveryKey;
    userAId = dataA.user.id;
    const cookieHeaderA = resA.headers.get("set-cookie");
    if (cookieHeaderA) cookieA = cookieHeaderA.split(";")[0];
    pass("TEST 3: Direct Student A registration without invite code succeeds");
  } catch (e) {
    fail("TEST 3: Direct Registration A", e);
  }

  // Register Student B
  try {
    const resB = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: testUserB,
        password: "Password2026!Secure",
        displayName: "Student Beta",
        department: "Information Technology",
        academicYear: "3rd Year",
        acceptTerms: true,
      }),
    });

    assert.strictEqual(resB.status, 200);
    const dataB = await resB.json();
    userBId = dataB.user.id;
    const cookieHeaderB = resB.headers.get("set-cookie");
    if (cookieHeaderB) cookieB = cookieHeaderB.split(";")[0];
    pass("TEST 4: Direct Student B registration without invite code succeeds");
  } catch (e) {
    fail("TEST 4: Direct Registration B", e);
  }

  // TEST 5: Green Flag Voting
  try {
    const voteRes = await fetch(`${BASE_URL}/api/votes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({
        targetUserId: userBId,
        targetUsername: testUserB,
        type: "GREEN",
      }),
    });
    assert.strictEqual(voteRes.status, 200);
    const voteData = await voteRes.json();
    assert.strictEqual(voteData.userVote, "GREEN");
    assert.strictEqual(voteData.greenVotes, 1);
    pass("TEST 5: Green flag voting and calculation works");
  } catch (e) {
    fail("TEST 5: Green Flag Voting", e);
  }

  // TEST 6: Secret Admirer Token
  try {
    const admirerRes = await fetch(`${BASE_URL}/api/secret-lover`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({ targetUserId: userBId }),
    });
    assert.strictEqual(admirerRes.status, 200);
    const admirerData = await admirerRes.json();
    assert.strictEqual(admirerData.hasSent, true);
    assert.strictEqual(admirerData.secretLoverCount, 1);
    pass("TEST 6: Secret admirer token send works");
  } catch (e) {
    fail("TEST 6: Secret Admirer Token", e);
  }

  // ================= ANONYMOUS MESSAGING WORKFLOW =================
  let anonConvoId = "";

  // TEST 7: Send Anonymous Message 1 from Student A to Student B
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({
        targetUserId: userBId,
        initialMessage: "Hey! Loved your presentation in CSE lab yesterday.",
        senderAlias: "Library Ghost",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.conversationId);
    anonConvoId = data.conversationId;
    pass("TEST 7: Student A initiates anonymous message 1 with pseudonym 'Library Ghost'");
  } catch (e) {
    fail("TEST 7: Anonymous Message 1", e);
  }

  // TEST 8: Verify Recipient B sees conversation WITHOUT knowing Sender A's real username
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages`, {
      headers: { Cookie: cookieB },
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    const convo = data.conversations.find((c) => c.id === anonConvoId);
    assert.ok(convo, "Conversation must exist in recipient's inbox");
    assert.strictEqual(convo.senderAlias, "Library Ghost");
    assert.strictEqual(convo.partner.displayName, "Library Ghost");
    assert.strictEqual(convo.partner.username, "Library Ghost");
    assert.strictEqual(convo.partner.isAnonymous, true);
    assert.notStrictEqual(convo.partner.id, userAId, "Sender ID must NOT be leaked!");
    pass("TEST 8: Anonymous recipient inbox protects sender real identity");
  } catch (e) {
    fail("TEST 8: Anonymous Identity Protection", e);
  }

  // TEST 9: Student B sends reply 1
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieB,
      },
      body: JSON.stringify({ content: "Thank you so much! Who is this? Haha" }),
    });
    assert.strictEqual(res.status, 200);
    pass("TEST 9: Student B sends reply message 1");
  } catch (e) {
    fail("TEST 9: Anonymous Reply 1", e);
  }

  // TEST 10: Student A sends message 2
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({ content: "A secret for now! Just wanted to compliment your work." }),
    });
    assert.strictEqual(res.status, 200);
    pass("TEST 10: Student A sends message 2");
  } catch (e) {
    fail("TEST 10: Anonymous Message 2", e);
  }

  // TEST 11: Student B sends reply 2 (Total messages reached limit: 2 from A, 2 from B)
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieB,
      },
      body: JSON.stringify({ content: "Well, thank you! Hope you have a great semester." }),
    });
    assert.strictEqual(res.status, 200);
    pass("TEST 11: Student B sends reply message 2");
  } catch (e) {
    fail("TEST 11: Anonymous Reply 2", e);
  }

  // TEST 12: Student A tries to send Message 3 BEFORE mutual consent -> MUST BE BLOCKED (403)!
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({ content: "Message 3 without consent should fail" }),
    });
    assert.strictEqual(res.status, 403, "Sending message 3 without consent must return 403");
    const data = await res.json();
    assert.ok(data.error.includes("Initial message limit reached"));
    pass("TEST 12: Server strictly blocks message 3 before mutual continuation consent");
  } catch (e) {
    fail("TEST 12: Initial Limit Enforcement", e);
  }

  // TEST 13: Student A gives consent ("CONTINUE") -> Still locked because B has not consented
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}/consent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({ action: "CONTINUE" }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.myConsent, true);
    assert.strictEqual(data.isUnlocked, false, "Must remain locked until BOTH consent");

    // Verify sending message 3 still blocked
    const tryMsg = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({ content: "Still should be blocked" }),
    });
    assert.strictEqual(tryMsg.status, 403);
    pass("TEST 13: Single participant consent records agreement but keeps chat locked");
  } catch (e) {
    fail("TEST 13: Single Consent Test", e);
  }

  // TEST 14: Student B gives consent ("CONTINUE") -> NOW MUTUALLY UNLOCKED!
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}/consent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieB,
      },
      body: JSON.stringify({ action: "CONTINUE" }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.isUnlocked, true, "Must now be unlocked after both consent!");
    pass("TEST 14: Both participants agree to continue -> Chat successfully unlocked!");
  } catch (e) {
    fail("TEST 14: Mutual Consent Unlocking", e);
  }

  // TEST 15: Student A sends Message 3 AFTER unlocking -> MUST SUCCEED!
  try {
    const res = await fetch(`${BASE_URL}/api/anonymous-messages/${anonConvoId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieA,
      },
      body: JSON.stringify({ content: "Awesome, glad we both agreed to keep talking!" }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.message.isMine, true);
    pass("TEST 15: Unlimited messaging works after mutual consent unlock");
  } catch (e) {
    fail("TEST 15: Unlocked Messaging", e);
  }

  // TEST 16: Account Recovery Key Reset
  try {
    const res = await fetch(`${BASE_URL}/api/auth/recover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: testUserA,
        recoveryKey: recoveryKeyA,
        newPassword: "NewResetPassword2026!",
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    pass("TEST 16: Account recovery via master Recovery Key succeeds");
  } catch (e) {
    fail("TEST 16: Account Recovery", e);
  }

  console.log(`\n========================================`);
  console.log(`TEST SUMMARY: ${testPassed} PASSED, ${testFailed} FAILED`);
  console.log(`========================================\n`);

  if (testFailed > 0) {
    process.exit(1);
  }
}

runTests();
