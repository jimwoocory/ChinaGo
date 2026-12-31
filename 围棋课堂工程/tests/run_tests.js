/* 小小棋友会 · 7尺寸全面自动化功能与视觉测试 */
const path = require("path");
const fs = require("fs");
const { launch } = require(path.join(__dirname, "cdp_lib.js"));

const ROOT = path.resolve(__dirname, "..", "out");
const SHOT_ROOT = path.join(ROOT, "shots_full");
fs.mkdirSync(SHOT_ROOT, { recursive: true });

const VIEWPORTS = [
  { name: "360x780", w: 360, h: 780, mobile: true, dpr: 2, portrait: true },
  { name: "375x667", w: 375, h: 667, mobile: true, dpr: 2, portrait: true },
  { name: "390x844", w: 390, h: 844, mobile: true, dpr: 2, portrait: true },
  { name: "844x390", w: 844, h: 390, mobile: true, dpr: 2, portrait: false },
  { name: "956x440", w: 956, h: 440, mobile: true, dpr: 2, portrait: false },
  { name: "1440x900", w: 1440, h: 900, mobile: false, dpr: 1, portrait: false },
  { name: "3840x2160", w: 3840, h: 2160, mobile: false, dpr: 1, portrait: false }
];

function checkHygiene(htmlPath) {
  const raw = fs.readFileSync(htmlPath, "utf8");
  const sizeMB = Buffer.byteLength(raw, "utf8") / (1024 * 1024);
  const stripped = raw.replace(/data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+/gi, "<DATA>");
  // Check visible metadata / user-facing text for forbidden tokens
  const titleMatch = stripped.match(/<title>([^<]+)<\/title>/);
  const title = titleMatch ? titleMatch[1] : "";
  const badHits = [];
  for (const re of [/Neural/i, /\bedge-tts\b/i, /\bTTS\b/, /Nano\s*Banana/i, /\bGemini\b/i, /\bOmni\s*1\.2/i, /Google\s*Flow/i, /XXQY_RIGS/]) {
    if (re.test(stripped)) badHits.push(String(re));
  }
  if (/V\d/i.test(title)) badHits.push("title-version:" + title);
  // Check launcher LESSON_STEPS protocol
  const idx = stripped.indexOf("LESSON_STEPS");
  const after = idx >= 0 ? stripped.slice(idx, idx + 80) : "";
  const hasBracket = idx >= 0 && after.indexOf("[") >= 0 && after.indexOf("[") < 60;
  const hasUnquotedId = /\{\s*id\s*:\s*["']S00["']/.test(stripped);
  return { sizeMB: Number(sizeMB.toFixed(2)), title, badHits, hasBracket, hasUnquotedId };
}

async function waitReady(b) {
  for (let i = 0; i < 40; i++) {
    const ok = await b.evalJS(`!!(window.XXQY_APP && window.__GO_V2__)`);
    if (ok) return;
    await b.sleep(150);
  }
  throw new Error("App failed to boot");
}

async function runLesson(lessonTag, htmlFile, dbgPort) {
  console.log(`\n================ ${lessonTag}: ${htmlFile} ================`);
  const hp = path.join(ROOT, htmlFile);
  const hyg = checkHygiene(hp);
  console.log("HYGIENE:", JSON.stringify(hyg));
  if (hyg.sizeMB > 8) throw new Error(`${lessonTag} exceeds 8MB: ${hyg.sizeMB}MB`);
  if (!hyg.hasBracket || !hyg.hasUnquotedId) throw new Error(`${lessonTag} breaks launcher LESSON_STEPS protocol`);
  if (hyg.badHits.length) throw new Error(`${lessonTag} hygiene violations: ${hyg.badHits.join(", ")}`);

  const outDir = path.join(SHOT_ROOT, lessonTag);
  fs.mkdirSync(outDir, { recursive: true });
  const b = await launch(hp, dbgPort, path.join(outDir, "prof"));
  const failures = [];
  try {
    await waitReady(b);

    // Multi-viewport layout checks
    for (const vp of VIEWPORTS) {
      await b.viewport(vp.w, vp.h, vp.mobile, vp.dpr);
      await b.evalJS(`document.body.classList.remove('forced-landscape'); window.XXQY_APP.goView('home');`);
      await b.sleep(220);
      if (["360x780", "1440x900", "3840x2160"].includes(vp.name)) {
        await b.snap(path.join(outDir, `${vp.name}_home.png`));
      }
      const homeChk = await b.evalJS(`(function(){
        const btn = document.querySelector('.btn-primary');
        const r = btn ? btn.getBoundingClientRect() : null;
        return { ok: !!(r && r.height >= 48 && r.right <= window.innerWidth + 1 && r.left >= -1) };
      })()`);
      if (!homeChk.ok) failures.push(`${vp.name}: home primary btn out of bounds`);

      // Check T02 board sizing
      await b.evalJS(`window.__GO_V2__.goToStep('T02');`);
      await b.sleep(220);
      const boardChk = await b.evalJS(`(function(){
        const bf = document.querySelector('.board-frame');
        const r = bf ? bf.getBoundingClientRect() : { width: 0, height: 0, top: 0, bottom: 0 };
        const smallBtns = [...document.querySelectorAll('.cls-bottom button')].filter(el => {
          const br = el.getBoundingClientRect();
          return br.width > 0 && br.height > 0 && br.height < 47;
        }).length;
        return { boardW: Math.round(r.width), ratio: Number((r.width / window.innerWidth).toFixed(2)), smallBtns };
      })()`);
      if (vp.portrait && boardChk.ratio < 0.92) failures.push(`${vp.name}: portrait board ratio ${boardChk.ratio} < 0.92`);
      if (boardChk.smallBtns > 0) failures.push(`${vp.name}: ${boardChk.smallBtns} bottom buttons < 48px`);
      if (["360x780", "390x844", "844x390", "1440x900", "3840x2160"].includes(vp.name)) {
        await b.snap(path.join(outDir, `${vp.name}_T02.png`));
      }
      console.log(`  VP ${vp.name}: boardW=${boardChk.boardW} ratio=${boardChk.ratio} smallBtns=${boardChk.smallBtns}`);
    }

    // Functional tests at 1440x900
    await b.viewport(1440, 900, false, 1);
    await b.evalJS(`window.__GO_V2__.setAgeMode('k5');`);
    await b.sleep(150);

    // Check story rendering + cue-voice sync across ALL story clips
    const storyClips = await b.evalJS(`window.LESSON_STEPS.filter(s => s.type === 'story').map(s => s.id)`);
    for (const sid of storyClips) {
      await b.evalJS(`window.__GO_V2__.goToStep(${JSON.stringify(sid)});`);
      await b.sleep(200);
      if (sid === "CLIP_A") {
        await b.sleep(350);
        await b.snap(path.join(outDir, `1440x900_CLIP_A.png`));
      }
      const syncRes = await b.evalJS(`(function(){
        const p = window.XXQY_APP.storyPlayer;
        const cues = (p && p.script && p.script.cues) || [];
        const misses = [];
        for (const c of cues) {
          p.seek((c.start + c.end) / 2);
          const capEl = document.querySelector('#lessonView .story-caption');
          const capTxt = capEl ? capEl.textContent : '';
          if (capTxt !== c.text) misses.push('captionMismatch:' + c.text + '!=' + capTxt);
          if (c.nativeAudio) {
            const kf = p.getActiveKeyframe();
            if (!kf || !kf.k0 || !kf.k0.video) misses.push('nativeAudioNoVideo:' + c.text);
          } else if (!window.XXQY_VOICE || !window.XXQY_VOICE[c.text]) {
            misses.push('missingVoice:' + c.text);
          }
        }
        return { count: cues.length, nativeCount: cues.filter(c => c.nativeAudio).length, dur: Math.round(p ? p.duration : 0), misses };
      })()`);
      console.log(`  STORY ${sid}:`, JSON.stringify(syncRes));
      if (!syncRes.count || syncRes.misses.length) failures.push(`${sid} sync: ${syncRes.misses.join("; ")}`);
      const vidRes = await b.evalJS(`(async function(){
        const p = window.XXQY_APP.storyPlayer;
        const vids = [...new Set(((p && p.script && p.script.keyframes) || []).map(k => k.video).filter(Boolean))];
        const bad = [];
        for (const vid of vids) {
          const el = p.videos[vid];
          if (!el) { bad.push(vid + ':noEl'); continue; }
          for (let w = 0; w < 40 && el.readyState < 2; w++) {
            await new Promise(r => setTimeout(r, 100));
          }
          if (el.readyState < 2 || el.videoWidth !== 1280 || el.videoHeight !== 720) {
            bad.push(vid + ':rs=' + el.readyState + ':' + el.videoWidth + 'x' + el.videoHeight);
          }
        }
        // Verify native video audio unmuted playback & zero external TTS dubbing overlap on nativeAudio cues
        const nativeCues = ((p && p.script && p.script.cues) || []).filter(c => c.nativeAudio);
        for (const nc of nativeCues) {
          window.XXQY_APP.sound.setMuted(false);
          p.seek(nc.start + 0.4);
          p.play();
          await new Promise(r => setTimeout(r, 120));
          const kf = p.getActiveKeyframe();
          const vEl = kf && kf.k0 && kf.k0.video ? p.videos[kf.k0.video] : null;
          const ttsPaused = !!(window.XXQY_APP.sound.voiceEl && window.XXQY_APP.sound.voiceEl.paused);
          if (!vEl || vEl.muted || vEl.volume < 0.99 || !ttsPaused) {
            bad.push('nativeAudioState:' + (kf && kf.k0 && kf.k0.video) + ':muted=' + (vEl && vEl.muted) + ':vol=' + (vEl && vEl.volume) + ':ttsPaused=' + ttsPaused);
          }
          p.pause();
        }
        return { count: vids.length, nativeVerified: nativeCues.length, bad };
      })()`);
      console.log(`  VIDEOS ${sid}:`, JSON.stringify(vidRes));
      if (vidRes.bad.length) failures.push(`${sid} videos: ${vidRes.bad.join("; ")}`);
    }

    // Check 100% voice coverage for all prompt strings AND spoken feedback literals
    const covRes = await b.evalJS(`(function(){
      const missingPrompts = window.LESSON_STEPS.filter(s => s.prompt && !window.XXQY_VOICE[s.prompt]).map(s => s.id + ':' + s.prompt);
      const src = [...document.scripts].map(s => s.textContent).join('\\n');
      const lits = new Set();
      for (const re of [/app\\.setHostFeedback\\(\\s*"([^"]+)"/g, /app\\.markDone\\(\\s*"([^"]+)"/g, /app\\.say\\(\\s*"([^"]+)"/g, /\\bline:\\s*"([^"]+)"/g]) {
        let m; while ((m = re.exec(src))) lits.add(m[1]);
      }
      const missingLits = [...lits].filter(t => !window.XXQY_VOICE[t]);
      return { totalVoice: Object.keys(window.XXQY_VOICE || {}).length, missingPrompts, missingLits };
    })()`);
    console.log("  VOICE COV:", JSON.stringify(covRes));
    if (covRes.missingPrompts.length) failures.push("Missing prompt voices: " + covRes.missingPrompts.join("; "));
    if (covRes.missingLits.length) failures.push("Missing literal voices: " + covRes.missingLits.join("; "));

    // Check confirm-skip modal
    await b.evalJS(`window.__GO_V2__.goToStep('T02'); document.getElementById('btnNextStep').click();`);
    await b.sleep(150);
    const hasSkipModal = await b.evalJS(`!!document.getElementById('xxqyActiveModal') && document.getElementById('xxqyActiveModal').innerText.includes('由老师带到下一步')`);
    if (!hasSkipModal) failures.push("Missing confirm-skip modal");
    await b.evalJS(`window.XXQY_UI_MODALS.closeModal();`);

    // Check Free Board capture
    await b.evalJS(`window.XXQY_APP.goView('freeboard');`);
    await b.sleep(200);
    const freeCap = await b.evalJS(`(function(){
      const gs = window.XXQY_BOARD.createGoState(9);
      window.XXQY_BOARD.playMove(gs, 1, 0, 'B');
      window.XXQY_BOARD.playMove(gs, 0, 1, 'B');
      const r = window.XXQY_BOARD.playMove(gs, 0, 0, 'W');
      // Capture W at corner
      gs.grid[0][0] = 'W';
      gs.grid[1][0] = 'B';
      const gs2 = window.XXQY_BOARD.createGoState(9);
      window.XXQY_BOARD.playMove(gs2, 0, 0, 'W');
      window.XXQY_BOARD.playMove(gs2, 1, 0, 'B');
      const cap = window.XXQY_BOARD.playMove(gs2, 0, 1, 'B');
      return cap.captured.length;
    })()`);
    if (freeCap !== 1) failures.push(`FreeBoard capture failed: got ${freeCap}`);

    // Lesson-specific interactive tests
    if (lessonTag === "L01") {
      await b.evalJS(`window.__GO_V2__.goToStep('T02');`);
      await b.sleep(150);
      const t02Res = await b.evalJS(`(function(){
        function tap(gx, gy){
          const svg = document.querySelector('#lessonView svg.go-board');
          const r = svg.getBoundingClientRect();
          const ux = (48 + gx * (504/8)) / 600;
          const uy = (48 + gy * (504/8)) / 600;
          svg.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+ux*r.width,clientY:r.top+uy*r.height,bubbles:true}));
        }
        tap(3.5, 3.5); // middle of cell -> must NOT succeed
        const afterCell = window.__GO_V2__.state.taskDone;
        tap(4, 4); // tianyuan -> must succeed
        return { afterCell, afterTianyuan: window.__GO_V2__.state.taskDone };
      })()`);
      console.log("  L01 T02:", JSON.stringify(t02Res));
      if (t02Res.afterCell || !t02Res.afterTianyuan) failures.push("L01 T02 cell/tianyuan test failed");

      // L01: T04 3-step (horizontal -> vertical -> crossing)
      await b.evalJS(`window.__GO_V2__.goToStep('T04');`);
      await b.sleep(150);
      const t04Res = await b.evalJS(`(function(){
        function tap(gx, gy){
          const svg = document.querySelector('#lessonView svg.go-board');
          const r = svg.getBoundingClientRect();
          const ux = (48 + gx * (504/8)) / 600;
          const uy = (48 + gy * (504/8)) / 600;
          svg.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+ux*r.width,clientY:r.top+uy*r.height,bubbles:true}));
        }
        tap(3.5, 4); // horizontal line y=4
        const p2 = window.__GO_V2__.state.taskData.phase;
        tap(5, 2.5); // vertical line x=5
        const p3 = window.__GO_V2__.state.taskData.phase;
        tap(3, 4); // wrong crossing
        const doneWrong = window.__GO_V2__.state.taskDone;
        tap(5, 4); // exact crossing (v=5, h=4)
        return { p2, p3, doneWrong, done: window.__GO_V2__.state.taskDone };
      })()`);
      console.log("  L01 T04 (3-step):", JSON.stringify(t04Res));
      if (t04Res.p2 !== 2 || t04Res.p3 !== 3 || t04Res.doneWrong || !t04Res.done) failures.push("L01 T04 3-step failed");

      // L01: T09 collapsed color-grouped addition extension (default closed, unfolds on teacher click)
      await b.evalJS(`window.__GO_V2__.goToStep('T09');`);
      await b.sleep(150);
      const t09Ext = await b.evalJS(`(function(){
        const beforeExt = !!document.querySelector('.color-math-card');
        const btns = [...document.querySelectorAll('.choice-btn')];
        const b5 = btns.find(x => x.textContent.includes('5'));
        if (b5) b5.click();
        const afterAnswerCollapsed = !document.querySelector('.color-math-card');
        const extBtn = document.querySelector('.math-tab-btn.ext-btn');
        if (extBtn) extBtn.click();
        const txt = document.querySelector('.color-math-card')?.innerText || '';
        return { beforeExt, afterAnswerCollapsed, done: window.__GO_V2__.state.taskDone, has3B: txt.includes('3 颗黑棋'), has2W: txt.includes('2 颗白棋'), hasSum: txt.includes('5 颗棋子（总和）') };
      })()`);
      console.log("  L01 T09 (optional color ext):", JSON.stringify(t09Ext));
      if (t09Ext.beforeExt || !t09Ext.afterAnswerCollapsed || !t09Ext.done || !t09Ext.has3B || !t09Ext.has2W || !t09Ext.hasSum) failures.push("L01 T09 optional color extension failed");
    } else {
      // L02: T02 diagonal rejection + 4 liberties
      await b.evalJS(`window.__GO_V2__.goToStep('T02');`);
      await b.sleep(150);
      const t02Res = await b.evalJS(`(function(){
        function tap(gx, gy){
          const svg = document.querySelector('#lessonView svg.go-board');
          const r = svg.getBoundingClientRect();
          const ux = (48 + gx * (504/8)) / 600;
          const uy = (48 + gy * (504/8)) / 600;
          svg.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+ux*r.width,clientY:r.top+uy*r.height,bubbles:true}));
        }
        tap(5, 5); // diagonal
        const diagCnt = window.__GO_V2__.state.taskData.lit.length;
        tap(4, 3); tap(4, 5); tap(3, 4); tap(5, 4);
        return { diagCnt, finalCnt: window.__GO_V2__.state.taskData.lit.length, done: window.__GO_V2__.state.taskDone };
      })()`);
      console.log("  L02 T02:", JSON.stringify(t02Res));
      if (t02Res.diagCnt !== 0 || t02Res.finalCnt !== 4 || !t02Res.done) failures.push("L02 T02 failed");

      // L02: T06 forced-landscape rotated tap & persistence to T10
      await b.viewport(375, 667, true, 2);
      await b.evalJS(`document.body.classList.add('forced-landscape'); window.__GO_V2__.goToStep('T06');`);
      await b.sleep(220);
      const rotTap = await b.evalJS(`(function(){
        const svg = document.querySelector('#lessonView svg.go-board');
        const r = svg.getBoundingClientRect();
        const ux = (48 + 3 * (504/8)) / 600;
        const uy = (48 + 4 * (504/8)) / 600;
        const cx = r.right - uy * r.width;
        const cy = r.top + ux * r.height;
        svg.dispatchEvent(new PointerEvent('pointerdown',{clientX:cx,clientY:cy,bubbles:true}));
        return window.__GO_V2__.state.secondWhitePos;
      })()`);
      await b.snap(path.join(outDir, `375x667_forced_land_T06.png`));
      await b.evalJS(`window.__GO_V2__.goToStep('T10');`);
      const t10W2 = await b.evalJS(`window.__GO_V2__.state.secondWhitePos`);
      console.log("  L02 T06->T10 (forced-landscape):", JSON.stringify({ rotTap, t10W2 }));
      if (!rotTap || rotTap[0] !== 3 || rotTap[1] !== 4 || t10W2[0] !== 3) failures.push("L02 forced-landscape T06->T10 failed");

      // L02: T09 ordering (4-3-2) & T10 optional subtraction extension
      await b.viewport(1440, 900, false, 1);
      await b.evalJS(`document.body.classList.remove('forced-landscape'); window.__GO_V2__.goToStep('T09');`);
      await b.sleep(150);
      const t09Res = await b.evalJS(`(function(){
        function tap(gx, gy){
          const svg = document.querySelector('#lessonView svg.go-board');
          const r = svg.getBoundingClientRect();
          svg.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+((48+gx*63)/600)*r.width,clientY:r.top+((48+gy*63)/600)*r.height,bubbles:true}));
        }
        tap(4,4); tap(0,4); tap(8,0);
        return { order: window.__GO_V2__.state.taskData.order, done: window.__GO_V2__.state.taskDone };
      })()`);
      console.log("  L02 T09:", JSON.stringify(t09Res));
      if (!t09Res.done) failures.push("L02 T09 failed");

      await b.evalJS(`window.__GO_V2__.goToStep('T10');`);
      await b.sleep(150);
      const t10Res = await b.evalJS(`(function(){
        const b2 = [...document.querySelectorAll('.choice-btn')].find(x => x.textContent.includes('2'));
        if (b2) b2.click();
        const afterAnswerCollapsed = !document.querySelector('.color-math-card');
        const extBtn = document.querySelector('.math-tab-btn.ext-btn');
        if (extBtn) extBtn.click();
        const txt = document.querySelector('.color-math-card')?.innerText || '';
        return { afterAnswerCollapsed, done: window.__GO_V2__.state.taskDone, hasOrig4: txt.includes('原有 4 口气'), hasBlk2: txt.includes('堵住 2 口气'), hasRem2: txt.includes('还剩 2 口气') };
      })()`);
      console.log("  L02 T10 (optional sub ext):", JSON.stringify(t10Res));
      if (!t10Res.afterAnswerCollapsed || !t10Res.done || !t10Res.hasOrig4 || !t10Res.hasBlk2 || !t10Res.hasRem2) failures.push("L02 T10 optional subtraction extension failed");
    }

    // Launcher entry test: goToStep('S00')
    await b.evalJS(`window.__GO_V2__.goToStep('S00');`);
    const curId = await b.evalJS(`window.__GO_V2__.state.stepId`);
    if (curId !== "S00") failures.push("goToStep('S00') failed");

    if (b.errors.length) failures.push(...b.errors.map(e => "JS_ERR:" + e));
    console.log(`RESULT ${lessonTag}: failures=${failures.length}`, failures);
    if (failures.length) process.exitCode = 1;
  } finally {
    b.close();
  }
}

(async () => {
  await runLesson("L01", path.join("第01课_围棋的起源与规则", "index.html"), 19491);
  await runLesson("L02", path.join("第02课_棋子的气", "index.html"), 19492);
})();
