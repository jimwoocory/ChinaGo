/* 小小棋友会 · 故事动画逐句截图与关键帧对齐断言 */
const path = require("path");
const fs = require("fs");
const { spawnSync } = require("child_process");
const { launch } = require(path.join(__dirname, "cdp_lib.js"));

const OUT_ROOT = path.resolve(__dirname, "..", "out");
const AUDIT_DIR = path.join(OUT_ROOT, "audit");
fs.mkdirSync(AUDIT_DIR, { recursive: true });

(async () => {
  const failures = [];
  for (const [tag, file, port] of [
    ["L01", path.join("第01课_围棋的起源与规则", "index.html"), 19631],
    ["L02", path.join("第02课_棋子的气", "index.html"), 19632]
  ]) {
    const b = await launch(path.join(OUT_ROOT, file), port, path.join(AUDIT_DIR, "story_prof_" + tag));
    const shots = [];
    try {
      for (let i = 0; i < 40; i++) {
        if (await b.evalJS("!!(window.XXQY_APP && window.__GO_V2__)")) break;
        await b.sleep(150);
      }
      await b.viewport(1280, 800, false, 1);

      const clips = [
        ["k5", "CLIP_A"],
        ["k5", "CLIP_B"],
        ["k5", "CLIP_C"],
        ["k5", "CLIP_D"],
        ["age3", "CLIP_D"]
      ];
      for (const [age, cid] of clips) {
        await b.evalJS(`window.__GO_V2__.setAgeMode('${age}')`);
        await b.evalJS(`window.__GO_V2__.goToStep('${cid}')`);
        await b.sleep(450);

        const expectedCounts = tag === "L01"
          ? { "k5:CLIP_A": 16, "k5:CLIP_B": 9, "k5:CLIP_C": 4, "k5:CLIP_D": 5, "age3:CLIP_D": 3 }
          : { "k5:CLIP_A": 11, "k5:CLIP_B": 6, "k5:CLIP_C": 4, "k5:CLIP_D": 5, "age3:CLIP_D": 3 };
        const expN = expectedCounts[`${age}:${cid}`];

        const meta = await b.evalJS(`(function(){
          const p = window.XXQY_APP.storyPlayer;
          const cues = p.script.cues;
          const kfs = p.script.keyframes;
          const unaligned = [];
          const badPauses = [];
          for (let i = 0; i < cues.length; i++) {
            const c = cues[i];
            const ok = kfs.some(k => Math.abs(k.t - c.start) < 0.01);
            if (!ok) unaligned.push(c.text);
            if (i > 0) {
              const gap = c.start - cues[i - 1].end;
              const need = Math.min(c.origPause !== undefined ? c.origPause : 0.35, 0.35) - 0.01;
              if (gap < need) badPauses.push(i + ':' + gap.toFixed(2) + '<' + need.toFixed(2));
            }
          }
          return { count: cues.length, dur: Number(p.duration.toFixed(1)), cues: cues.map(c => ({ start: c.start, end: c.end, text: c.text })), unaligned, badPauses };
        })()`);
        if (expN && meta.count !== expN) {
          failures.push(`${tag} ${age} ${cid} cue count ${meta.count} != ${expN}`);
        }
        if (meta.unaligned.length) {
          failures.push(`${tag} ${age} ${cid} unaligned keyframes: ${meta.unaligned.join("; ")}`);
        }
        if (meta.badPauses.length) {
          failures.push(`${tag} ${age} ${cid} flattened pauses: ${meta.badPauses.join("; ")}`);
        }
        console.log(`  CHECK ${tag} ${age} ${cid}: cues=${meta.count} dur=${meta.dur}s unaligned=${meta.unaligned.length} badPauses=${meta.badPauses.length}`);

        for (let i = 0; i < meta.cues.length; i++) {
          const c = meta.cues[i];
          const mid = (c.start + c.end) / 2;
          await b.evalJS(`window.XXQY_APP.storyPlayer.seekAsync(${mid})`);
          await b.sleep(80);
          const lbl = `${tag}_${age}_${cid}_${i + 1}`;
          const sp = path.join(AUDIT_DIR, `${lbl}.jpg`);
          const s = await b.cdp.send("Page.captureScreenshot", {
            format: "jpeg", quality: 78,
            clip: { x: 0, y: 58, width: 1280, height: 640, scale: 0.5 }
          });
          fs.writeFileSync(sp, Buffer.from(s.data, "base64"));
          shots.push([sp, lbl]);
          console.log(`  CAPTURED ${lbl}: ${c.text}`);
        }
      }

      if (b.errors.length) failures.push(`${tag} JS errors: ${b.errors.join("; ")}`);
      const py = `
import json, math, os, sys
from PIL import Image, ImageDraw
out_path = sys.argv[1]
items = json.loads(sys.argv[2])
tw, th = 640, 344
cols = 3
rows = math.ceil(len(items)/cols)
sheet = Image.new("RGB", (cols*tw, rows*th), (245,245,245))
draw = ImageDraw.Draw(sheet)
for idx, (p, lbl) in enumerate(items):
    im = Image.open(p).convert("RGB")
    im.thumbnail((tw-8, th-24))
    x = (idx%cols)*tw + 4
    y = (idx//cols)*th + 20
    sheet.paste(im, (x, y))
    draw.text((x+4, y-16), lbl, fill=(10,20,45))
sheet.save(out_path, quality=84)
print("SAVED", out_path, len(items))
`;
      spawnSync("python", ["-c", py, path.join(AUDIT_DIR, `story_${tag}.jpg`), JSON.stringify(shots)], { stdio: "inherit" });
    } finally {
      b.close();
    }
  }

  console.log(`STORY_SHEET DONE: failures=${failures.length}`);
  if (failures.length) {
    console.log(failures);
    process.exitCode = 1;
  }
})();
