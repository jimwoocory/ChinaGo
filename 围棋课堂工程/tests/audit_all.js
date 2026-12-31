/* 小小棋友会 · 全环节 × 3年龄档 × 3尺寸 自动化审计与拼图 */
const path = require("path");
const fs = require("fs");
const { spawnSync } = require("child_process");
const { launch } = require(path.join(__dirname, "cdp_lib.js"));

const OUT_ROOT = path.resolve(__dirname, "..", "out");
const AUDIT_DIR = path.join(OUT_ROOT, "audit");
fs.mkdirSync(AUDIT_DIR, { recursive: true });

const VIEWPORTS = [
  [390, 844, true],
  [844, 390, true],
  [1440, 900, false]
];

(async () => {
  const issues = [];
  let totalShots = 0;

  for (const [tag, file, port] of [
    ["L01", path.join("第01课_围棋的起源与规则", "index.html"), 19621],
    ["L02", path.join("第02课_棋子的气", "index.html"), 19622]
  ]) {
    const b = await launch(path.join(OUT_ROOT, file), port, path.join(AUDIT_DIR, "prof_" + tag));
    try {
      for (let i = 0; i < 40; i++) {
        if (await b.evalJS("!!(window.XXQY_APP && window.__GO_V2__)")) break;
        await b.sleep(150);
      }

      for (const [w, h, mobile] of VIEWPORTS) {
        await b.viewport(w, h, mobile, mobile ? 2 : 1);
        for (const age of ["age3", "k4", "k5"]) {
          await b.evalJS(`window.__GO_V2__.setAgeMode('${age}')`);
          const ids = await b.evalJS(`window.LESSON_STEPS.filter(s => s.ages.includes('${age}')).map(s => s.id)`);
          const shots = [];
          for (const id of ids) {
            const errStart = b.errors.length;
            await b.evalJS(`window.__GO_V2__.goToStep('${id}')`);
            await b.sleep(160);
            const info = await b.evalJS(`(function(){
              const st = document.querySelector('#lessonView .stage-card');
              const sr = st ? st.getBoundingClientRect() : null;
              const overflow = st ? Math.round(st.scrollHeight - st.clientHeight) : 0;
              const svg = document.querySelector('#lessonView svg.go-board');
              let boardOut = false;
              if (svg && sr) {
                const br = svg.getBoundingClientRect();
                if (br.width > 0 && br.height > 0) {
                  boardOut = br.top < sr.top - 2 || br.bottom > sr.bottom + 2 || br.left < sr.left - 2 || br.right > sr.right + 2;
                }
              }
              return { overflow, boardOut, cur: window.__GO_V2__.state.stepId };
            })()`);
            const newErrs = b.errors.slice(errStart);
            if (newErrs.length || info.overflow > 4 || info.boardOut || info.cur !== id) {
              issues.push({ tag, w, h, age, id, ...info, errs: newErrs.length });
            }
            const shotPath = path.join(AUDIT_DIR, `${tag}_${w}x${h}_${age}_${id}.jpg`);
            const shot = await b.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 72 });
            fs.writeFileSync(shotPath, Buffer.from(shot.data, "base64"));
            shots.push(shotPath);
            totalShots += 1;
          }
          // Generate contact sheets (max 12 tiles per sheet)
          const py = `
import math, os, sys
from PIL import Image, ImageDraw
paths = sys.argv[2:]
out_prefix = sys.argv[1]
tw, th = 360, 260
cols = 4
for gi in range(0, len(paths), 12):
    chunk = paths[gi:gi+12]
    rows = math.ceil(len(chunk)/cols)
    sheet = Image.new("RGB", (cols*tw, rows*th), (240,240,240))
    draw = ImageDraw.Draw(sheet)
    for idx, p in enumerate(chunk):
        im = Image.open(p).convert("RGB")
        im.thumbnail((tw-8, th-26))
        x = (idx%cols)*tw + (tw - im.width)//2
        y = (idx//cols)*th + 20
        sheet.paste(im, (x, y))
        label = os.path.basename(p).replace(".jpg", "")
        draw.text(((idx%cols)*tw + 6, (idx//cols)*th + 4), label, fill=(20,30,50))
    suf = f"_p{gi//12+1}" if len(paths) > 12 else ""
    sheet.save(out_prefix + suf + ".jpg", quality=82)
`;
          const prefix = path.join(AUDIT_DIR, `sheet_${tag}_${w}x${h}_${age}`);
          spawnSync("python", ["-c", py, prefix, ...shots], { stdio: "inherit" });
        }
      }
      // Verify feedback voice literals coverage
      const cov = await b.evalJS(`(function(){
        const src = [...document.scripts].map(s=>s.textContent).join('\\n');
        const lits = new Set();
        for (const re of [/app\\.setHostFeedback\\(\\s*"([^"]+)"/g, /app\\.markDone\\(\\s*"([^"]+)"/g, /app\\.say\\(\\s*"([^"]+)"/g, /\\bline:\\s*"([^"]+)"/g]) {
          let m; while ((m = re.exec(src))) lits.add(m[1]);
        }
        const miss = [...lits].filter(t => !window.XXQY_VOICE[t]);
        return { totalLiterals: lits.size, missing: miss };
      })()`);
      console.log(`VOICE ${tag}:`, JSON.stringify(cov));
      if (cov.missing.length) issues.push({ tag, type: "missingVoice", missing: cov.missing });
    } finally {
      b.close();
    }
  }

  console.log(`AUDIT_ALL DONE: totalShots=${totalShots}, issues=${issues.length}`);
  if (issues.length) {
    console.log(JSON.stringify(issues, null, 2));
    process.exitCode = 1;
  }
})();
