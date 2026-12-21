// Writes a 1280x800 PNG of one URL with a headless Chromium. Needs Node 22+ and no dependency.
// Usage and environment variables: .agents/evidence-recipe.md > UI > Capture.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [url, out, expected] = process.argv.slice(2);
const { BROWSER, TOKEN = "", SCHEME = "light" } = process.env;
const profile = mkdtempSync(join(tmpdir(), "evidence-"));
const flags = ["--headless", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profile}`];
const browser = spawn(BROWSER, [...flags, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const exited = new Promise((done) => browser.once("exit", done));
try {
  const port = await new Promise((found, fail) => {
    let log = "";
    browser.once("exit", () => fail(new Error(`browser exited: ${log}`)));
    browser.stderr.on("data", (chunk) => {
      log += chunk;
      const match = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/);
      if (match) found(match[1]);
    });
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(targets.find((target) => target.type === "page").webSocketDebuggerUrl);
  await new Promise((open) => socket.addEventListener("open", open));
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const { id: reply, result, error } = JSON.parse(data);
    if (reply) pending.get(reply)[error ? 1 : 0](error ?? result);
  });
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      pending.set(++id, [ok, fail]);
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: SCHEME }] });
  if (TOKEN) {
    const source = `localStorage.setItem("auth_token", ${JSON.stringify(TOKEN)})`;
    await send("Page.addScriptToEvaluateOnNewDocument", { source });
  }
  await send("Page.navigate", { url });
  const deadline = Date.now() + 20_000;
  let visible = false;
  while (!visible && Date.now() < deadline) {
    await new Promise((tick) => setTimeout(tick, 250));
    visible = await evaluate(`document.body?.innerText.includes(${JSON.stringify(expected)}) ?? false`);
  }
  await new Promise((settle) => setTimeout(settle, 1_500));
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(out, Buffer.from(data, "base64"));
  console.log(`${visible ? "ok" : "TEXT NOT FOUND"} ${await evaluate("location.href")} -> ${out}`);
  process.exitCode = visible ? 0 : 1;
} finally {
  browser.kill();
  await exited;
  rmSync(profile, { recursive: true, force: true });
}
