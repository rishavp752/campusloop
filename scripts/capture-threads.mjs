import { spawn } from "child_process";
import fs from "fs";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outDir = "c:\\Users\\dell\\Desktop\\campusX\\screenshots";
const artDir = "C:\\Users\\dell\\.gemini\\antigravity\\brain\\77e3b193-0bba-44e2-98f7-48eb77e65af8\\screenshots";

async function run() {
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

  const port = 9777;
  const userDir = `C:\\Users\\dell\\AppData\\Local\\Temp\\chrome_threads_${Date.now()}`;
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
      name: "campusloop_session",
      value: rawToken,
      domain: "localhost",
      path: "/",
      httpOnly: true,
    });

    const shots = [
      {
        name: "messages-thread-dark.png",
        url: "http://localhost:3000/messages?tab=conversations&id=cmwnztndl00511n9sh5iow7pg",
        theme: "dark",
      },
      {
        name: "messages-thread-light.png",
        url: "http://localhost:3000/messages?tab=conversations&id=cmwnztndl00511n9sh5iow7pg",
        theme: "light",
      },
      {
        name: "anon-thread-dark.png",
        url: "http://localhost:3000/messages?tab=anonymous&id=cmwnztndx00571n9smlkbbg6c",
        theme: "dark",
      },
      {
        name: "anon-thread-light.png",
        url: "http://localhost:3000/messages?tab=anonymous&id=cmwnztndx00571n9smlkbbg6c",
        theme: "light",
      },
    ];

    for (const shot of shots) {
      await send("Emulation.setDeviceMetricsOverride", {
        width: 1280,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });

      await send("Network.setCookie", {
        name: "campusloop_theme",
        value: shot.theme,
        domain: "localhost",
        path: "/",
      });

      const targetUrl = `${shot.url}&theme=${shot.theme}`;
      await send("Page.navigate", { url: targetUrl });
      await new Promise((r) => setTimeout(r, 2400));

      await send("Runtime.evaluate", {
        expression: `
          try {
            localStorage.setItem('campusloop-theme', '${shot.theme}');
            if ('${shot.theme}' === 'dark') {
              document.documentElement.classList.add('dark');
            } else {
              document.documentElement.classList.remove('dark');
            }
          } catch(e) {}
        `,
      });
      await new Promise((r) => setTimeout(r, 400));

      const capture = await send("Page.captureScreenshot", { format: "png" });
      const buffer = Buffer.from(capture.data, "base64");
      fs.writeFileSync(`${outDir}\\${shot.name}`, buffer);
      fs.writeFileSync(`${artDir}\\${shot.name}`, buffer);
      console.log(`✅ Saved ${shot.name} (${buffer.length} bytes)`);
    }

    ws.close();
    console.log("ALL THREAD SCREENSHOTS COMPLETE!");
  } finally {
    proc.kill();
  }
}

run().catch(console.error);
