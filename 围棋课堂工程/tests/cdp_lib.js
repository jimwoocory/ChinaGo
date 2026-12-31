const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const net = require("net");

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
    const listeners = [];
    let nextId = 1;

    function sendFrame(str) {
      const payload = Buffer.from(str, "utf8");
      const mask = crypto.randomBytes(4);
      let hdr;
      if (payload.length < 126) {
        hdr = Buffer.alloc(2);
        hdr[0] = 0x81;
        hdr[1] = 0x80 | payload.length;
      } else if (payload.length < 65536) {
        hdr = Buffer.alloc(4);
        hdr[0] = 0x81;
        hdr[1] = 0x80 | 126;
        hdr.writeUInt16BE(payload.length, 2);
      } else {
        hdr = Buffer.alloc(10);
        hdr[0] = 0x81;
        hdr[1] = 0x80 | 127;
        hdr.writeBigUInt64BE(BigInt(payload.length), 2);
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
            onEvent(fn) { listeners.push(fn); },
            close() { sock.destroy(); }
          });
        }
        return;
      }
      while (buf.length >= 2) {
        const b1 = buf[1] & 0x7f;
        let offset = 2;
        let len = b1;
        if (b1 === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          offset = 4;
        } else if (b1 === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          offset = 10;
        }
        if (buf.length < offset + len) return;
        const body = buf.slice(offset, offset + len).toString("utf8");
        buf = buf.slice(offset + len);
        try {
          const msg = JSON.parse(body);
          if (msg.id && pending.has(msg.id)) {
            const p = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
            else p.res(msg.result);
          } else if (msg.method) {
            listeners.forEach((fn) => fn(msg));
          }
        } catch (e) {}
      }
    });
    sock.on("error", reject);
  });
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

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));


function findBrowserBin() {
  const cands = [
    process.env.CHROME_BIN,
    findBrowserBin(),
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  ].filter(Boolean);
  for (const p of cands) {
    if (fs.existsSync(p)) return p;
  }
  return "google-chrome";
}

async function launch(htmlPath, dbgPort, profileDir) {
  const { spawn } = require("child_process");
  const stat = fs.statSync(htmlPath);
  const indexFile = stat.isDirectory() ? path.join(htmlPath, "index.html") : htmlPath;
  const baseDir = path.dirname(indexFile);

  const srv = http.createServer((req, res) => {
    const cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);
    if (cleanUrl === "/favicon.ico") {
      res.writeHead(204);
      res.end();
      return;
    }
    const targetFile = (cleanUrl === "/" || cleanUrl === "/index.html")
      ? indexFile
      : path.resolve(baseDir, "." + cleanUrl);
    if (!targetFile.startsWith(path.resolve(baseDir)) || !fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found: " + cleanUrl);
      return;
    }
    const ext = path.extname(targetFile).toLowerCase();
    const ct = MIME[ext] || "application/octet-stream";
    const fstat = fs.statSync(targetFile);
    const total = fstat.size;
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : 0;
        const end = m[2] ? Math.min(total - 1, parseInt(m[2], 10)) : total - 1;
        if (start <= end && start < total) {
          res.writeHead(206, {
            "Content-Type": ct,
            "Accept-Ranges": "bytes",
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Content-Length": end - start + 1
          });
          fs.createReadStream(targetFile, { start, end }).pipe(res);
          return;
        }
      }
    }
    res.writeHead(200, {
      "Content-Type": ct,
      "Accept-Ranges": "bytes",
      "Content-Length": total
    });
    fs.createReadStream(targetFile).pipe(res);
  });

  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  fs.mkdirSync(profileDir, { recursive: true });
  const proc = spawn(
    findBrowserBin(),
    [
      "--headless=new",
      "--disable-gpu",
      "--autoplay-policy=no-user-gesture-required",
      "--remote-debugging-port=" + dbgPort,
      "--user-data-dir=" + profileDir,
      "--no-first-run",
      "http://127.0.0.1:" + srv.address().port + "/"
    ]
  );
  let targets;
  for (let i = 0; i < 50; i++) {
    try {
      targets = await httpGetJson("http://127.0.0.1:" + dbgPort + "/json");
      if (targets.find((t) => t.type === "page")) break;
    } catch (e) {}
    await sleep(200);
  }
  const cdp = await connectWS(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  const errors = [];
  cdp.onEvent((m) => {
    if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console:" + JSON.stringify(m.params.args).slice(0, 300));
  });
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  const evalJS = async (e) => {
    const r = await cdp.send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) errors.push("eval:" + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result ? r.result.value : undefined;
  };
  const snap = async (out) => {
    const s = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(out, Buffer.from(s.data, "base64"));
  };
  const viewport = async (w, h, mobile, dpr) => {
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: !!mobile, maxTouchPoints: 5 });
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr || 1, mobile: !!mobile });
    await sleep(300);
  };
  const close = () => { cdp.close(); proc.kill(); srv.close(); };
  return { cdp, evalJS, snap, viewport, close, errors, sleep };
}

module.exports = { launch, sleep };
