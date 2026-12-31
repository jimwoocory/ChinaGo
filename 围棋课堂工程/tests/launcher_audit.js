/* 一体机桌面启动器选课大厅高分截图与纯净文案验收 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const crypto = require("crypto");
const net = require("net");
const { spawn } = require("child_process");

const EXE_PATH = path.resolve(__dirname, "..", "..", "围棋互动课堂_机构一体机版", "围棋互动课堂.exe");
const BASE_DIR = path.dirname(EXE_PATH);
const OUT_DIR = path.resolve(__dirname, "..", "out", "audit");
fs.mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function computeShortHash(input) {
  return crypto.createHash("sha256").update(Buffer.from(input, "utf8")).digest("hex").slice(0, 12);
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = "";
      res.on("data", (c) => (d += c));
      res.on("end", () => {
        try { resolve(JSON.parse(d)); } catch (e) { reject(e); }
      });
    }).on("error", reject);
  });
}

function connectWS(wsUrl) {
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const sock = net.createConnection(parseInt(u.port, 10), u.hostname, () => {
      const key = crypto.randomBytes(16).toString("base64");
      sock.write(
        `GET ${u.pathname}${u.search} HTTP/1.1\r\n` +
        `Host: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
      );
    });
    let upgraded = false;
    let buf = Buffer.alloc(0);
    const pending = new Map();
    let nextId = 1;
    function sendFrame(str) {
      const payload = Buffer.from(str, "utf8");
      const mask = crypto.randomBytes(4);
      let hdr;
      if (payload.length < 126) {
        hdr = Buffer.alloc(2); hdr[0] = 0x81; hdr[1] = 0x80 | payload.length;
      } else if (payload.length < 65536) {
        hdr = Buffer.alloc(4); hdr[0] = 0x81; hdr[1] = 0x80 | 126; hdr.writeUInt16BE(payload.length, 2);
      } else {
        hdr = Buffer.alloc(10); hdr[0] = 0x81; hdr[1] = 0x80 | 127; hdr.writeBigUInt64BE(BigInt(payload.length), 2);
      }
      const masked = Buffer.alloc(payload.length);
      for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
      sock.write(Buffer.concat([hdr, mask, masked]));
    }
    sock.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgraded) {
        const idx = buf.indexOf("\r\n\r\n");
        if (idx >= 0) {
          upgraded = true;
          buf = buf.slice(idx + 4);
          resolve({
            send(method, params = {}) {
              const id = nextId++;
              return new Promise((res, rej) => {
                pending.set(id, { res, rej });
                sendFrame(JSON.stringify({ id, method, params }));
              });
            },
            close() { sock.destroy(); }
          });
        }
        return;
      }
      while (buf.length >= 2) {
        const b1 = buf[1] & 0x7f;
        let offset = 2, len = b1;
        if (b1 === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); offset = 4; }
        else if (b1 === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); offset = 10; }
        if (buf.length < offset + len) return;
        const body = buf.slice(offset, offset + len).toString("utf8");
        buf = buf.slice(offset + len);
        try {
          const msg = JSON.parse(body);
          if (msg.id && pending.has(msg.id)) {
            const p = pending.get(msg.id); pending.delete(msg.id);
            if (msg.error) p.rej(new Error(JSON.stringify(msg.error))); else p.res(msg.result);
          }
        } catch (e) {}
      }
    });
    sock.on("error", reject);
  });
}

(async () => {
  const dirHash = computeShortHash(BASE_DIR.toLowerCase());
  const portFile = path.join(process.env.LOCALAPPDATA, "GoClassroomLauncher", dirHash, "instance.port");
  try { if (fs.existsSync(portFile)) fs.unlinkSync(portFile); } catch (e) {}

  const launcherProc = spawn(EXE_PATH, ["--no-browser"], { cwd: BASE_DIR });
  let port = 0;
  for (let i = 0; i < 40; i++) {
    if (fs.existsSync(portFile)) {
      port = parseInt(fs.readFileSync(portFile, "utf8").trim(), 10);
      if (port > 0) break;
    }
    await sleep(150);
  }
  if (!port) throw new Error("Launcher failed to start");
  console.log("Launcher running on port:", port);

  const dbgPort = 19688;
  const edgeProc = spawn(
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    [
      "--headless=new", "--disable-gpu",
      "--autoplay-policy=no-user-gesture-required",
      `--remote-debugging-port=${dbgPort}`,
      `--user-data-dir=${path.join(OUT_DIR, "launcher_prof")}`,
      "--no-first-run",
      `http://127.0.0.1:${port}/`
    ]
  );

  let cdp;
  try {
    let targets;
    for (let i = 0; i < 40; i++) {
      try {
        targets = await httpGetJson(`http://127.0.0.1:${dbgPort}/json`);
        if (targets.find((t) => t.type === "page")) break;
      } catch (e) {}
      await sleep(200);
    }
    cdp = await connectWS(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const evalJS = async (expr) => {
      const r = await cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
      return r.result ? r.result.value : undefined;
    };
    const snap = async (fn) => {
      const s = await cdp.send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(OUT_DIR, fn), Buffer.from(s.data, "base64"));
    };

    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    for (let i = 0; i < 30; i++) {
      const n = await evalJS("document.querySelectorAll('.course-item').length");
      if (n >= 2) break;
      await sleep(150);
    }
    await sleep(300);

    // Check visible text hygiene & zero vertical page overflow at 1920x1080 and 1440x900
    const check1080 = await evalJS(`(function(){
      const txt = document.body.innerText;
      const bad = [];
      for (const kw of ['离线', 'MB', 'KB', '文件名', '免重打包', '触控加固', '总控台', 'index.html']) {
        if (txt.includes(kw)) bad.push(kw);
      }
      return {
        scrollOverflow: document.documentElement.scrollHeight - window.innerHeight,
        heroTitle: document.getElementById('heroTitle')?.textContent,
        bad
      };
    })()`);
    console.log("CHECK 1920x1080:", JSON.stringify(check1080));
    if (check1080.bad.length || check1080.scrollOverflow > 2) {
      throw new Error("1920x1080 hall audit failed: " + JSON.stringify(check1080));
    }
    await snap("hall_1920x1080_L01.png");

    // Select Course 2 at 1440x900
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await evalJS("document.querySelectorAll('.course-item')[1]?.click()");
    await sleep(250);
    const check900 = await evalJS(`({
      scrollOverflow: document.documentElement.scrollHeight - window.innerHeight,
      heroTitle: document.getElementById('heroTitle')?.textContent
    })`);
    console.log("CHECK 1440x900 L02:", JSON.stringify(check900));
    if (check900.scrollOverflow > 2) {
      throw new Error("1440x900 hall overflow: " + JSON.stringify(check900));
    }
    await snap("hall_1440x900_L02.png");

    // Open All Steps modal
    await evalJS("document.getElementById('btnViewAllSteps')?.click()");
    await sleep(250);
    await snap("hall_1440x900_steps_modal.png");
    await evalJS("document.getElementById('btnCloseStepsModal')?.click()");
    await sleep(150);

    // Open Teaching Go Board
    await evalJS("document.getElementById('btnOpenGoBoard')?.click()");
    await sleep(250);
    await snap("hall_1440x900_goboard.png");
    await evalJS("document.getElementById('btnCloseGoBoard')?.click()");
    await sleep(150);

    // Switch back to 1920x1080, select Course 1, and click "开始上课" to enter #courseFrame!
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await evalJS("document.querySelectorAll('.course-item')[0]?.click()");
    await sleep(150);
    await evalJS("document.getElementById('btnHeroLaunch')?.click()");
    for (let i = 0; i < 40; i++) {
      const ready = await evalJS("!!(document.getElementById('courseFrame')?.contentWindow?.__GO_V2__)");
      if (ready) break;
      await sleep(150);
    }
    await sleep(400);

    const inCourseCheck = await evalJS(`(function(){
      const extHidden = document.getElementById('externalPlayerBar')?.classList.contains('hidden');
      const doc = document.getElementById('courseFrame').contentDocument;
      const backR = doc.querySelector('.host-back-btn')?.getBoundingClientRect();
      const brandR = doc.querySelector('.brand-btn')?.getBoundingClientRect();
      const heroR = doc.querySelector('.hero-card')?.getBoundingClientRect();
      const flowR = doc.querySelector('.flow-section')?.getBoundingClientRect();
      return {
        extHidden,
        noOverlap: !!(backR && brandR && backR.right <= brandR.left + 1),
        topGap: heroR ? Math.round(heroR.top) : 0,
        bottomGap: flowR ? Math.round(1080 - flowR.bottom) : 0
      };
    })()`);
    console.log("CHECK 1920x1080 IN-COURSE HOME:", JSON.stringify(inCourseCheck));
    if (!inCourseCheck.extHidden || !inCourseCheck.noOverlap) {
      throw new Error("In-course header overlap check failed: " + JSON.stringify(inCourseCheck));
    }
    await snap("hall_1920x1080_in_course_home.png");

    // Enter active lesson step T04 inside #courseFrame and verify zero top-bar collision
    await evalJS("document.getElementById('courseFrame').contentWindow.__GO_V2__.goToStep('T04')");
    await sleep(450);
    const inLessonCheck = await evalJS(`(function(){
      const doc = document.getElementById('courseFrame').contentDocument;
      const backR = doc.querySelector('.cls-top-l .host-back-btn')?.getBoundingClientRect();
      const homeR = doc.querySelector('.cls-top-l .cls-home-btn')?.getBoundingClientRect();
      const dropR = doc.querySelector('.cls-top-l .cls-step-drop')?.getBoundingClientRect();
      return {
        noOverlap: !!(backR && homeR && dropR && backR.right <= homeR.left + 1 && homeR.right <= dropR.left + 1)
      };
    })()`);
    console.log("CHECK 1920x1080 IN-COURSE T04:", JSON.stringify(inLessonCheck));
    if (!inLessonCheck.noOverlap) {
      throw new Error("In-lesson top-left overlap check failed: " + JSON.stringify(inLessonCheck));
    }
    await snap("hall_1920x1080_in_course_T04.png");

    console.log("LAUNCHER_AUDIT PASS");
  } finally {
    if (cdp) cdp.close();
    edgeProc.kill();
    try { launcherProc.kill(); } catch (e) {}
  }
})();
