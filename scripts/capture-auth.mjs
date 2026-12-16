import { spawn } from "child_process";
import fs from "fs";

const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outDir = "c:\\Users\\dell\\Desktop\\campusX\\screenshots";
const artDir = "C:\\Users\\dell\\.gemini\\antigravity\\brain\\77e3b193-0bba-44e2-98f7-48eb77e65af8\\screenshots";

async function captureWithCookie(url, cookieValue, filename) {
  const port = 9333;
  const userDir = `C:\\Users\\dell\\AppData\\Local\\Temp\\chrome_cdp_${Date.now()}`;
  const proc = spawn(chromePath, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDir}`,
    "--window-size=1280,900",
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
    await send("Network.setCookie", {
      name: "campusloop_session",
      value: cookieValue,
      domain: "localhost",
      path: "/",
      httpOnly: true,
    });

    await send("Page.enable");
    await send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, 2500));

    const shot = await send("Page.captureScreenshot", { format: "png" });
    const buffer = Buffer.from(shot.data, "base64");
    fs.writeFileSync(`${outDir}\\${filename}`, buffer);
    if (fs.existsSync(artDir)) {
      fs.writeFileSync(`${artDir}\\${filename}`, buffer);
    }
    console.log(`Saved screenshot: ${filename} (${buffer.length} bytes)`);

    ws.close();
  } finally {
    proc.kill();
  }
}

async function main() {
  console.log("Capturing authenticated views...");
  await captureWithCookie(
    "http://localhost:3000/home",
    "rohittesttoken1795108822947",
    "home-authenticated.png"
  );
  await captureWithCookie(
    "http://localhost:3000/messages",
    "rohittesttoken1795108822947",
    "messages-authenticated.png"
  );
  await captureWithCookie(
    "http://localhost:3000/admin",
    "admintesttoken1795108798515",
    "admin-dashboard.png"
  );
  console.log("All authenticated screenshots captured!");
}

main().catch(console.error);
