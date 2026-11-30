// Nafotí webovou stránku po obrazovkách (pro porovnání designu).
// Použití: node tools/snap.mjs <url> <výstupní-složka> [šířka=1440] [výška=900]
// Spustí Edge/Chrome headless přes DevTools protokol, skryje cookie lištu,
// projede stránku scrollem (aby doběhly animace při scrollu) a uloží snímky
// shot-01.png, shot-02.png, … po jednotlivých výškách obrazovky.

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [url, outDir, widthArg = "1440", heightArg = "900"] = process.argv.slice(2);
if (!url || !outDir) {
  console.error("Použití: node tools/snap.mjs <url> <výstupní-složka> [šířka] [výška]");
  process.exit(1);
}
const width = Number(widthArg);
const height = Number(heightArg);

const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe"
];
const browserPath = browsers.find((path) => existsSync(path));
if (!browserPath) throw new Error("Nenalezen Edge ani Chrome.");

const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "snap-"));
const browser = spawn(browserPath, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`, "about:blank"
], { stdio: "ignore" });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getPageSocket() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = targets.find((target) => target.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* prohlížeč ještě startuje */ }
    await sleep(200);
  }
  throw new Error("Prohlížeč neodpověděl.");
}

const socket = new WebSocket(await getPageSocket());
await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));
let nextId = 1;
const pending = new Map();
socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const id = nextId++;
  pending.set(id, resolve);
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 700 });
await send("Page.navigate", { url });
await sleep(6000);

// Skrýt cookie lišty a podobné překryvy
await evaluate(`(() => {
  const style = document.createElement("style");
  style.textContent = '#cc-main, .cc-window, #cookie-notice, [id*="cookie" i][class*="banner" i], .cookie-consent { display: none !important; } html.show--consent, html.show--consent body { overflow: auto !important; }';
  document.head.append(style);
  document.documentElement.classList.remove("show--consent", "disable--interaction");
})()`);

// Projet stránku, aby se spustily animace při scrollu
const totalHeight = await evaluate("document.documentElement.scrollHeight");
for (let y = 0; y < totalHeight; y += Math.round(height / 2)) {
  await evaluate(`window.scrollTo(0, ${y})`);
  await sleep(350);
}
await sleep(800);

mkdirSync(outDir, { recursive: true });
const finalHeight = await evaluate("document.documentElement.scrollHeight");
let index = 0;
for (let y = 0; y < finalHeight; y += height) {
  index++;
  await evaluate(`window.scrollTo(0, ${y})`);
  await sleep(1300); // nechat doběhnout animace prvků v záběru
  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(outDir, `shot-${String(index).padStart(2, "0")}.png`), Buffer.from(shot.result.data, "base64"));
}

console.log(`${index} snímků (${width}×${height}, výška stránky ${finalHeight}px) → ${outDir}`);
socket.close();
browser.kill();
process.exit(0);
