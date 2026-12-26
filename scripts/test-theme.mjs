import { spawn } from "child_process";
import os from "os";
import path from "path";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const chromePath = process.env.CHROME_PATH || "google-chrome";

async function inspect() {
  const rohit = await prisma.user.findUnique({ where: { username: "rohit_aec" } });
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
  await prisma.session.create({
    data: {
      userId: rohit.id,
      sessionToken: hashedToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    },
  });

  const port = 9666;
  const userDir = path.join(os.tmpdir(), `chrome_inspect_${Date.now()}`);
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

    await send("Network.setCookie", {
      name: "hive_session",
      value: rawToken,
      domain: "localhost",
      path: "/",
      httpOnly: true,
    });

    await send("Network.setCookie", {
      name: "hive_theme",
      value: "dark",
      domain: "localhost",
      path: "/",
    });

    await send("Page.navigate", { url: "http://localhost:3000/home?theme=dark" });
    await new Promise((r) => setTimeout(r, 2500));

    const evalResult = await send("Runtime.evaluate", {
      expression: `
        (() => {
          return {
            docBgVar: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
            bodyBgVar: getComputedStyle(document.body).getPropertyValue('--bg').trim(),
            bodyBgColor: getComputedStyle(document.body).backgroundColor,
            bodyTwBgOpacity: getComputedStyle(document.body).getPropertyValue('--tw-bg-opacity').trim(),
            bodyTwBgRgb: getComputedStyle(document.body).getPropertyValue('--bg-rgb').trim(),
          };
        })()
      `,
      returnByValue: true,
    });

    console.log("INSPECT RESULT:", JSON.stringify(evalResult.result.value));

    // Also capture a screenshot
    const shot = await send("Page.captureScreenshot", { format: "png" });
    const fs = await import("fs");
    fs.writeFileSync("screenshots/test-dark-inspect.png", Buffer.from(shot.data, "base64"));
    console.log("Saved screenshots/test-dark-inspect.png");

    ws.close();
  } finally {
    proc.kill();
  }
}

inspect().catch(console.error);
