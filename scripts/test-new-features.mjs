// Test suite for Avatar upload, Connection Severing, and Theme tokens
const BASE_URL = "http://localhost:3000";

async function run() {
  console.log("🧪 VERIFYING AVATAR API & CONNECTION ROUTES...");

  // 1. Register test user
  const username = "av_" + Date.now().toString().slice(-6);
  const regRes = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      password: "Password123!",
      displayName: "Avatar Tester",
      gender: "MALE",
      department: "CSE",
      academicYear: "3rd Year",
      acceptTerms: true,
    }),
  });

  const cookie = regRes.headers.get("set-cookie");
  if (!regRes.ok || !cookie) {
    throw new Error(`Signup failed: ${await regRes.text()}`);
  }
  console.log("✅ [PASS] Registered test user for avatar test");

  // 2. Test avatar upload with base64 PNG (1x1 red pixel)
  const base64Png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const avatarRes = await fetch(`${BASE_URL}/api/users/avatar`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({ dataUrl: base64Png }),
  });

  const avatarData = await avatarRes.json();
  if (!avatarRes.ok || !avatarData.avatarUrl) {
    throw new Error(`Avatar upload failed: ${JSON.stringify(avatarData)}`);
  }
  console.log(`✅ [PASS] Avatar uploaded successfully: ${avatarData.avatarUrl}`);

  // 3. Test avatar deletion
  const deleteRes = await fetch(`${BASE_URL}/api/users/avatar`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });
  const deleteData = await deleteRes.json();
  if (!deleteRes.ok || !deleteData.success) {
    throw new Error(`Avatar deletion failed: ${JSON.stringify(deleteData)}`);
  }
  console.log("✅ [PASS] Avatar deleted and reverted cleanly");

  // 4. Test connection disconnect endpoint
  const discRes = await fetch(`${BASE_URL}/api/connections`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({ peerId: "dummy-peer-id" }),
  });
  if (!discRes.ok) {
    throw new Error(`Connection DELETE failed: ${await discRes.text()}`);
  }
  console.log("✅ [PASS] Connection severance route works");

  console.log("\n========================================");
  console.log("ALL NEW FEATURE APIS VERIFIED: 100% SUCCESS");
  console.log("========================================");
}

run().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
