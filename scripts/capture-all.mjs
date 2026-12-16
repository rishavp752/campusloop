import { spawn } from "child_process";
import fs from "fs";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outDir = "c:\\Users\\dell\\Desktop\\campusX\\screenshots";
const artDir = "C:\\Users\\dell\\.gemini\\antigravity\\brain\\77e3b193-0bba-44e2-98f7-48eb77e65af8\\screenshots";

if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(artDir)) fs.mkdirSync(artDir, { recursive: true });

async function getOrCreateSession() {
  const rohit = await prisma.user.findUnique({ where: { username: "rohit_aec" } });
  if (!rohit) throw new Error("rohit_aec user not found");

  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
  await prisma.session.create({
    data: {
      userId: rohit.id,
      sessionToken: hashedToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    },
  });
  return rawToken;
}

async function runCapture() {
  const sessionToken = await getOrCreateSession();
  console.log("Using session token for authenticated views:", sessionToken);

  const port = 9555;
  const userDir = `C:\\Users\\dell\\AppData\\Local\\Temp\\chrome_capture_${Date.now()}`;
  const proc = spawn(chromePath, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDir}`,
    "about:blank",
  ]);

  await new Promise((r) => setTimeout(r, 2000));

  try {
    const targetsRes = await fetch(`http://127.0.0.1:${port}/json`);
    const targets = await targetsRes.json();
    const wsUrl = targets[0]?.webSocketDebuggerUrl;

    if (!wsUrl) throw new Error("No ws debugger url found");

    const ws = new WebSocket(wsUrl);
    await new Promise((r) => (ws.onopen = r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        const handler = (e) => {
          const data = JSON.parse(e.data);
          if (data.id === id) {
            ws.removeEventListener("message", handler);
            resolve(data.result);
          }
        };
        ws.addEventListener("message", handler);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send("Network.enable");
    await send("Page.enable");
    await send("Runtime.enable");

    // Set auth cookie
    await send("Network.setCookie", {
      name: "campusloop_session",
      value: sessionToken,
      domain: "localhost",
      path: "/",
      httpOnly: true,
    });

    const tasks = [
      // 1. EXACT REFERENCE VIEW: HOME FEED (NIGHT & DAY at 1440px desktop)
      { name: "home-dark-desktop-1440.png", url: "http://localhost:3000/home", width: 1440, height: 900, theme: "dark" },
      { name: "home-light-desktop-1440.png", url: "http://localhost:3000/home", width: 1440, height: 900, theme: "light" },
      // 2. HOME FEED at 1280px desktop
      { name: "home-dark-desktop-1280.png", url: "http://localhost:3000/home", width: 1280, height: 850, theme: "dark" },
      { name: "home-light-desktop-1280.png", url: "http://localhost:3000/home", width: 1280, height: 850, theme: "light" },
      // 3. HOME FEED MOBILE (390 & 360)
      { name: "home-dark-mobile-390.png", url: "http://localhost:3000/home", width: 390, height: 844, theme: "dark", mobile: true },
      { name: "home-light-mobile-390.png", url: "http://localhost:3000/home", width: 390, height: 844, theme: "light", mobile: true },
      { name: "home-dark-mobile-360.png", url: "http://localhost:3000/home", width: 360, height: 780, theme: "dark", mobile: true },
      { name: "home-light-mobile-360.png", url: "http://localhost:3000/home", width: 360, height: 780, theme: "light", mobile: true },
      // 4. LANDING PAGE (Desktop & Mobile)
      { name: "landing-dark-desktop.png", url: "http://localhost:3000", width: 1280, height: 900, theme: "dark" },
      { name: "landing-light-desktop.png", url: "http://localhost:3000", width: 1280, height: 900, theme: "light" },
      // 5. EXPLORE PAGE
      { name: "explore-dark-desktop.png", url: "http://localhost:3000/explore", width: 1280, height: 900, theme: "dark" },
      { name: "explore-light-desktop.png", url: "http://localhost:3000/explore", width: 1280, height: 900, theme: "light" },
      // 6. PROFILE PAGE
      { name: "profile-dark-desktop.png", url: "http://localhost:3000/u/rohit_aec", width: 1280, height: 900, theme: "dark" },
      { name: "profile-light-desktop.png", url: "http://localhost:3000/u/rohit_aec", width: 1280, height: 900, theme: "light" },
      // 7. LEADERBOARD PAGE
      { name: "leaderboard-dark-desktop.png", url: "http://localhost:3000/leaderboard", width: 1280, height: 900, theme: "dark" },
      { name: "leaderboard-light-desktop.png", url: "http://localhost:3000/leaderboard", width: 1280, height: 900, theme: "light" },
      // 8. SIGNUP & LOGIN
      { name: "signup-dark-desktop.png", url: "http://localhost:3000/signup", width: 1280, height: 900, theme: "dark" },
      { name: "signup-light-desktop.png", url: "http://localhost:3000/signup", width: 1280, height: 900, theme: "light" },
      { name: "login-dark-desktop.png", url: "http://localhost:3000/login", width: 1280, height: 900, theme: "dark" },
      { name: "login-light-desktop.png", url: "http://localhost:3000/login", width: 1280, height: 900, theme: "light" },
      // 9. ANONYMOUS FEED
      { name: "anonymous-feed-dark.png", url: "http://localhost:3000/anonymous", width: 1280, height: 900, theme: "dark" },
      { name: "anonymous-feed-light.png", url: "http://localhost:3000/anonymous", width: 1280, height: 900, theme: "light" },
      // 10. MESSAGES (2-Pane Desktop)
      { name: "anonymous-messages-dark.png", url: "http://localhost:3000/messages?tab=anonymous", width: 1280, height: 900, theme: "dark" },
      { name: "anonymous-messages-light.png", url: "http://localhost:3000/messages?tab=anonymous", width: 1280, height: 900, theme: "light" },
      { name: "messages-connected-dark.png", url: "http://localhost:3000/messages?tab=conversations", width: 1280, height: 900, theme: "dark" },
      { name: "messages-connected-light.png", url: "http://localhost:3000/messages?tab=conversations", width: 1280, height: 900, theme: "light" },
      // 11. SETTINGS & PROFILE PICTURE UPLOAD
      { name: "settings-dark-avatar.png", url: "http://localhost:3000/settings", width: 1280, height: 900, theme: "dark" },
      { name: "settings-light-avatar.png", url: "http://localhost:3000/settings", width: 1280, height: 900, theme: "light" },
      // 12. ADMIN
      { name: "admin-dark-desktop.png", url: "http://localhost:3000/admin", width: 1280, height: 900, theme: "dark" },
    ];

    for (const task of tasks) {
      console.log(`📸 Capturing ${task.name} (${task.theme}, ${task.width}x${task.height})...`);

      await send("Emulation.setDeviceMetricsOverride", {
        width: task.width,
        height: task.height,
        deviceScaleFactor: 1,
        mobile: !!task.mobile,
      });

      await send("Emulation.setEmulatedMedia", {
        media: "page",
        features: [{ name: "prefers-color-scheme", value: task.theme }],
      });

      // Set cookie for theme
      await send("Network.setCookie", {
        name: "campusloop_theme",
        value: task.theme,
        domain: "localhost",
        path: "/",
      });

      const targetUrl = task.url.includes("?") 
        ? `${task.url}&theme=${task.theme}`
        : `${task.url}?theme=${task.theme}`;

      await send("Page.navigate", { url: targetUrl });
      await new Promise((r) => setTimeout(r, 2200));

      await send("Runtime.evaluate", {
        expression: `
          try {
            localStorage.setItem('campusloop-theme', '${task.theme}');
            if ('${task.theme}' === 'dark') {
              document.documentElement.classList.add('dark');
            } else {
              document.documentElement.classList.remove('dark');
            }
          } catch(e) {}
        `,
      });
      await new Promise((r) => setTimeout(r, 400));

      const shot = await send("Page.captureScreenshot", { format: "png" });
      const buffer = Buffer.from(shot.data, "base64");

      fs.writeFileSync(`${outDir}\\${task.name}`, buffer);
      fs.writeFileSync(`${artDir}\\${task.name}`, buffer);

      console.log(`✅ Saved ${task.name} (${buffer.length} bytes)`);
    }

    ws.close();
    console.log("\n🎉 ALL SCREENSHOTS SUCCESSFULLY CAPTURED!");
  } finally {
    proc.kill();
  }
}

runCapture().catch(console.error);
