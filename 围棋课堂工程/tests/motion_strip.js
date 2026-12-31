/* 渲染骨骼角色动作条带（8 种动作 × 8 帧，每格 240×300）→ out/audit/motion_<char>.jpg */
const fs = require("fs");
const path = require("path");
const { launch } = require(path.join(__dirname, "cdp_lib.js"));

const ROOT = path.resolve(__dirname, "..");
const HTML = path.join(ROOT, "out", "第01课_围棋的起源与规则.html");
const OUT_DIR = path.join(ROOT, "out", "audit");

async function renderMotionSheet(b, charName) {
  const res = await b.evalJS(`(async () => {
    const charName = ${JSON.stringify(charName)};
    window.XXQY_PUPPET_POOL.init();
    const p = window.XXQY_PUPPET_POOL.get(charName);
    if (!p) return { ok: false, err: "missing puppet: " + charName };

    await Promise.all(Object.values(p.images).map(im => im.complete && im.naturalWidth ? null : new Promise(r => { im.onload = r; im.onerror = r; })));

    const motions = [
      { id: "idle", label: "idle 呼吸" },
      { id: "talk", label: "talk 说话" },
      { id: "wave", label: "wave 挥手", opts: { side: "L" } },
      { id: "point", label: "point 指物", opts: { side: "R", angle: 92 } },
      { id: "walk", label: "walk 行走" },
      { id: "cheer", label: "cheer 欢呼" },
      { id: "think", label: "think 思考" },
      { id: "nod", label: "nod 点头" }
    ];
    const frames = 8;
    const cellW = 240, cellH = 300;
    const labelW = 120;
    const cv = document.createElement("canvas");
    cv.width = labelW + frames * cellW;
    cv.height = motions.length * cellH + 40;
    const ctx = cv.getContext("2d");

    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#1d2433";
    ctx.fillRect(0, 0, cv.width, 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("骨骼动作审核 · " + charName + "  (8 动作 × 8 帧, 含眨眼/张嘴检验)", 18, 27);

    for (let r = 0; r < motions.length; r++) {
      const m = motions[r];
      const y0 = 40 + r * cellH;
      ctx.fillStyle = r % 2 === 0 ? "#f3ede0" : "#eae2d0";
      ctx.fillRect(0, y0, labelW, cellH);
      ctx.fillStyle = "#223047";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(m.id, 14, y0 + 140);
      ctx.font = "13px sans-serif";
      ctx.fillStyle = "#5a6577";
      ctx.fillText(m.label.split(" ")[1] || "", 14, y0 + 164);

      for (let f = 0; f < frames; f++) {
        const x0 = labelW + f * cellW;
        ctx.fillStyle = (r + f) % 2 === 0 ? "#fffaf0" : "#f7f1e3";
        ctx.fillRect(x0, y0, cellW, cellH);
        ctx.strokeStyle = "rgba(0,0,0,0.08)";
        ctx.strokeRect(x0, y0, cellW, cellH);

        const footX = x0 + cellW / 2;
        const footY = y0 + cellH - 28;
        ctx.strokeStyle = "rgba(40,80,140,0.22)";
        ctx.beginPath();
        ctx.moveTo(x0 + 16, footY);
        ctx.lineTo(x0 + cellW - 16, footY);
        ctx.stroke();

        const t = f * 0.18;
        const pose = Object.assign({}, window.XXQY_resolveMotion(m.id, t, 0.25, m.opts || {}));
        if (m.id === "idle" && f === 3) pose.blink = 0.55;
        if (m.id === "idle" && f === 4) pose.blink = 1.0;
        if (m.id === "talk") pose.mouth = [0.05, 0.45, 0.9, 0.6, 0.15, 0.85, 0.5, 0.08][f];

        p.draw(ctx, footX, footY, 240, pose, false);

        ctx.fillStyle = "rgba(30,40,60,0.65)";
        ctx.font = "11px sans-serif";
        ctx.fillText("f" + f + " t=" + t.toFixed(2) + (pose.blink > 0.3 ? " [BLINK]" : ""), x0 + 8, y0 + 18);
      }
    }
    return { ok: true, dataUrl: cv.toDataURL("image/jpeg", 0.9), w: cv.width, h: cv.height };
  })()`);

  if (!res || !res.ok) throw new Error((res && res.err) || "motion sheet failed");
  const base64 = res.dataUrl.replace(/^data:image\/jpeg;base64,/, "");
  const outP = path.join(OUT_DIR, `motion_${charName}.jpg`);
  fs.writeFileSync(outP, Buffer.from(base64, "base64"));
  console.log(`SAVED ${outP} (${res.w}x${res.h}) errs=${b.errors.length}`);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const chars = process.argv.slice(2);
  if (!chars.length) chars.push("qing");
  const b = await launch(HTML, 19661, path.join(OUT_DIR, "motion_prof"));
  try {
    for (let i = 0; i < 40; i++) {
      if (await b.evalJS("!!window.XXQY_PUPPET_POOL")) break;
      await b.sleep(150);
    }
    for (const c of chars) {
      await renderMotionSheet(b, c);
    }
    if (b.errors.length) console.log("ERRORS:", b.errors);
  } finally {
    b.close();
  }
})();
