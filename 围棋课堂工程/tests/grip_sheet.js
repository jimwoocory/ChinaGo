/* 截图审核：6 步真人标准执子手势 + 大屏放大示范弹窗 + T04 + CLIP_B（1440×900 & 390×844） */
const path = require("path");
const fs = require("fs");
const { spawnSync } = require("child_process");
const { launch } = require(path.join(__dirname, "cdp_lib.js"));

const OUT_ROOT = path.resolve(__dirname, "..", "out");
const AUDIT_DIR = path.join(OUT_ROOT, "audit");
fs.mkdirSync(AUDIT_DIR, { recursive: true });

(async () => {
  const b = await launch(path.join(OUT_ROOT, "第01课_围棋的起源与规则", "index.html"), 19671, path.join(AUDIT_DIR, "grip_prof"));
  const shots = [];
  try {
    for (let i = 0; i < 40; i++) {
      if (await b.evalJS("!!(window.XXQY_APP && window.__GO_V2__)")) break;
      await b.sleep(150);
    }

    // 1. Capture all 6 3D child-hand grip steps inside T04
    await b.viewport(1440, 900, false, 1);
    await b.evalJS(`window.__GO_V2__.goToStep('T04');`);
    await b.sleep(300);
    for (let gi = 0; gi < 6; gi++) {
      await b.evalJS(`document.querySelectorAll('.grip-widget .grip-step-pill')[${gi}]?.click();`);
      await b.sleep(280);
      const p = path.join(AUDIT_DIR, `grip6_step_${gi + 1}.png`);
      const rect = await b.evalJS(`(function(){ const r = document.querySelector('.grip-widget').getBoundingClientRect(); return { x: Math.max(0, r.x - 6), y: Math.max(0, r.y - 6), width: r.width + 12, height: r.height + 12, scale: 1 }; })()`);
      const s = await b.cdp.send("Page.captureScreenshot", { format: "png", clip: rect });
      fs.writeFileSync(p, Buffer.from(s.data, "base64"));
      shots.push([p, `Step ${gi + 1} 3D Child Grip in T04`]);
    }

    // 2. Capture full-screen Grip Showcase Modal (放大示范 + 0.5x慢动作 + 食指指甲面特写镜 + 执子小口诀)
    await b.evalJS(`document.querySelectorAll('.grip-widget .grip-step-pill')[2]?.click(); document.querySelector('.grip-zoom-btn')?.click();`);
    await b.sleep(380);
    const pModal = path.join(AUDIT_DIR, `grip6_modal_1440x900.png`);
    await b.snap(pModal);
    shots.push([pModal, `1440x900 3D Grip Showcase Modal (Step 3 + 2.3x Loupe + SlowMo)`]);
    await b.evalJS(`window.XXQY_UI_MODALS.closeModal();`);
    await b.sleep(150);

    // 3. Capture T04 & CLIP_B at 1440x900 and 390x844
    for (const [name, w, h, mobile] of [
      ["1440x900", 1440, 900, false],
      ["390x844", 390, 844, true]
    ]) {
      await b.viewport(w, h, mobile, mobile ? 2 : 1);
      await b.evalJS(`window.__GO_V2__.goToStep('T04');`);
      await b.sleep(350);
      const pT04 = path.join(AUDIT_DIR, `grip6_${name}_T04.png`);
      await b.snap(pT04);
      shots.push([pT04, `${name} T04 (3D Step 3 Hold + Board)`]);

      await b.evalJS(`window.__GO_V2__.goToStep('CLIP_B');`);
      await b.sleep(350);
      await b.evalJS(`window.XXQY_APP.storyPlayer.seek(3.2);`);
      await b.sleep(260);
      const pB1 = path.join(AUDIT_DIR, `grip6_${name}_CLIP_B_hold.png`);
      await b.snap(pB1);
      shots.push([pB1, `${name} CLIP_B t=3.2s (Full-bleed 3D Step 3 + Loupe)`]);
    }

    await b.viewport(1440, 900, false, 1);
    await b.evalJS(`window.__GO_V2__.goToStep('CLIP_B');`);
    await b.sleep(250);
    await b.evalJS(`window.XXQY_APP.storyPlayer.seek(10.2);`);
    await b.sleep(250);
    const pBPlace = path.join(AUDIT_DIR, `grip6_1440x900_CLIP_B_place.png`);
    await b.snap(pBPlace);
    shots.push([pBPlace, `1440x900 CLIP_B t=10.2s (Step 5 Retract Index + Place)`]);

    await b.evalJS(`window.XXQY_APP.storyPlayer.seek(13.8);`);
    await b.sleep(250);
    const pB2 = path.join(AUDIT_DIR, `grip6_1440x900_CLIP_B_cue1_tip.png`);
    await b.snap(pB2);
    shots.push([pB2, `1440x900 CLIP_B t=13.8s (Cue 1 Thumb+Index Bowl Tip)`]);

    const py = `
import json, math, sys
from PIL import Image, ImageDraw
out_p = sys.argv[1]
items = json.loads(sys.argv[2])
tw, th = 720, 460
cols = 2
rows = math.ceil(len(items) / cols)
sheet = Image.new("RGB", (cols * tw, rows * th), (242, 238, 228))
dr = ImageDraw.Draw(sheet)
for i, (p, lbl) in enumerate(items):
    im = Image.open(p).convert("RGB")
    im.thumbnail((tw - 16, th - 32))
    ox = (i % cols) * tw
    oy = (i // cols) * th
    sheet.paste(im, (ox + (tw - im.width) // 2, oy + 26 + (th - 32 - im.height) // 2))
    dr.rectangle([ox, oy, ox + tw, oy + 24], fill=(28, 36, 52))
    dr.text((ox + 8, oy + 6), lbl, fill=(255, 255, 255))
sheet.save(out_p, quality=90)
print("SAVED", out_p, len(items))
`;
    spawnSync("python", ["-c", py, path.join(AUDIT_DIR, "grip_sheet.jpg"), JSON.stringify(shots)], { stdio: "inherit" });
    if (b.errors.length) {
      console.log("ERRORS:", b.errors);
      process.exitCode = 1;
    }
  } finally {
    b.close();
  }
})();
