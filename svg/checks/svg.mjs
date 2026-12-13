// Drives the built CyberChef web app in headless Chrome. Each case opens the app with a recipe and
// an input in the URL (the same "#recipe=...&input=..." link CyberChef itself shares), lets the
// app bake it in its own worker, and reads what the Output pane shows.
//
//   node svg.mjs proof    "Render Image" shows SVG images: the example from the request (Base64),
//                         an SVG with an XML declaration, comment and DOCTYPE (Raw), the same as hex,
//                         an SVG with a byte-order mark and leading blank lines. Each is an <img> with
//                         a data:image/svg+xml URI that the browser really decoded at the SVG's own
//                         size. An SVG carrying <script> and onload= is shown, but nothing in it runs
//                         and no SVG element is put into the page. The Background option (None,
//                         Checkerboard, White, Black) paints behind the image. HTML that merely
//                         contains an <svg>, and plain text, are still refused ("Invalid file type").
//   node svg.mjs guard    Render Image of PNG/JPEG/GIF (Raw, Hex, Base64, old one-argument recipe
//                         links), its error on non-images, Detect File Type and To Base64 give exactly
//                         the outputs of stock v11.7.0 (stock-guard.json); the operation list and the
//                         Multimedia category equal stock.
//   node svg.mjs record   writes stock-guard.json (run on stock v11.7.0).
//
// Needs the app built into $MODJOLT_BUILD/app and a Chrome named in CHROME (ModJolt sets it for checks).
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (!["proof", "guard", "record"].includes(mode)) {
  console.error("usage: node svg.mjs proof|guard|record");
  process.exit(2);
}
const CHECKS = process.env.MODJOLT_CHECKS || process.env.APEX_CHECKS || path.dirname(new URL(import.meta.url).pathname);
const STOCK = process.env.SVG_STOCK_OUT || path.join(CHECKS, "stock-guard.json");
const ROOT = path.join(process.env.MODJOLT_BUILD || process.env.APEX_BUILD || "", "app");
if (!fs.existsSync(path.join(ROOT, "index.html"))) {
  console.error(`no built app at ${ROOT} (run the build first)`);
  process.exit(2);
}
if (!process.env.CHROME) {
  console.error("CHROME is not set (ModJolt sets it for checks; elsewhere set it to a Chrome you choose)");
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let done = false;
const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  cleanup();
  process.exit(1);
};

// ---- a tiny static server for the build ------------------------------------------------
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ico": "image/x-icon", ".wasm": "application/wasm", ".txt": "text/plain",
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/__blank") {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end("<!doctype html><title>blank</title>");
  }
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

// ---- headless Chrome over the DevTools protocol ----------------------------------------
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "svg-chrome-"));
const chrome = spawn(
  process.env.CHROME,
  [
    // --no-sandbox: the check already runs inside the operating-system sandbox, and Chrome
    // cannot start its own sandbox nested inside that one
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter",
    "--disable-breakpad", "--no-first-run", "--no-default-browser-check",
    "--disable-extensions", "--disable-background-networking", "--disable-sync",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1400,900",
    `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
let chromeErr = "";
chrome.stderr.on("data", (d) => (chromeErr += d));
function cleanup() {
  done = true;
  try { chrome.kill("SIGKILL"); } catch {}
  try { server.close(); } catch {}
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.on("exit", cleanup);
process.on("unhandledRejection", (e) => fail(String(e?.stack || e)));
process.on("uncaughtException", (e) => fail(String(e?.stack || e)));
setTimeout(() => fail("timed out"), 500_000);
chrome.on("exit", (code, sig) => {
  if (!done) fail(`Chrome stopped (${code ?? sig}): ${chromeErr.slice(-800)}`);
});

let port;
for (let i = 0; i < 300 && !port; i++) {
  const f = path.join(profile, "DevToolsActivePort");
  if (fs.existsSync(f)) port = fs.readFileSync(f, "utf8").split("\n")[0].trim() || undefined;
  if (!port) await sleep(100);
}
if (!port) {
  const m = chromeErr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
  if (m) port = m[1];
}
if (!port) fail(`Chrome did not start: ${chromeErr.slice(-500)}`);
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((t) => t.type === "page");

const connect = async (url) => {
  const ws = new WebSocket(url);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`no answer from Chrome to ${method}`)); }, 30_000);
      pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
};
const send = await connect(page.webSocketDebuggerUrl);
const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, what, ms = 60_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const v = await evaluate(expr); if (v) return v; } catch {}
    await sleep(200);
  }
  fail(`waited ${ms / 1000}s for ${what}`);
};
await send("Page.enable");
await send("Runtime.enable");
await send("Network.enable");
await send("Network.setBypassServiceWorker", { bypass: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setFocusEmulationEnabled", { enabled: true });

// ---- running a recipe the way a shared CyberChef link does ------------------------------
const b64 = (buf) => Buffer.from(buf).toString("base64");
const openApp = async (recipe, inputBytes) => {
  await send("Page.navigate", { url: `${origin}/__blank` });
  await waitFor(`document.title === "blank"`, "blank page", 15_000);
  let hash = `recipe=${encodeURIComponent(recipe)}`;
  if (inputBytes && inputBytes.length) hash += `&input=${encodeURIComponent(b64(inputBytes))}`;
  await send("Page.navigate", { url: `${origin}/#${hash}` });
  await waitFor(`!!(window.app && app.manager && app.manager.output && app.manager.output.outputEditorView && document.querySelector("#categories .panel"))`, "the app to load", 90_000);
};
// waits until the app has baked and the Output pane shows the result. Returns
// {status, type, text, html, recipe, img} where html is what the app rendered as HTML output and
// img describes every <img> in the rendered output (decoded size, source, computed background).
const bakeResult = async (what) => {
  const expr = `(async () => {
    if (app.baking) return null;
    const o = app.manager.output.outputs[1];
    if (!o || !["baked", "error"].includes(o.status)) return null;
    const type = o.data ? o.data.type : null;
    const host = document.getElementById("output-html");
    const imgs = host ? [...host.querySelectorAll("img")] : [];
    if (type === "html" && !host) return null;
    for (const i of imgs) { if (!i.complete) return null; try { await i.decode(); } catch {} }
    return {
      status: o.status, type,
      text: app.manager.output.outputEditorView.state.doc.toString(),
      html: type === "html" ? String(o.data.result) : null,
      recipe: app.getRecipeConfig().map(x => x.op),
      img: imgs.map(i => { const cs = getComputedStyle(i); return { src: i.getAttribute("src"),
        w: i.naturalWidth, h: i.naturalHeight, bg: cs.backgroundColor, bgImage: cs.backgroundImage }; }),
      svgInPage: host ? host.querySelectorAll("svg, script, foreignObject").length : 0,
    };
  })()`;
  let last = null, same = 0;
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    let v = null;
    try { v = await evaluate(expr); } catch {}
    if (v && last && JSON.stringify(v) === JSON.stringify(last)) { if (++same >= 2) return v; } else same = 0;
    last = v;
    await sleep(300);
  }
  fail(`no baked output for ${what} within 120 s`);
};
const run = async (what, recipe, inputBytes) => {
  await openApp(recipe, inputBytes);
  return bakeResult(what);
};

// ---- fixed inputs ------------------------------------------------------------------------
// the example from the request (gchq/CyberChef#1393): a 24x24 SVG icon, Base64-encoded
const ISSUE_SVG_B64 =
  "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0Ij48dGl0bGU+YXNzZXRzPC90aXRsZT48cGF0aCBkPSJNMTgsMTEuNTc4di44NDRINy42MTdsMy45MjEsMy45MjgtLjU5NC41OTRMNiwxMmw0Ljk0NC00Ljk0NC41OTQuNTk0TDcuNjE3LDExLjU3OFoiIGZpbGw9IiM0MDQwNDAiLz48cGF0aCBkPSJNMTAuOTQ0LDcuMDU2bC41OTQuNTk0TDcuNjE3LDExLjU3OEgxOHYuODQ0SDcuNjE3bDMuOTIxLDMuOTI4LS41OTQuNTk0TDYsMTJsNC45NDQtNC45NDRtMC0uMTQxLS4wNzEuMDdMNS45MjksMTEuOTI5LDUuODU4LDEybC4wNzEuMDcxLDQuOTQ0LDQuOTQ0LjA3MS4wNy4wNzEtLjA3LjU5NC0uNTk1LjA3MS0uMDctLjA3MS0uMDcxTDcuODU4LDEyLjUyMkgxOC4xVjExLjQ3OEg3Ljg1OGwzLjc1MS0zLjc1Ny4wNzEtLjA3MS0uMDcxLS4wNy0uNTk0LS41OTUtLjA3MS0uMDdaIiBmaWxsPSIjNDA0MDQwIi8+PC9zdmc+";
const ISSUE_SVG = Buffer.from(ISSUE_SVG_B64, "base64");
// a white bar on a transparent background (the case the request describes), with the preamble
// real SVG files often have: XML declaration, a comment and a DOCTYPE
const BAR_SVG = Buffer.from(
  `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n` +
  `<!-- demo overlay, made up for this check -->\n` +
  `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n` +
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="48" viewBox="0 0 320 48">\n` +
  `  <rect x="8" y="8" width="304" height="32" rx="4" fill="#ffffff"/>\n</svg>\n`);
// a UTF-8 byte-order mark and blank lines before <svg ...>
const BOM_SVG = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(
  `\n\n  <svg width="40" height="30" xmlns="http://www.w3.org/2000/svg"><circle cx="15" cy="15" r="12" fill="#c00"/></svg>`)]);
// an SVG that tries to run code three ways; shown as an image, none of it may run
const HOSTILE_SVG = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" onload="top.__svgPwned='onload'">` +
  `<script>top.__svgPwned='script';top.document.title='pwned'</script>` +
  `<image href="x" onerror="top.__svgPwned='onerror'"/>` +
  `<rect width="64" height="64" fill="#0a0"/></svg>`);
// HTML that only contains an SVG, and plain text: not images
const HTML_WITH_SVG = Buffer.from(`<!doctype html><html><body><p>hi</p><svg width="10" height="10"></svg></body></html>`);
const TEXT = Buffer.from("this is not an image <svg>");

const checks = [];
const expect = (name, ok, detail) => {
  checks.push({ name, ok });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: ${detail}`}`);
};
const show = (r) => JSON.stringify({ status: r.status, type: r.type, recipe: r.recipe, text: r.text.slice(0, 160),
  html: r.html && r.html.slice(0, 120), img: r.img.map((i) => ({ ...i, src: i.src && i.src.slice(0, 60) })) });
const svgImg = (r, w, h, svgBytes) => {
  if (r.status !== "baked" || r.type !== "html" || r.img.length !== 1) return false;
  const i = r.img[0];
  const prefix = "data:image/svg+xml;base64,";
  return i.src.startsWith(prefix) && Buffer.from(i.src.slice(prefix.length), "base64").equals(svgBytes) &&
    i.w === w && i.h === h && r.svgInPage === 0;
};

if (mode === "proof") {
  let r = await run("the request's example", "Render_Image('Base64')", Buffer.from(ISSUE_SVG_B64));
  expect("the request's example (Base64 SVG) is shown as a 24x24 image (data:image/svg+xml, decoded by the browser)",
    svgImg(r, 24, 24, ISSUE_SVG), show(r));
  r = await run("From Base64 -> Render Image", "From_Base64('A-Za-z0-9+/=',true,false)Render_Image('Raw')", Buffer.from(ISSUE_SVG_B64));
  expect("From Base64 -> Render Image (Raw) shows the same image, as the request did it", svgImg(r, 24, 24, ISSUE_SVG), show(r));
  r = await run("SVG with preamble", "Render_Image('Raw')", BAR_SVG);
  expect("SVG with XML declaration, comment and DOCTYPE (Raw) is shown at its size, 320x48", svgImg(r, 320, 48, BAR_SVG), show(r));
  r = await run("SVG as hex", "Render_Image('Hex')", Buffer.from(BAR_SVG.toString("hex")));
  expect("the same SVG given as hex is shown", svgImg(r, 320, 48, BAR_SVG), show(r));
  // given as Base64 so that the byte-order mark reaches the operation (CyberChef's text input drops it)
  r = await run("SVG with BOM", "Render_Image('Base64')", Buffer.from(b64(BOM_SVG)));
  expect("SVG with a byte-order mark and leading blank lines is shown, 40x30", svgImg(r, 40, 30, BOM_SVG), show(r));

  r = await run("hostile SVG", "Render_Image('Raw')", HOSTILE_SVG);
  await sleep(1500);
  const ran = await evaluate(`[String(window.__svgPwned), document.title]`);
  expect("an SVG with <script>, onload and onerror is shown as an image (64x64), and none of its code runs",
    svgImg(r, 64, 64, HOSTILE_SVG) && ran[0] === "undefined" && ran[1] !== "pwned", `${show(r)}; page state ${JSON.stringify(ran)}`);

  // the Background option
  const bgs = {};
  for (const bg of ["None", "Checkerboard", "White", "Black"]) {
    r = await run(`background ${bg}`, `Render_Image('Raw','${bg}')`, BAR_SVG);
    bgs[bg] = r.img[0] || {};
    expect(`Background "${bg}": the image is shown`, svgImg(r, 320, 48, BAR_SVG), show(r));
  }
  expect("Background None paints nothing behind the image", bgs.None.bg === "rgba(0, 0, 0, 0)" && bgs.None.bgImage === "none", JSON.stringify(bgs.None));
  expect("Background White paints white behind it", bgs.White.bg === "rgb(255, 255, 255)" && bgs.White.bgImage === "none", JSON.stringify(bgs.White));
  expect("Background Black paints black behind it (the white bar becomes visible)", bgs.Black.bg === "rgb(0, 0, 0)" && bgs.Black.bgImage === "none", JSON.stringify(bgs.Black));
  expect("Background Checkerboard paints a checkerboard pattern behind it", /gradient/.test(bgs.Checkerboard.bgImage || ""), JSON.stringify(bgs.Checkerboard));
  // the option works for the bitmap formats too (a 1x1 transparent PNG made by hand)
  const PNG_1x1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  r = await run("png black background", "Render_Image('Raw','Black')", PNG_1x1);
  expect("Background Black also works behind a PNG", r.status === "baked" && r.img.length === 1 && r.img[0].src.startsWith("data:image/png;base64,") &&
    r.img[0].bg === "rgb(0, 0, 0)", show(r));

  // still refused: HTML containing an SVG, and text
  r = await run("HTML with svg", "Render_Image('Raw')", HTML_WITH_SVG);
  expect("HTML that contains an <svg> is still refused (Invalid file type), nothing rendered",
    r.status === "error" && /Invalid file type/.test(r.text) && r.img.length === 0, show(r));
  r = await run("text", "Render_Image('Raw')", TEXT);
  expect("plain text is still refused (Invalid file type)", r.status === "error" && /Invalid file type/.test(r.text) && r.img.length === 0, show(r));

  // the operation tells users about it
  await openApp("", null);
  const op = await evaluate(`({ d: app.operations["Render Image"].description, a: app.operations["Render Image"].args.map(a => [a.name, a.value]) })`);
  expect("Render Image lists svg among its formats and has the Background option",
    /svg/i.test(op.d) && JSON.stringify(op.a[1]) === JSON.stringify(["Background", ["None", "Checkerboard", "White", "Black"]]), JSON.stringify(op));
}

if (mode === "guard" || mode === "record") {
  // small real images, made with Node: an 8x8 RGBA PNG and a 1x1 GIF; plus a 16x16 JPEG
  const crc32 = (buf) => { let c, crc = 0xffffffff; for (const b of buf) { c = (crc ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(8, 0); ihdr.writeUInt32BE(8, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc(8 * (1 + 32)); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = y * 33 + 1 + x * 4; raw[o] = x * 32; raw[o + 1] = y * 32; raw[o + 2] = 128; raw[o + 3] = (x + y) % 2 ? 255 : 64; }
  const PNG = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  const GIF = Buffer.from("47494638396101000100800000ffffff00000021f90401000000002c00000000010001000002024401003b", "hex");
  // a 16x16 baseline JPEG (a colour gradient, written by macOS sips)
  const JPG = Buffer.from(
    "/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAEKADAAQAAAABAAAAEAAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgAEAAQAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMABAQEBAQEBgQEBgkGBgYJDAkJCQkMDwwMDAwMDxIPDw8PDw8SEhISEhISEhUVFRUVFRkZGRkZHBwcHBwcHBwcHP/bAEMBBAUFBwcHDAcHDB0UEBQdHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHf/dAAQAAf/aAAwDAQACEQMRAD8A8Q0nwp935K9M0nwp935K9K0nwp935K9N0nwp935K/UM04n3944+BeMfg94//2Q==", "base64");
  const cases = {
    "Render Image Raw PNG": ["Render_Image('Raw')", PNG],
    "Render Image Hex PNG": ["Render_Image('Hex')", Buffer.from(PNG.toString("hex"))],
    "Render Image Base64 GIF": ["Render_Image('Base64')", Buffer.from(b64(GIF))],
    "Render Image Raw JPEG": ["Render_Image('Raw')", JPG],
    "From Base64 -> Render Image (old one-argument link) PNG": ["From_Base64('A-Za-z0-9+/=',true,false)Render_Image('Raw')", Buffer.from(b64(PNG))],
    "Render Image of text: error": ["Render_Image('Raw')", Buffer.from("plain text, not an image")],
    "Render Image of HTML: error": ["Render_Image('Raw')", HTML_WITH_SVG],
    "Render Image of a truncated Base64 PNG": ["Render_Image('Base64')", Buffer.from("iVBORw0KGgo")],
    "Detect File Type PNG": ["Detect_File_Type(true,true,true,true,true,true,true)", PNG],
    "Detect File Type SVG text": ["Detect_File_Type(true,true,true,true,true,true,true)", BAR_SVG],
    "To Base64 of SVG text": ["To_Base64('A-Za-z0-9+/=')", BAR_SVG],
  };
  const got = {};
  for (const [name, [recipe, input]] of Object.entries(cases)) {
    const r = await run(name, recipe, input);
    got[name] = { status: r.status, type: r.type, text: r.text, html: r.html, img: r.img.map((i) => [i.w, i.h]) };
  }
  await openApp("", null);
  const ops = await evaluate(`Object.keys(app.operations).sort()`);
  const multimedia = await evaluate(`app.categories.find(c => c.name === "Multimedia").ops`);
  const firstArg = await evaluate(`JSON.stringify(app.operations["Render Image"].args[0])`);
  if (mode === "record") {
    fs.writeFileSync(STOCK, JSON.stringify({ app: "gchq/CyberChef v11.7.0 (stock)", outputs: got, operations: ops, multimedia, renderImageFirstArg: firstArg }, null, 1) + "\n");
    console.log(`recorded ${Object.keys(got).length} outputs, ${ops.length} operations -> ${STOCK}`);
    cleanup();
    process.exit(0);
  }
  const stock = JSON.parse(fs.readFileSync(STOCK, "utf8"));
  for (const [name, v] of Object.entries(stock.outputs)) {
    const g = got[name];
    expect(`${name}: same output as stock`, g && JSON.stringify(g) === JSON.stringify(v),
      `stock ${JSON.stringify(v).slice(0, 300)}, now ${JSON.stringify(g).slice(0, 300)}`);
  }
  // also independently right, not only the same as stock
  expect("Render Image of the PNG is a decoded 8x8 image", JSON.stringify(got["Render Image Raw PNG"].img) === "[[8,8]]", JSON.stringify(got["Render Image Raw PNG"]));
  expect(`operation list equals stock (${stock.operations.length})`, JSON.stringify(ops) === JSON.stringify(stock.operations),
    `added ${JSON.stringify(ops.filter((o) => !stock.operations.includes(o)))}, removed ${JSON.stringify(stock.operations.filter((o) => !ops.includes(o)))}`);
  expect("Multimedia category equals stock", JSON.stringify(multimedia) === JSON.stringify(stock.multimedia), JSON.stringify(multimedia));
  expect("Render Image's first option (Input format) equals stock", firstArg === stock.renderImageFirstArg, firstArg);
}

cleanup();
const bad = checks.filter((c) => !c.ok);
console.log(`${checks.length - bad.length}/${checks.length} passed`);
process.exit(bad.length ? 1 : 0);
