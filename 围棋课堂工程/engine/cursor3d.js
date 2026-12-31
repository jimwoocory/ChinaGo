/* 棋迹成长中心 · 60fps 3D 软陶立体动画鼠标指针与执子跟随引擎（一体机大厅 + 电子挂盘 + 双课课堂 + 网页版通用） */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__XXQY_CURSOR3D_INIT__) return;
  window.__XXQY_CURSOR3D_INIT__ = true;

  const CLICKABLE_SEL = [
    "button:not(:disabled)",
    "a[href]",
    "input[type='range']",
    "input[type='checkbox']",
    "label",
    "select",
    "[role='button']",
    ".course-item",
    ".phase-card",
    ".flow-card",
    ".choice-btn",
    ".cleanup-stone:not(:disabled)",
    ".bowl-card",
    ".greet-card",
    ".cm-group",
    ".story-stage",
    ".practice-dot",
    "#teachingBoardCanvas"
  ].join(",");

  const TEXT_INPUT_SEL = "input[type='text'], input[type='search'], input[type='number'], input[type='password'], textarea, [contenteditable='true']";

  function getAssets() {
    return window.XXQY_IMAGES || window.__QIJI_CURSOR_ASSETS__ || {};
  }

  function injectStyles() {
    if (document.getElementById("xxqyCursor3DStyle")) return;
    const st = document.createElement("style");
    st.id = "xxqyCursor3DStyle";
    st.textContent = `
      html.c3d-mouse-on,
      html.c3d-mouse-on *,
      html.c3d-mouse-on button,
      html.c3d-mouse-on a {
        cursor: none !important;
      }
      html.c3d-mouse-on ${TEXT_INPUT_SEL} {
        cursor: text !important;
      }
      #xxqyCursor3D {
        position: fixed;
        left: 0;
        top: 0;
        width: 0;
        height: 0;
        pointer-events: none !important;
        user-select: none;
        z-index: 2147483640;
        opacity: 0;
        transition: opacity 0.14s ease;
        will-change: transform, opacity;
      }
      #xxqyCursor3D.visible {
        opacity: 1;
      }
      #xxqyCursor3D .c3d-rig {
        position: absolute;
        left: 0;
        top: 0;
        will-change: transform;
        transform-origin: 0 0;
      }
      /* 悬停呼吸星环 */
      #xxqyCursor3D .c3d-halo {
        position: absolute;
        left: -20px;
        top: -20px;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 2.2px dashed rgba(246, 173, 38, 0.85);
        background: radial-gradient(circle, rgba(255, 224, 130, 0.24) 0%, rgba(40, 92, 224, 0.04) 70%, transparent 100%);
        opacity: 0;
        transform: scale(0.55);
        transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s ease;
        animation: c3dSpin 5.5s linear infinite;
      }
      #xxqyCursor3D.mode-hand .c3d-halo {
        opacity: 0.92;
        transform: scale(1);
      }
      #xxqyCursor3D.mode-stone .c3d-halo {
        opacity: 0.95;
        left: -23px;
        top: -23px;
        width: 46px;
        height: 46px;
        border-style: solid;
        border-width: 2.4px;
        border-color: rgba(31, 163, 107, 0.85);
        background: radial-gradient(circle, rgba(31, 163, 107, 0.18) 0%, transparent 72%);
        transform: scale(1);
        animation: c3dPulseHalo 1.5s ease-in-out infinite;
      }
      /* 3D 执子悬浮棋子 */
      #xxqyCursor3D .c3d-stone {
        position: absolute;
        left: -19px;
        top: -19px;
        width: 38px;
        height: 38px;
        object-fit: contain;
        opacity: 0;
        transform: scale(0.4) translateY(6px);
        filter: drop-shadow(0 6px 10px rgba(25, 20, 10, 0.34));
        transition: opacity 0.16s ease, transform 0.22s cubic-bezier(0.22, 1.28, 0.36, 1);
      }
      #xxqyCursor3D.mode-stone .c3d-stone {
        opacity: 0.96;
        transform: scale(1) translateY(0);
      }
      /* 3D 主指针与小手精灵（双层平滑交叉切换） */
      #xxqyCursor3D .c3d-sprite {
        position: absolute;
        width: 56px;
        height: 56px;
        object-fit: contain;
        transition: opacity 0.14s ease, transform 0.20s cubic-bezier(0.22, 1.25, 0.36, 1);
        will-change: transform, opacity;
      }
      /* 箭头尖端热点对齐 (17/128*56 = 7.4px, 12/128*56 = 5.3px) */
      #xxqyCursor3D .c3d-arrow {
        left: -7.5px;
        top: -5.3px;
        opacity: 1;
        transform: scale(1) rotate(0deg);
      }
      /* 小手食指尖端热点对齐 (37/128*58 = 16.8px, 20/128*58 = 9.1px) */
      #xxqyCursor3D .c3d-hand {
        width: 58px;
        height: 58px;
        left: -16.8px;
        top: -9.1px;
        opacity: 0;
        transform: scale(0.76) rotate(8deg);
      }
      #xxqyCursor3D.mode-hand .c3d-arrow,
      #xxqyCursor3D.mode-stone .c3d-arrow {
        opacity: 0;
        transform: scale(0.72) rotate(-10deg);
      }
      #xxqyCursor3D.mode-hand .c3d-hand {
        opacity: 1;
        transform: scale(1.04) rotate(0deg);
      }
      /* 执子时小手轻移至棋子右下方呈捏放姿态 */
      #xxqyCursor3D.mode-stone .c3d-hand {
        opacity: 0.96;
        transform: translate(10px, 8px) scale(0.94) rotate(-6deg);
      }
      /* 按下 3D 弹性下压 */
      #xxqyCursor3D.is-down .c3d-arrow {
        transform: translate(1px, 2px) scale(0.85) rotate(-7deg) !important;
      }
      #xxqyCursor3D.is-down.mode-hand .c3d-hand {
        transform: translate(1px, 3px) scale(0.86) rotate(-8deg) !important;
      }
      #xxqyCursor3D.is-down.mode-stone .c3d-stone {
        transform: scale(0.88) translateY(2px) !important;
      }

      /* 点击/触屏 3D 棋韵水波星光层 */
      #xxqyRippleLayer {
        position: fixed;
        inset: 0;
        pointer-events: none !important;
        overflow: hidden;
        z-index: 2147483638;
      }
      .c3d-ripple {
        position: absolute;
        left: 0;
        top: 0;
        width: 44px;
        height: 44px;
        margin-left: -22px;
        margin-top: -22px;
        border-radius: 50%;
        border: 3px solid rgba(255, 184, 48, 0.92);
        box-shadow: 0 0 0 3px rgba(40, 92, 224, 0.22), inset 0 0 10px rgba(255, 214, 102, 0.45);
        animation: c3dRippleExpand 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .c3d-spark {
        position: absolute;
        width: 7px;
        height: 7px;
        margin-left: -3.5px;
        margin-top: -3.5px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 35%, #fffdf5 0%, #ffb72b 65%, #f07b1d 100%);
        box-shadow: 0 2px 5px rgba(240, 123, 29, 0.45);
        animation: c3dSparkFly 0.46s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .c3d-spark.jade {
        background: radial-gradient(circle at 35% 35%, #f2fff9 0%, #34d390 65%, #159960 100%);
        box-shadow: 0 2px 5px rgba(21, 153, 96, 0.42);
      }
      @keyframes c3dSpin {
        0% { transform: scale(1) rotate(0deg); }
        100% { transform: scale(1) rotate(360deg); }
      }
      @keyframes c3dPulseHalo {
        0%, 100% { transform: scale(0.96); opacity: 0.82; }
        50% { transform: scale(1.08); opacity: 1; }
      }
      @keyframes c3dRippleExpand {
        0% { transform: translate3d(var(--rx), var(--ry), 0) scale(0.28); opacity: 0.95; }
        100% { transform: translate3d(var(--rx), var(--ry), 0) scale(1.42); opacity: 0; }
      }
      @keyframes c3dSparkFly {
        0% { transform: translate3d(var(--rx), var(--ry), 0) scale(0.9); opacity: 1; }
        100% { transform: translate3d(calc(var(--rx) + var(--dx)), calc(var(--ry) + var(--dy)), 0) scale(0.2); opacity: 0; }
      }
    `;
    document.head.appendChild(st);
  }

  function detectBoardStoneColor(target) {
    if (!target || !target.closest) return null;

    // 1. 按色收棋等显式拿起棋子状态
    const held = document.body && document.body.dataset && document.body.dataset.heldStone;
    if (held === "B" || held === "W") return held;

    // 2. 一体机选课大厅 · 电子教学挂盘
    if (target.closest("#teachingBoardCanvas")) {
      const tb = window.__QIJI_TEACHING_BOARD__;
      if (tb) {
        if (tb.mode === "alt") return tb.nextColor === 1 ? "B" : "W";
        if (tb.mode === "black") return "B";
        if (tb.mode === "white") return "W";
      }
      return null;
    }

    // 3. 课内 / 自由棋盘 SVG 棋盘
    const svgBoard = target.closest("svg.go-board");
    if (!svgBoard) return null;

    const app = window.XXQY_APP;
    if (!app || !app.state) return null;

    if (app.state.view === "freeboard" && app.freeView) {
      if (app.freeView.mode === "play") return app.freeView.gs.turn === "W" ? "W" : "B";
      if (app.freeView.mode === "setup") return app.freeView.setupColor === "W" ? "W" : "B";
      return null;
    }

    if (app.state.view === "lesson" && app.lesson) {
      const lid = app.lesson.id;
      const sid = app.state.stepId;
      const d = app.state.taskData || {};
      if (lid === "lesson01") {
        if (sid === "T04" && d.phase === 3 && !d.placed) return "B";
        if (sid === "T06") {
          if (app.state.ageMode === "age3") {
            const cnt = (d.age3Stones || []).length;
            return cnt === 0 ? "B" : cnt === 1 ? "W" : null;
          }
          return "B";
        }
      } else if (lid === "lesson02") {
        if (sid === "T06") {
          if (app.state.ageMode === "age3") return !d.age3Stone ? "B" : null;
          return !app.state.secondWhitePos ? "W" : null;
        }
      }
    }
    return null;
  }

  function isInteractiveBoard(target) {
    if (!target || !target.closest) return false;
    if (target.closest("#teachingBoardCanvas")) return true;
    const svg = target.closest("svg.go-board");
    if (!svg) return false;
    const app = window.XXQY_APP;
    if (!app || !app.state) return true;
    if (app.state.view === "freeboard") return true;
    if (app.state.view === "lesson") {
      // S04/S08 practice cards & T10 have static preview boards without tap handlers
      return !["S04", "S08", "T10"].includes(app.state.stepId);
    }
    return false;
  }

  function boot() {
    if (!document.body) return;
    injectStyles();

    const assets = getAssets();
    if (!assets.cursor_3d_arrow) return;

    const root = document.createElement("div");
    root.id = "xxqyCursor3D";
    root.setAttribute("aria-hidden", "true");

    const rig = document.createElement("div");
    rig.className = "c3d-rig";

    const halo = document.createElement("div");
    halo.className = "c3d-halo";

    const stoneImg = document.createElement("img");
    stoneImg.className = "c3d-stone";
    stoneImg.alt = "";
    stoneImg.draggable = false;
    if (assets.stoneBlack) stoneImg.src = assets.stoneBlack;

    const arrowImg = document.createElement("img");
    arrowImg.className = "c3d-sprite c3d-arrow";
    arrowImg.alt = "";
    arrowImg.draggable = false;
    arrowImg.src = assets.cursor_3d_arrow;

    const handImg = document.createElement("img");
    handImg.className = "c3d-sprite c3d-hand";
    handImg.alt = "";
    handImg.draggable = false;
    handImg.src = assets.cursor_3d_hand || assets.cursor_3d_arrow;

    rig.append(halo, stoneImg, arrowImg, handImg);
    root.appendChild(rig);

    const rippleLayer = document.createElement("div");
    rippleLayer.id = "xxqyRippleLayer";
    rippleLayer.setAttribute("aria-hidden", "true");

    document.body.append(rippleLayer, root);

    let mouseVisible = false;
    let curX = -100, curY = -100;
    let prevX = -100, prevY = -100;
    let tiltDeg = 0;
    let lastTarget = null;
    let currentStoneCol = null;
    let rafId = null;

    function hideCursor() {
      if (!mouseVisible) return;
      mouseVisible = false;
      root.classList.remove("visible", "is-down");
      document.documentElement.classList.remove("c3d-mouse-on");
    }

    function showCursor() {
      if (mouseVisible) return;
      mouseVisible = true;
      root.classList.add("visible");
      document.documentElement.classList.add("c3d-mouse-on");
      startLoop();
    }

    function updateContextState(target) {
      if (!target || !(target instanceof Element)) return;
      // If hovering over embedded iframe (#courseFrame) or text input, let inner iframe / native text beam handle cursor
      if (target.tagName === "IFRAME") {
        hideCursor();
        return;
      }
      if (target.closest(TEXT_INPUT_SEL)) {
        root.classList.remove("visible");
        return;
      } else if (mouseVisible && !root.classList.contains("visible")) {
        root.classList.add("visible");
      }

      const stoneCol = detectBoardStoneColor(target);
      if (stoneCol) {
        root.classList.add("mode-stone");
        root.classList.remove("mode-hand");
        if (currentStoneCol !== stoneCol) {
          currentStoneCol = stoneCol;
          const a = getAssets();
          const nextSrc = stoneCol === "W" ? a.stoneWhite : a.stoneBlack;
          if (nextSrc) stoneImg.src = nextSrc;
        }
        return;
      }

      root.classList.remove("mode-stone");
      const clickable = !!(target.closest(CLICKABLE_SEL) || isInteractiveBoard(target));
      root.classList.toggle("mode-hand", clickable);
    }

    function spawnClickRipple(x, y) {
      const rp = document.createElement("div");
      rp.className = "c3d-ripple";
      rp.style.setProperty("--rx", `${x}px`);
      rp.style.setProperty("--ry", `${y}px`);
      rippleLayer.appendChild(rp);

      const angles = [-0.7, 0.5, 2.2, 3.8];
      angles.forEach((ang, idx) => {
        const sp = document.createElement("div");
        sp.className = "c3d-spark" + (idx % 2 === 1 ? " jade" : "");
        const dist = 22 + (idx % 2) * 8;
        sp.style.setProperty("--rx", `${x}px`);
        sp.style.setProperty("--ry", `${y}px`);
        sp.style.setProperty("--dx", `${Math.round(Math.cos(ang) * dist)}px`);
        sp.style.setProperty("--dy", `${Math.round(Math.sin(ang) * dist)}px`);
        rippleLayer.appendChild(sp);
        setTimeout(() => sp.remove(), 480);
      });
      setTimeout(() => rp.remove(), 500);
    }

    function startLoop() {
      if (rafId) return;
      const tick = (ts) => {
        if (!mouseVisible) {
          rafId = null;
          return;
        }
        const vx = curX - prevX;
        prevX = curX;
        prevY = curY;
        const targetTilt = Math.max(-9, Math.min(9, vx * 0.42));
        tiltDeg += (targetTilt - tiltDeg) * 0.22;
        const bobY = Math.sin(ts * 0.0042) * 1.6;
        rig.style.transform = `translate3d(0, ${bobY.toFixed(2)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener("pointermove", (ev) => {
      if (ev.pointerType && ev.pointerType !== "mouse" && ev.pointerType !== "pen") {
        hideCursor();
        return;
      }
      curX = ev.clientX;
      curY = ev.clientY;
      if (prevX < -50) { prevX = curX; prevY = curY; }
      root.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
      lastTarget = ev.target;
      if (ev.target && ev.target.tagName === "IFRAME") {
        hideCursor();
        return;
      }
      showCursor();
      updateContextState(ev.target);
    }, { passive: true });

    window.addEventListener("pointerdown", (ev) => {
      if (ev.clientX > 0 || ev.clientY > 0) {
        spawnClickRipple(ev.clientX, ev.clientY);
      }
      if (ev.pointerType === "mouse" || ev.pointerType === "pen") {
        curX = ev.clientX;
        curY = ev.clientY;
        root.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
        root.classList.add("is-down");
        updateContextState(ev.target);
      }
    }, { passive: true });

    window.addEventListener("pointerup", (ev) => {
      root.classList.remove("is-down");
      if (mouseVisible) {
        setTimeout(() => {
          const elNow = document.elementFromPoint(curX, curY) || lastTarget;
          updateContextState(elNow);
        }, 20);
      }
    }, { passive: true });

    document.addEventListener("mouseleave", hideCursor);
    window.addEventListener("blur", hideCursor);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
