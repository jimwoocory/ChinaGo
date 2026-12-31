/* 小小棋友会 · 共享课堂交互组件（按色收棋 + 练习卡片 + 儿童版3D六步标准执子慢动作/手指高亮/放大镜互动播放器） */
(function () {
  function renderCleanup(stage, app, opts) {
    const d = app.state.taskData;
    if (!d.cleanupInit) {
      d.cleanupInit = true;
      d.selectedId = null;
      d.items = [
        { id: 1, c: "B", back: false },
        { id: 2, c: "W", back: false },
        { id: 3, c: "B", back: false },
        { id: 4, c: "W", back: false },
        { id: 5, c: "B", back: false },
        { id: 6, c: "W", back: false }
      ];
    }
    const cntB = d.items.filter((x) => x.c === "B" && x.back).length;
    const cntW = d.items.filter((x) => x.c === "W" && x.back).length;
    const rem = 6 - cntB - cntW;
    const activeSel = d.items.find((x) => x.id === d.selectedId && !x.back);
    if (typeof document !== "undefined" && document.body) {
      document.body.dataset.heldStone = activeSel ? activeSel.c : "";
    }

    stage.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "cleanup-layout";

    const head = document.createElement("div");
    head.className = "cleanup-head";
    const titleStr = rem === 0
      ? "全部按颜色收好啦！"
      : activeSel
        ? `已拿起一颗${activeSel.c === "B" ? "黑棋" : "白棋"}，快放进${activeSel.c === "B" ? "黑棋盒" : "白棋盒"}吧！`
        : "先点一颗棋子，再点同色棋盒";
    head.innerHTML = `<span class="task-kicker">道谢行礼 · 按色收棋</span><h2 class="task-title">${titleStr}</h2>`;
    head.appendChild(app.createHostBubble());
    wrap.appendChild(head);

    const tryDeliverToBowl = (bowlColor) => {
      const sel = d.items.find((x) => x.id === d.selectedId && !x.back);
      if (!sel) {
        app.setHostFeedback("先点一颗上面的棋子，再点棋盒哦！", "warn", "Wonder", "He");
        return;
      }
      if (sel.c !== bowlColor) {
        app.sound.playSfx("soft_warn");
        if (sel.c === "B") app.setHostFeedback("黑棋要回黑棋盒哦！", "warn", "Wonder", "He");
        else app.setHostFeedback("白棋要回白棋盒哦！", "warn", "Wonder", "He");
        renderCleanup(stage, app, opts);
        return;
      }
      sel.back = true;
      d.selectedId = null;
      if (typeof document !== "undefined" && document.body) document.body.dataset.heldStone = "";
      app.sound.playSfx("stone");
      if (d.items.every((x) => x.back)) {
        app.markDone(opts.doneMsg);
      } else {
        app.setHostFeedback("收得好整齐！继续把剩下的棋子送回家吧。", "", "Happy", "Qing");
      }
      renderCleanup(stage, app, opts);
    };

    const tray = document.createElement("div");
    tray.className = "cleanup-tray";
    d.items.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSel = d.selectedId === s.id;
      btn.className = `cleanup-stone stone-${s.c === "B" ? "black" : "white"}` + (isSel ? " selected" : "") + (s.back ? " gone" : "");
      btn.disabled = s.back;
      btn.dataset.stoneColor = s.c;
      btn.setAttribute("aria-label", s.c === "B" ? "黑棋" : "白棋");
      btn.innerHTML = `<span class="cleanup-grid-cross" aria-hidden="true"></span><img src="${app.images[s.c === "B" ? "stoneBlack" : "stoneWhite"]}" alt="${s.c === "B" ? "黑棋" : "白棋"}" draggable="false" /><span class="cleanup-stone-tag">${s.c === "B" ? "黑棋" : "白棋"}</span>`;
      btn.addEventListener("pointerdown", (ev) => {
        if (s.back) return;
        d._dragStartId = s.id;
        d._dragMoved = false;
        d._dragX0 = ev.clientX;
        d._dragY0 = ev.clientY;
      });
      btn.addEventListener("click", () => {
        if (s.back || d._justDropped) { d._justDropped = false; return; }
        d.selectedId = d.selectedId === s.id ? null : s.id;
        app.sound.playSfx("stone");
        renderCleanup(stage, app, opts);
      });
      tray.appendChild(btn);
    });
    wrap.appendChild(tray);

    const bowls = document.createElement("div");
    bowls.className = "cleanup-bowls";
    [
      { c: "B", img: "bowlBlack", lbl: `黑棋盒 ${cntB}/3` },
      { c: "W", img: "bowlWhite", lbl: `白棋盒 ${cntW}/3` }
    ].forEach((bw) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const matchReady = activeSel && activeSel.c === bw.c;
      btn.className = "bowl-card" + (d.selectedId !== null ? " ready" : "") + (matchReady ? " target-bowl" : "");
      btn.dataset.bowlColor = bw.c;
      btn.innerHTML = `<img src="${app.images[bw.img]}" alt="${bw.lbl}" draggable="false" /><span class="bowl-lbl">${bw.lbl}</span>`;
      btn.addEventListener("click", () => tryDeliverToBowl(bw.c));
      bowls.appendChild(btn);
    });
    wrap.appendChild(bowls);

    // 支持按住棋子直接拖进棋盒松手（触屏一体机与鼠标同样顺手）
    wrap.addEventListener("pointermove", (ev) => {
      if (!d._dragStartId) return;
      if (!d._dragMoved && Math.hypot(ev.clientX - d._dragX0, ev.clientY - d._dragY0) > 10) {
        d._dragMoved = true;
        if (d.selectedId !== d._dragStartId) {
          d.selectedId = d._dragStartId;
          const sel = d.items.find((x) => x.id === d.selectedId && !x.back);
          if (sel && document.body) document.body.dataset.heldStone = sel.c;
        }
      }
    });
    wrap.addEventListener("pointerup", (ev) => {
      if (d._dragStartId && d._dragMoved) {
        const hitEl = document.elementFromPoint(ev.clientX, ev.clientY);
        const bowlEl = hitEl && hitEl.closest ? hitEl.closest(".bowl-card") : null;
        d._dragStartId = null;
        d._dragMoved = false;
        if (bowlEl && bowlEl.dataset.bowlColor) {
          d._justDropped = true;
          tryDeliverToBowl(bowlEl.dataset.bowlColor);
          return;
        }
        renderCleanup(stage, app, opts);
      }
      d._dragStartId = null;
      d._dragMoved = false;
    });

    stage.appendChild(wrap);
  }

  function renderPractice(stage, app, opts) {
    const d = app.state.taskData;
    const cards = opts.cards || [];
    if (typeof d.cardIdx !== "number") d.cardIdx = 0;
    const idx = Math.max(0, Math.min(cards.length - 1, d.cardIdx));
    const card = cards[idx];

    stage.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "practice-layout";

    const head = document.createElement("div");
    head.className = "practice-head";
    head.innerHTML = `<span class="task-kicker">${opts.kicker}</span><h2 class="task-title">${opts.title}</h2>`;
    wrap.appendChild(head);

    const cardBox = document.createElement("div");
    cardBox.className = "practice-card";

    if (card.board) {
      const bf = document.createElement("div");
      bf.className = "practice-board-wrap";
      window.XXQY_BOARD.renderGoBoard(bf, {
        ...card.board,
        n: card.board.n || 9
      });
      cardBox.appendChild(bf);
    } else if (card.image) {
      const im = document.createElement("img");
      im.className = "practice-img";
      im.src = app.images[card.image] || "";
      im.alt = card.line || "";
      cardBox.appendChild(im);
    }

    const lineP = document.createElement("p");
    lineP.className = "practice-line";
    lineP.textContent = card.line || "";
    cardBox.appendChild(lineP);
    wrap.appendChild(cardBox);

    const nav = document.createElement("div");
    nav.className = "practice-nav";

    const bPrev = document.createElement("button");
    bPrev.type = "button";
    bPrev.className = "tool-btn";
    bPrev.textContent = "‹ 上一张";
    bPrev.disabled = idx === 0;
    bPrev.addEventListener("click", () => {
      d.cardIdx = idx - 1;
      app.say(cards[d.cardIdx].line, "he");
      renderPractice(stage, app, opts);
    });

    const dots = document.createElement("div");
    dots.className = "practice-dots";
    cards.forEach((c, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "practice-dot" + (i === idx ? " active" : "");
      dot.setAttribute("aria-label", `第 ${i + 1} 张`);
      dot.addEventListener("click", () => {
        d.cardIdx = i;
        app.say(cards[i].line, "he");
        renderPractice(stage, app, opts);
      });
      dots.appendChild(dot);
    });

    const bNext = document.createElement("button");
    bNext.type = "button";
    bNext.className = "tool-btn";
    bNext.textContent = "下一张 ›";
    bNext.disabled = idx === cards.length - 1;
    bNext.addEventListener("click", () => {
      d.cardIdx = idx + 1;
      app.say(cards[d.cardIdx].line, "he");
      renderPractice(stage, app, opts);
    });

    nav.append(bPrev, dots, bNext);
    wrap.appendChild(nav);

    const doneBtn = document.createElement("button");
    doneBtn.type = "button";
    doneBtn.className = "btn-primary practice-done-btn";
    doneBtn.textContent = "我们练好啦";
    doneBtn.addEventListener("click", () => {
      app.markDone(opts.doneMsg || "真棒！我们进入下一个环节！");
    });
    wrap.appendChild(doneBtn);

    stage.appendChild(wrap);
  }

  const GRIP_CHANT_TEXT = "中指在上，食指在下。轻轻夹住，一颗棋呀。找准交叉，轻轻放下。小手抬起，真棒呀！";

  const GRIP_STEP_DEFS = [
    { key: "grip_1_take",   short: "1.取子", title: "1. 棋盒取子", line: "想好落点，从棋盒里只取出一颗棋子。" },
    { key: "grip_2_switch", short: "2.换指", title: "2. 换指夹好", line: "在手里换成食指和中指来夹棋子。" },
    { key: "grip_3_hold",   short: "3.持子", title: "3. 空中持子", line: "中指指腹在上轻压，食指指甲面在下托住。" },
    { key: "grip_4_aim",    short: "4.对准", title: "4. 对准落点", line: "手腕放松移到盘上，对准两条线的交叉点。" },
    { key: "grip_5_place",  short: "5.落子", title: "5. 轻轻落子", line: "食指轻轻往回收，中指把棋子轻放在交叉点上。" },
    { key: "grip_6_done",   short: "6.抬手", title: "6. 松手抬起", line: "松手轻轻抬起，棋子中心稳稳对准交叉点。" }
  ];

  const IMG_CACHE = {};
  function getGripImage(srcMap, key, onLoad) {
    if (!srcMap || !key) return null;
    const raw = srcMap[key];
    if (!raw) return null;
    if (raw instanceof HTMLImageElement) return raw;
    let im = IMG_CACHE[key];
    if (!im) {
      im = new Image();
      im._cbs = new Set();
      im.onload = () => {
        im._cbs.forEach((fn) => { try { fn(); } catch (e) {} });
      };
      im.src = String(raw);
      IMG_CACHE[key] = im;
    }
    if (typeof onLoad === "function" && !im.complete) {
      im._cbs.add(onLoad);
    }
    return im;
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function drawCalloutPill(ctx, opts) {
    const {
      tx, ty, px, py, elbowX,
      text, bg = "#176b4c", glow = "rgba(31, 163, 107, 0.36)",
      emph = false, pulse = 0
    } = opts;
    ctx.save();
    ctx.font = '800 22px "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    const tw = ctx.measureText(text).width;
    const pw = Math.round(tw + 38);
    const ph = 46;
    const rx = px - pw / 2;
    const ry = py - ph / 2;

    // Leader line from target (tx, ty) to pill edge
    const anchorX = tx < px ? Math.max(rx, Math.min(rx + pw, px - pw * 0.25)) : Math.min(rx + pw, Math.max(rx, px + pw * 0.25));
    const anchorY = ty < py ? ry + 3 : ry + ph - 3;
    const ex = elbowX !== undefined ? elbowX : (tx + anchorX) * 0.5;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.94)";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(ex, anchorY);
    ctx.lineTo(anchorX, anchorY);
    ctx.stroke();

    ctx.strokeStyle = bg;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(ex, anchorY);
    ctx.lineTo(anchorX, anchorY);
    ctx.stroke();

    // Target dot with breathing halo
    const dr = (emph ? 9.5 : 7.5) + Math.sin(pulse) * 1.6;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, ty, dr + 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx, ty, dr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pill body
    ctx.shadowColor = "rgba(18, 30, 52, 0.24)";
    ctx.shadowBlur = emph ? 18 : 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, 23);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.strokeStyle = emph ? "#ffe27a" : "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = emph ? 3.5 : 2.4;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, px, py + 1);
    ctx.restore();
  }

  function drawFingerGlow(ctx, cx, cy, rx, ry, rot, fillCol, strokeCol, pulse, emph) {
    const s = 1 + Math.sin(pulse) * (emph ? 0.09 : 0.05);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * s * (emph ? 1.18 : 1), ry * s * (emph ? 1.18 : 1), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = emph ? 3.6 : 2.4;
    ctx.setLineDash(emph ? [] : [7, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * s, ry * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = Math.max(13, width * 2.5);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = width + 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x2 + Math.cos(ang) * 3, y2 + Math.sin(ang) * 3);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.52), y2 - head * Math.sin(ang - 0.52));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.52), y2 - head * Math.sin(ang + 0.52));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /* 在任意 1280×720 Canvas 上绘制儿童版 3D 六步执子场景 + 慢动作平滑过渡 + 手指高亮 + 2.35x 食指指甲面托棋放大镜 */
  function drawGripScene(ctx, W, H, opts) {
    opts = opts || {};
    const stepKey = opts.stepKey || "grip_3_hold";
    const prevKey = opts.prevKey || null;
    const blend = opts.blend !== undefined ? Math.max(0, Math.min(1, opts.blend)) : 1;
    const pulse = opts.pulsePhase || 0;
    const highlightOn = opts.highlightOn !== false;
    const focusPart = opts.focusPart || "all";
    const loupeOn = opts.loupeOn !== false;
    const zoomDrift = opts.zoomDrift || 0;

    const imCur = getGripImage(opts.images, stepKey, opts.onImageReady);
    const imPrev = (prevKey && prevKey !== stepKey && blend < 0.999)
      ? getGripImage(opts.images, prevKey, opts.onImageReady)
      : null;

    ctx.save();
    ctx.fillStyle = "#f6efe0";
    ctx.fillRect(0, 0, W, H);

    const drawFramed = (im, alpha, scale, shiftX) => {
      if (!im || !im.complete || !im.naturalWidth) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const cx = W * 0.5 + shiftX;
      const cy = H * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.drawImage(im, -W * 0.5, -H * 0.5, W, H);
      ctx.restore();
    };

    const e = easeInOut(blend);
    if (imPrev && imPrev.complete && imPrev.naturalWidth) {
      drawFramed(imPrev, 1, 1 + zoomDrift * 0.5 + e * 0.016, -e * 10);
      drawFramed(imCur, e, 1.016 - e * 0.016 + zoomDrift, (1 - e) * 12);
    } else {
      drawFramed(imCur, 1, 1 + zoomDrift, 0);
    }

    // 叠加手指高亮、动作引导箭头与食指指甲面放大镜
    if (highlightOn) {
      ctx.save();
      ctx.globalAlpha = imPrev ? Math.max(0.25, e) : 1;

      if (stepKey === "grip_1_take") {
        drawFingerGlow(ctx, 418, 502, 34, 28, 0, "rgba(31, 163, 107, 0.24)", "#22c47e", pulse, true);
        drawCalloutPill(ctx, {
          tx: 444, ty: 496, px: 632, py: 448, elbowX: 506,
          text: opts.tipText || "从棋盒只取一颗",
          bg: "#176b4c", glow: "rgba(31, 163, 107, 0.36)", pulse
        });
      } else if (stepKey === "grip_2_switch") {
        const emMid = focusPart === "middle";
        const emIdx = focusPart === "index";
        if (focusPart !== "index") {
          drawFingerGlow(ctx, 804, 438, 30, 18, -0.35, "rgba(31, 163, 107, 0.28)", "#2be092", pulse, emMid);
          drawCalloutPill(ctx, {
            tx: 816, ty: 444, px: 1038, py: 288, elbowX: 895,
            text: "中指移到上方", bg: "#176b4c", glow: "rgba(31, 163, 107, 0.38)", emph: emMid, pulse
          });
        }
        if (focusPart !== "middle") {
          drawFingerGlow(ctx, 744, 510, 28, 17, 0.28, "rgba(217, 90, 54, 0.30)", "#ff835c", pulse + 1.1, emIdx);
          drawCalloutPill(ctx, {
            tx: 754, ty: 508, px: 1038, py: 536, elbowX: 885,
            text: "食指托在下方", bg: "#c84b28", glow: "rgba(217, 90, 54, 0.38)", emph: emIdx, pulse: pulse + 1.1
          });
        }
        if (focusPart === "all") {
          drawCalloutPill(ctx, {
            tx: 668, ty: 526, px: 510, py: 632, elbowX: 615,
            text: "大拇指自然松开", bg: "#29487d", glow: "rgba(41, 72, 125, 0.30)", pulse: pulse + 2.0
          });
        }
      } else if (stepKey === "grip_3_hold") {
        const emMid = focusPart === "middle";
        const emIdx = focusPart === "index";
        if (focusPart !== "index") {
          drawFingerGlow(ctx, 792, 323, 35, 13, 0.04, "rgba(31, 163, 107, 0.30)", "#2ee596", pulse, emMid);
          drawCalloutPill(ctx, {
            tx: 794, ty: 326, px: 782, py: 146, elbowX: 788,
            text: "中指指腹 · 在上轻压", bg: "#176b4c", glow: "rgba(31, 163, 107, 0.40)", emph: emMid, pulse
          });
        }
        if (focusPart !== "middle") {
          drawFingerGlow(ctx, 784, 376, 23, 10, 0.03, "rgba(217, 90, 54, 0.34)", "#ff8660", pulse + 0.9, emIdx);
          drawCalloutPill(ctx, {
            tx: 788, ty: 377, px: 834, py: 506, elbowX: 812,
            text: "食指指甲面 · 在下托住", bg: "#c84b28", glow: "rgba(217, 90, 54, 0.42)", emph: emIdx, pulse: pulse + 0.9
          });
        }

        // 2.35x 食指指甲面托棋特写放大镜（右上安全区，不遮挡五指）
        if (loupeOn && imCur && imCur.complete && imCur.naturalWidth) {
          const lx = 1094, ly = 224, lr = 122;
          const sx = 788, sy = 354, sr = 52; // 122 / 52 = 2.35x zoom

          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.moveTo(848, 336); ctx.lineTo(lx - lr * 0.84, ly - lr * 0.52);
          ctx.moveTo(848, 374); ctx.lineTo(lx - lr * 0.84, ly + lr * 0.52);
          ctx.stroke();
          ctx.setLineDash([]);

          // Drop shadow & zoomed image inside circular lens
          ctx.shadowColor = "rgba(18, 30, 52, 0.30)";
          ctx.shadowBlur = 22;
          ctx.shadowOffsetY = 8;
          ctx.fillStyle = "#fffdf8";
          ctx.beginPath();
          ctx.arc(lx, ly, lr + 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowColor = "transparent";

          ctx.save();
          ctx.beginPath();
          ctx.arc(lx, ly, lr, 0, Math.PI * 2);
          ctx.clip();
          const scaleX = imCur.naturalWidth / W;
          const scaleY = imCur.naturalHeight / H;
          ctx.drawImage(
            imCur,
            (sx - sr) * scaleX, (sy - sr) * scaleY, sr * 2 * scaleX, sr * 2 * scaleY,
            lx - lr, ly - lr, lr * 2, lr * 2
          );

          // Inside-lens anatomical contact indicators + micro-badges
          ctx.font = '800 15px "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          if (focusPart !== "index") {
            ctx.strokeStyle = "#20d486";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(lx + 6, ly - 12, 48, -Math.PI * 0.72, -Math.PI * 0.28);
            ctx.stroke();
            ctx.fillStyle = "rgba(23, 107, 76, 0.88)";
            ctx.beginPath();
            ctx.roundRect(lx - 52, ly - lr + 12, 104, 26, 13);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.fillText("中指指腹 ↓", lx, ly - lr + 25);
          }
          if (focusPart !== "middle") {
            ctx.strokeStyle = "#ff764d";
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.arc(lx - 4, ly + 10, 42, Math.PI * 0.22, Math.PI * 0.78);
            ctx.stroke();
            ctx.fillStyle = "rgba(200, 75, 40, 0.90)";
            ctx.beginPath();
            ctx.roundRect(lx - 58, ly + lr - 38, 116, 26, 13);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.fillText("↑ 食指指甲面", lx, ly + lr - 25);
          }
          ctx.restore();

          // Lens frame
          ctx.strokeStyle = emIdx ? "#ff764d" : "#ffffff";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(lx, ly, lr, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "rgba(25, 44, 77, 0.22)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(lx, ly, lr + 3, 0, Math.PI * 2);
          ctx.stroke();

          // Caption tag under loupe
          const tagTxt = "2.3× 特写：指甲面托棋底";
          ctx.font = '800 17px "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
          const tw = ctx.measureText(tagTxt).width + 26;
          ctx.fillStyle = "rgba(25, 44, 77, 0.90)";
          ctx.beginPath();
          ctx.roundRect(lx - tw / 2, ly + lr + 10, tw, 34, 17);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tagTxt, lx, ly + lr + 27);
          ctx.restore();
        }
      } else if (stepKey === "grip_4_aim") {
        const bob = Math.sin(pulse * 1.4) * 6;
        drawFingerGlow(ctx, 906, 386, 26, 12, 0.12, "rgba(31, 163, 107, 0.26)", "#2be092", pulse, false);
        drawFingerGlow(ctx, 886, 422, 22, 10, 0.12, "rgba(217, 90, 54, 0.28)", "#ff835c", pulse + 1, false);
        drawArrow(ctx, 902, 448 + bob * 0.4, 902, 548 + bob, "#176b4c", 6);

        // Target intersection crosshair at (902, 584)
        const tx = 902, ty = 584;
        const tr = 24 + Math.sin(pulse * 1.4) * 2.5;
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.92)";
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#d94e34";
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx - tr - 10, ty); ctx.lineTo(tx + tr + 10, ty);
        ctx.moveTo(tx, ty - tr - 8); ctx.lineTo(tx, ty + tr + 8);
        ctx.stroke();
        ctx.restore();

        drawCalloutPill(ctx, {
          tx: 926, ty: 580, px: 1084, py: 256, elbowX: 1015,
          text: "对准交叉点", bg: "#176b4c", glow: "rgba(31, 163, 107, 0.36)", pulse
        });
      } else if (stepKey === "grip_5_place") {
        const emMid = focusPart === "middle";
        const emIdx = focusPart === "index";
        const pull = Math.sin(pulse * 1.5) * 5;
        if (focusPart !== "index") {
          drawFingerGlow(ctx, 854, 554, 30, 14, 0.1, "rgba(31, 163, 107, 0.28)", "#2ee596", pulse, emMid);
          drawCalloutPill(ctx, {
            tx: 862, ty: 556, px: 1054, py: 336, elbowX: 966,
            text: "中指轻放交叉点", bg: "#176b4c", glow: "rgba(31, 163, 107, 0.38)", emph: emMid, pulse
          });
        }
        if (focusPart !== "middle") {
          drawFingerGlow(ctx, 788, 566, 24, 13, 0.25, "rgba(217, 90, 54, 0.32)", "#ff835c", pulse + 1, emIdx);
          drawArrow(ctx, 822, 582, 760 - pull, 546 - pull * 0.4, "#c84b28", 5.5);
          drawCalloutPill(ctx, {
            tx: 786, ty: 558, px: 646, py: 256, elbowX: 724,
            text: "食指轻轻往回收", bg: "#c84b28", glow: "rgba(217, 90, 54, 0.40)", emph: emIdx, pulse: pulse + 1
          });
        }
      } else if (stepKey === "grip_6_done") {
        const shift = Math.sin(pulse * 1.5) * 4;
        ctx.save();
        ctx.strokeStyle = "rgba(40, 92, 224, 0.45)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, 360); ctx.lineTo(555, 360);
        ctx.moveTo(725, 360); ctx.lineTo(W, 360);
        ctx.stroke();

        ctx.strokeStyle = "rgba(224, 109, 59, 0.45)";
        ctx.beginPath();
        ctx.moveTo(640, 0); ctx.lineTo(640, 275);
        ctx.moveTo(640, 445); ctx.lineTo(640, H);
        ctx.stroke();

        ctx.strokeStyle = "#1fa36b";
        ctx.lineWidth = 4;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        ctx.arc(640, 360, 88 + shift * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        drawArrow(ctx, 640, 226 - shift, 640, 266 - shift, "#176b4c", 5.5);
        drawArrow(ctx, 640, 494 + shift, 640, 454 + shift, "#176b4c", 5.5);
        drawArrow(ctx, 506 - shift, 360, 546 - shift, 360, "#176b4c", 5.5);
        drawArrow(ctx, 774 + shift, 360, 734 + shift, 360, "#176b4c", 5.5);

        drawCalloutPill(ctx, {
          tx: 696, ty: 304, px: 966, py: 138, elbowX: 810,
          text: "棋子中心对准交叉点", bg: "#176b4c", glow: "rgba(31, 163, 107, 0.36)", pulse
        });
      }
      ctx.restore();
    }

    // 顶部步骤角标（供全屏动画 CLIP_B 或教学模式显示当前动作名称）
    if (opts.stepBadge) {
      ctx.save();
      ctx.font = '800 22px "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
      const bw = Math.round(ctx.measureText(opts.stepBadge).width + 40);
      const bh = 46;
      ctx.fillStyle = "rgba(25, 44, 77, 0.86)";
      ctx.shadowColor = "rgba(18, 30, 52, 0.22)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      ctx.beginPath();
      ctx.roundRect(28, 24, bw, bh, 23);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(opts.stepBadge, 48, 48);
      ctx.restore();
    }

    ctx.restore();
  }

  function openGripShowcase(app, startIdx) {
    if (!window.XXQY_UI_MODALS || !window.XXQY_UI_MODALS.openModal) return;
    const wrap = document.createElement("div");
    wrap.className = "grip-modal-body";
    renderGripSteps(wrap, app, {
      compact: false,
      inModal: true,
      autoPlay: false,
      slowMo: true,
      speak: true,
      initialIdx: typeof startIdx === "number" ? startIdx : 2
    });
    const chantBox = document.createElement("div");
    chantBox.className = "grip-chant-bar";
    const chantTxt = document.createElement("div");
    chantTxt.className = "grip-chant-text";
    chantTxt.innerHTML = `<strong>执子小口诀：</strong><span>${GRIP_CHANT_TEXT}</span>`;
    const chantBtn = document.createElement("button");
    chantBtn.type = "button";
    chantBtn.className = "tool-btn";
    chantBtn.style.minHeight = "40px";
    chantBtn.textContent = "读口诀";
    chantBtn.addEventListener("click", () => {
      if (app && app.say) app.say(GRIP_CHANT_TEXT, "he");
    });
    chantBox.append(chantTxt, chantBtn);
    wrap.appendChild(chantBox);

    const bd = window.XXQY_UI_MODALS.openModal({
      title: "从棋盒到棋盘 · 儿童版3D标准执子六步互动示范（右手）",
      content: wrap
    });
    const panel = bd && bd.querySelector(".modal-panel");
    if (panel) panel.style.maxWidth = "960px";
  }

  function renderGripSteps(container, app, opts) {
    opts = opts || {};
    const defs = opts.steps || GRIP_STEP_DEFS;
    let idx = typeof opts.initialIdx === "number" ? Math.max(0, Math.min(defs.length - 1, opts.initialIdx)) : 2;
    let prevIdx = idx;
    let transStart = 0;
    let playing = opts.autoPlay !== false;
    let slowMo = opts.slowMo !== undefined ? !!opts.slowMo : !!opts.inModal;
    let highlightOn = true;
    let focusPart = "all";
    let loupeOn = true;
    let stepTimer = null;
    let rafId = null;

    const box = document.createElement("div");
    box.className = "grip-widget" + (opts.compact ? " grip-compact" : "") + (opts.inModal ? " grip-modal-widget" : "");

    const stageBox = document.createElement("div");
    stageBox.className = "grip-stage-box";
    const cvs = document.createElement("canvas");
    cvs.width = 1280;
    cvs.height = 720;
    const ctx = cvs.getContext("2d");
    stageBox.appendChild(cvs);

    const speedTag = document.createElement("span");
    speedTag.className = "grip-speed-tag";
    stageBox.appendChild(speedTag);

    // Preload all 6 3D frames
    defs.forEach((df) => getGripImage(app && app.images, df.key, () => drawOnce(performance.now())));

    if (!opts.inModal) {
      stageBox.style.cursor = "zoom-in";
      stageBox.title = "点击放大查看儿童版3D六步标准执子互动教学";
      const zoomBadge = document.createElement("button");
      zoomBadge.type = "button";
      zoomBadge.className = "grip-zoom-btn";
      zoomBadge.textContent = "放大示范";
      zoomBadge.addEventListener("click", (e) => {
        e.stopPropagation();
        playing = false;
        stopStepTimer();
        syncControls();
        openGripShowcase(app, idx);
      });
      stageBox.appendChild(zoomBadge);
      stageBox.addEventListener("click", () => {
        playing = false;
        stopStepTimer();
        syncControls();
        openGripShowcase(app, idx);
      });
    }

    const caption = document.createElement("p");
    caption.className = "grip-caption";

    // 第一行：1~6 分步按钮
    const ctrl = document.createElement("div");
    ctrl.className = "grip-controls";
    const pills = defs.map((df, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "grip-step-pill";
      b.textContent = opts.compact ? (df.short || df.title) : df.title;
      b.addEventListener("click", () => {
        playing = false;
        stopStepTimer();
        goStep(i, true, 180);
        if ((opts.speak !== false) && app && app.say) app.say(df.line, "he");
      });
      ctrl.appendChild(b);
      return b;
    });

    // 第二行：分步暂停 / 0.5x 慢动作 / 手指高亮 / 指腹与指甲面特写聚焦
    const toolbar = document.createElement("div");
    toolbar.className = "grip-toolbar";

    const bPlay = document.createElement("button");
    bPlay.type = "button";
    bPlay.className = "grip-ctrl-chip on-blue";
    bPlay.addEventListener("click", () => {
      playing = !playing;
      if (playing) startStepTimer();
      else stopStepTimer();
      syncControls();
    });

    const bSlow = document.createElement("button");
    bSlow.type = "button";
    bSlow.className = "grip-ctrl-chip";
    bSlow.addEventListener("click", () => {
      slowMo = !slowMo;
      if (playing) startStepTimer();
      syncControls();
    });

    const bHl = document.createElement("button");
    bHl.type = "button";
    bHl.className = "grip-ctrl-chip";
    bHl.addEventListener("click", () => {
      highlightOn = !highlightOn;
      if (!highlightOn) focusPart = "all";
      syncControls();
      drawOnce(performance.now());
    });

    toolbar.append(bPlay, bSlow, bHl);

    let bFocusMid = null;
    let bFocusIdx = null;
    let bLoupe = null;
    if (opts.inModal) {
      bFocusMid = document.createElement("button");
      bFocusMid.type = "button";
      bFocusMid.className = "grip-ctrl-chip";
      bFocusMid.textContent = "看中指指腹";
      bFocusMid.addEventListener("click", () => {
        playing = false;
        stopStepTimer();
        highlightOn = true;
        focusPart = focusPart === "middle" ? "all" : "middle";
        if (![1, 2, 4].includes(idx)) goStep(2, true);
        syncControls();
        if (focusPart === "middle" && app && app.say) app.say("中指指腹在上轻压，食指指甲面在下托住。", "he");
      });

      bFocusIdx = document.createElement("button");
      bFocusIdx.type = "button";
      bFocusIdx.className = "grip-ctrl-chip";
      bFocusIdx.textContent = "看食指指甲面";
      bFocusIdx.addEventListener("click", () => {
        playing = false;
        stopStepTimer();
        highlightOn = true;
        loupeOn = true;
        focusPart = focusPart === "index" ? "all" : "index";
        if (idx !== 2) goStep(2, true);
        syncControls();
        if (focusPart === "index" && app && app.say) app.say("中指指腹在上轻压，食指指甲面在下托住。", "he");
      });

      bLoupe = document.createElement("button");
      bLoupe.type = "button";
      bLoupe.className = "grip-ctrl-chip";
      bLoupe.addEventListener("click", () => {
        loupeOn = !loupeOn;
        if (loupeOn && idx !== 2) goStep(2, true);
        syncControls();
        drawOnce(performance.now());
      });

      toolbar.append(bFocusMid, bFocusIdx, bLoupe);
    }

    box.append(stageBox, caption, ctrl, toolbar);

    let transDurMs = 520;
    function getStepInterval() {
      return slowMo ? 4800 : 2600;
    }
    function getAutoTransDuration() {
      return slowMo ? 1150 : 520;
    }

    function goStep(nextIdx, animate, customDur) {
      prevIdx = animate ? idx : nextIdx;
      idx = nextIdx;
      transDurMs = customDur || getAutoTransDuration();
      transStart = animate ? performance.now() : 0;
      syncControls();
      drawOnce(performance.now());
    }

    function syncControls() {
      const df = defs[idx];
      caption.textContent = `${df.title}：${df.line}`;
      pills.forEach((p, i) => p.classList.toggle("active", i === idx));
      bPlay.textContent = playing ? "⏸ 分步暂停" : "▶ 连续播放";
      bPlay.classList.toggle("on-blue", playing);
      bSlow.textContent = slowMo ? "0.5x 慢动作:开" : "0.5x 慢动作";
      bSlow.classList.toggle("on", slowMo);
      bHl.textContent = highlightOn ? "手指高亮:开" : "手指高亮:关";
      bHl.classList.toggle("on", highlightOn);
      speedTag.textContent = playing
        ? (slowMo ? "0.5x 慢动作连播" : "1x 动作连播")
        : `第 ${idx + 1}/6 步 · 分步定格`;
      if (bFocusMid) bFocusMid.classList.toggle("on", highlightOn && focusPart === "middle");
      if (bFocusIdx) bFocusIdx.classList.toggle("on-coral", highlightOn && focusPart === "index");
      if (bLoupe) {
        bLoupe.textContent = loupeOn ? "指甲特写镜:开" : "指甲特写镜:关";
        bLoupe.classList.toggle("on-blue", loupeOn);
      }
    }

    function drawOnce(now) {
      const df = defs[idx];
      const prevDf = defs[prevIdx];
      const tDur = transDurMs;
      const blend = (transStart > 0 && prevIdx !== idx)
        ? Math.min(1, Math.max(0, (now - transStart) / tDur))
        : 1;
      const pulseSpeed = slowMo ? 0.0022 : 0.0038;
      drawGripScene(ctx, 1280, 720, {
        images: app && app.images,
        stepKey: df.key,
        prevKey: prevDf ? prevDf.key : null,
        blend,
        pulsePhase: now * pulseSpeed,
        highlightOn,
        focusPart,
        loupeOn,
        zoomDrift: playing ? Math.sin(now * (slowMo ? 0.0008 : 0.0014)) * 0.012 : 0
      });
    }

    function tick(now) {
      if (!box.isConnected) {
        stopStepTimer();
        rafId = null;
        return;
      }
      drawOnce(now);
      rafId = requestAnimationFrame(tick);
    }

    function stopStepTimer() {
      if (stepTimer) { clearInterval(stepTimer); stepTimer = null; }
    }
    function startStepTimer() {
      stopStepTimer();
      stepTimer = setInterval(() => {
        if (!box.isConnected) { stopStepTimer(); return; }
        goStep((idx + 1) % defs.length, true);
      }, getStepInterval());
    }

    syncControls();
    drawOnce(performance.now());
    container.appendChild(box);
    rafId = requestAnimationFrame(tick);
    if (playing) startStepTimer();
    return box;
  }

  window.XXQY_WIDGETS = {
    renderCleanup,
    renderPractice,
    renderGripSteps,
    openGripShowcase,
    drawGripScene,
    GRIP_STEP_DEFS,
    GRIP_CHANT_TEXT
  };
})();
