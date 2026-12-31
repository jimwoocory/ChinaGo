/* 小小棋友会 · SVG 清晰围棋棋盘与规则引擎 */
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k in attrs) node.setAttribute(k, String(attrs[k]));
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function getStarPoints(n) {
    if (n === 5) return [[2, 2]];
    if (n === 7) return [[3, 3]];
    if (n === 9) return [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]];
    if (n === 13) return [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]];
    if (n === 19) return [[3,3],[9,3],[15,3],[3,9],[9,9],[15,9],[3,15],[9,15],[15,15]];
    return [];
  }

  function getOrthoNeighbors(x, y, n) {
    const out = [];
    const dirs = [[0, -1, "上"], [0, 1, "下"], [-1, 0, "左"], [1, 0, "右"]];
    for (const [dx, dy, dir] of dirs) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < n && ny >= 0 && ny < n) out.push({ x: nx, y: ny, dir });
    }
    return out;
  }

  function analyzeStoneLiberties(x, y, stones, n) {
    const sz = n || 9;
    const nbs = getOrthoNeighbors(x, y, sz);
    const open = [], blocked = [];
    for (const nb of nbs) {
      const occ = (stones || []).find((s) => s.x === nb.x && s.y === nb.y);
      if (occ) blocked.push({ ...nb, blocker: occ });
      else open.push(nb);
    }
    return { neighbors: nbs, openLibs: open, blockedLibs: blocked };
  }

  // ===== 完整围棋规则（供自由棋盘使用：连通块、提子、禁自杀、简单劫） =====
  function createGoState(n) {
    const grid = Array.from({ length: n }, () => Array(n).fill(null));
    return {
      n,
      grid,
      turn: "B",
      captures: { B: 0, W: 0 },
      koPoint: null,
      lastMove: null,
      passCount: 0,
      markers: [],
      history: []
    };
  }

  function cloneGrid(grid) {
    return grid.map((r) => r.slice());
  }

  function getGroup(grid, sx, sy) {
    const n = grid.length;
    const color = grid[sy][sx];
    if (!color) return { stones: [], libs: new Set() };
    const seen = new Set();
    const libs = new Set();
    const stack = [[sx, sy]];
    const stones = [];
    seen.add(sx + "," + sy);
    while (stack.length) {
      const [x, y] = stack.pop();
      stones.push([x, y]);
      for (const nb of getOrthoNeighbors(x, y, n)) {
        const key = nb.x + "," + nb.y;
        const c = grid[nb.y][nb.x];
        if (!c) libs.add(key);
        else if (c === color && !seen.has(key)) {
          seen.add(key);
          stack.push([nb.x, nb.y]);
        }
      }
    }
    return { stones, libs };
  }

  function playMove(st, x, y, colorOverride) {
    const n = st.n;
    const color = colorOverride || st.turn;
    const opp = color === "B" ? "W" : "B";
    if (x < 0 || x >= n || y < 0 || y >= n) return { ok: false, reason: "out" };
    if (st.grid[y][x]) return { ok: false, reason: "occupied" };
    if (!colorOverride && st.koPoint && st.koPoint[0] === x && st.koPoint[1] === y) {
      return { ok: false, reason: "ko" };
    }

    const next = cloneGrid(st.grid);
    next[y][x] = color;
    const captured = [];
    for (const nb of getOrthoNeighbors(x, y, n)) {
      if (next[nb.y][nb.x] === opp) {
        const grp = getGroup(next, nb.x, nb.y);
        if (grp.libs.size === 0) {
          for (const [gx, gy] of grp.stones) {
            next[gy][gx] = null;
            captured.push([gx, gy]);
          }
        }
      }
    }
    if (!colorOverride) {
      const selfGrp = getGroup(next, x, y);
      if (selfGrp.libs.size === 0) return { ok: false, reason: "suicide" };
    }

    st.history.push({
      grid: cloneGrid(st.grid),
      turn: st.turn,
      captures: { ...st.captures },
      koPoint: st.koPoint ? st.koPoint.slice() : null,
      lastMove: st.lastMove ? { ...st.lastMove } : null,
      passCount: st.passCount
    });

    st.grid = next;
    st.captures[color] += captured.length;
    st.lastMove = { x, y, color };
    st.passCount = 0;

    if (!colorOverride && captured.length === 1) {
      const selfAfter = getGroup(next, x, y);
      st.koPoint = (selfAfter.stones.length === 1 && selfAfter.libs.size === 1) ? captured[0] : null;
    } else {
      st.koPoint = null;
    }
    if (!colorOverride) st.turn = opp;
    return { ok: true, captured };
  }

  function undoMove(st) {
    const prev = st.history.pop();
    if (!prev) return false;
    st.grid = prev.grid;
    st.turn = prev.turn;
    st.captures = prev.captures;
    st.koPoint = prev.koPoint;
    st.lastMove = prev.lastMove;
    st.passCount = prev.passCount;
    return true;
  }

  // ===== 坐标映射（自动支持手机 90° 强制横屏旋转模式） =====
  function pointerToBoard(svg, clientX, clientY, n, pad, viewSize) {
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return { inside: false };
    let ux, uy;
    if (document.body.classList.contains("forced-landscape")) {
      ux = (clientY - rect.top) / rect.height;
      uy = (rect.right - clientX) / rect.width;
    } else {
      ux = (clientX - rect.left) / rect.width;
      uy = (clientY - rect.top) / rect.height;
    }
    const vx = ux * viewSize;
    const vy = uy * viewSize;
    const step = (viewSize - pad * 2) / (n - 1);
    const gx = (vx - pad) / step;
    const gy = (vy - pad) / step;
    const ix = Math.round(gx);
    const iy = Math.round(gy);
    const dist = Math.hypot(gx - ix, gy - iy);
    const inside = gx >= -0.65 && gx <= n - 0.35 && gy >= -0.65 && gy <= n - 0.35;
    const onIntersection = ix >= 0 && ix < n && iy >= 0 && iy < n;
    return { inside, onIntersection, gx, gy, ix, iy, dist, vx, vy, step };
  }

  // ===== SVG 渲染器 =====
  function renderGoBoard(container, opts) {
    const n = opts.n || 9;
    const viewSize = 600;
    const pad = n >= 19 ? 28 : n >= 13 ? 34 : 48;
    const step = (viewSize - pad * 2) / (n - 1);
    const stoneR = step * (n >= 19 ? 0.46 : 0.43);

    container.innerHTML = "";
    const svg = el("svg", {
      viewBox: `0 0 ${viewSize} ${viewSize}`,
      class: "go-board",
      role: "img",
      "aria-label": `${n}路围棋棋盘`
    }, container);

    const defs = el("defs", {}, svg);
    const uid = "gb" + Math.random().toString(36).slice(2, 7);

    // 温润木质棋盘渐变
    const wood = el("linearGradient", { id: uid + "_wood", x1: "0%", y1: "0%", x2: "100%", y2: "100%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#f3d59c" }, wood);
    el("stop", { offset: "55%", "stop-color": "#e5be7e" }, wood);
    el("stop", { offset: "100%", "stop-color": "#d6a964" }, wood);

    // 黑棋光泽渐变
    const gb = el("radialGradient", { id: uid + "_b", cx: "35%", cy: "30%", r: "65%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#646973" }, gb);
    el("stop", { offset: "42%", "stop-color": "#262a31" }, gb);
    el("stop", { offset: "100%", "stop-color": "#111419" }, gb);

    // 白棋光泽渐变
    const gw = el("radialGradient", { id: uid + "_w", cx: "34%", cy: "28%", r: "70%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#ffffff" }, gw);
    el("stop", { offset: "68%", "stop-color": "#f3efe6" }, gw);
    el("stop", { offset: "100%", "stop-color": "#d5cebf" }, gw);

    // 棋盘底板
    el("rect", { x: 0, y: 0, width: viewSize, height: viewSize, rx: 18, fill: `url(#${uid}_wood)` }, svg);
    el("rect", { x: 4, y: 4, width: viewSize - 8, height: viewSize - 8, rx: 15, fill: "none", stroke: "#b78747", "stroke-width": 3, opacity: 0.45 }, svg);

    // 轻微木纹
    for (let i = 0; i < 14; i++) {
      const y = 26 + i * 40 + (i % 3) * 4;
      el("path", {
        d: `M 14 ${y} Q 220 ${y + (i % 2 ? 5 : -5)}, 420 ${y + (i % 2 ? -3 : 4)} T ${viewSize - 14} ${y}`,
        fill: "none", stroke: "#a8773a", "stroke-width": 1.1, opacity: 0.08
      }, svg);
    }

    // 棋盘网格线
    const lineW = n >= 19 ? 1.45 : n >= 13 ? 1.9 : 2.35;
    for (let i = 0; i < n; i++) {
      const p = pad + i * step;
      el("line", { x1: pad, y1: p, x2: viewSize - pad, y2: p, stroke: "#4c351e", "stroke-width": lineW, "stroke-linecap": "round" }, svg);
      el("line", { x1: p, y1: pad, x2: p, y2: viewSize - pad, stroke: "#4c351e", "stroke-width": lineW, "stroke-linecap": "round" }, svg);
    }

    // 高亮横/竖线（用于横竖线与交叉点分步教学）
    for (const hl of (opts.highlightLines || [])) {
      const col = hl.color || (hl.type === "v" ? "#e06d3b" : "#285ce0");
      if (hl.type === "h") {
        const y = pad + hl.idx * step;
        el("line", { x1: pad, y1: y, x2: viewSize - pad, y2: y, stroke: col, "stroke-width": 10, "stroke-linecap": "round", opacity: hl.alpha ?? 0.72 }, svg);
      } else {
        const x = pad + hl.idx * step;
        el("line", { x1: x, y1: pad, x2: x, y2: viewSize - pad, stroke: col, "stroke-width": 10, "stroke-linecap": "round", opacity: hl.alpha ?? 0.72 }, svg);
      }
    }

    // 配对连线（一黑一白好朋友牵手）
    for (const pl of (opts.pairLines || [])) {
      el("line", {
        x1: pad + pl.from[0] * step, y1: pad + pl.from[1] * step,
        x2: pad + pl.to[0] * step, y2: pad + pl.to[1] * step,
        stroke: pl.color || "#1fa36b", "stroke-width": 7, "stroke-linecap": "round", opacity: 0.85
      }, svg);
    }

    // 星位（画在纸面上的小黑点）
    const starR = n >= 19 ? 4.2 : n >= 13 ? 4.8 : 5.4;
    for (const [sx, sy] of getStarPoints(n)) {
      const cx = pad + sx * step, cy = pad + sy * step;
      const isHi = opts.highlightStar && opts.highlightStar[0] === sx && opts.highlightStar[1] === sy;
      if (isHi) {
        el("circle", { cx, cy, r: step * 0.44, fill: "rgba(31, 163, 107, 0.25)", stroke: "#1fa36b", "stroke-width": 3.5 }, svg);
      }
      el("circle", { cx, cy, r: starR, fill: "#3c2816" }, svg);
    }

    // 气点发光连线与气球
    for (const orb of (opts.liberties || [])) {
      const fx = pad + orb.from[0] * step, fy = pad + orb.from[1] * step;
      const tx = pad + orb.to[0] * step, ty = pad + orb.to[1] * step;
      const col = orb.color === "jade" ? "#21a36b" : "#f5a623";
      const fill = orb.color === "jade" ? "#36c989" : "#ffd257";
      el("line", { x1: fx, y1: fy, x2: tx, y2: ty, stroke: col, "stroke-width": 7, "stroke-linecap": "round", opacity: orb.alpha ?? 0.92 }, svg);
      const r = orb.radius || Math.max(12, stoneR * 0.62);
      el("circle", { cx: tx, cy: ty, r: r + 5, fill, opacity: (orb.alpha ?? 1) * 0.28 }, svg);
      el("circle", { cx: tx, cy: ty, r, fill, stroke: "#fff", "stroke-width": 3, opacity: orb.alpha ?? 1 }, svg);
      if (orb.label !== undefined && orb.label !== "") {
        const txt = el("text", {
          x: tx, y: ty + 1, "text-anchor": "middle", "dominant-baseline": "central",
          fill: orb.color === "jade" ? "#fff" : "#5e3800",
          "font-size": Math.max(14, r * 1.15), "font-weight": 900
        }, svg);
        txt.textContent = String(orb.label);
      }
    }

    // 候选提示环
    for (const ring of (opts.rings || [])) {
      const cx = pad + ring.x * step, cy = pad + ring.y * step;
      const danger = !!ring.danger;
      el("circle", {
        cx, cy, r: stoneR * (ring.scale || 0.92),
        fill: danger ? "rgba(217,78,78,0.18)" : "rgba(40,92,224,0.14)",
        stroke: ring.stroke || (danger ? "#d94e4e" : "#285ce0"),
        "stroke-width": 4,
        "stroke-dasharray": ring.dashed === false ? "none" : "8 5"
      }, svg);
      if (ring.text) {
        const txt = el("text", {
          x: cx, y: cy + 1, "text-anchor": "middle", "dominant-baseline": "central",
          fill: danger ? "#b42f2f" : "#1e48b8",
          "font-size": Math.max(15, stoneR * 0.85), "font-weight": 900
        }, svg);
        txt.textContent = ring.text;
      }
    }

    // 棋子
    for (const s of (opts.stones || [])) {
      const cx = pad + s.x * step, cy = pad + s.y * step;
      const grp = el("g", { class: s.pop ? "stone-pop" : "", opacity: s.alpha ?? 1 }, svg);
      el("circle", { cx: cx + 2, cy: cy + 4, r: stoneR, fill: "rgba(38,24,10,0.28)" }, grp);
      el("circle", {
        cx, cy, r: stoneR,
        fill: s.color === "B" ? `url(#${uid}_b)` : `url(#${uid}_w)`,
        stroke: s.ringColor || (s.color === "B" ? "#0d0f14" : "#c7c0b1"),
        "stroke-width": s.ringColor ? 4 : 1.4
      }, grp);
      if (s.last) {
        el("circle", { cx, cy, r: stoneR * 0.28, fill: s.color === "B" ? "#ff9d57" : "#285ce0" }, grp);
      }
      if (s.badge) {
        const t = el("text", {
          x: cx, y: cy + 1, "text-anchor": "middle", "dominant-baseline": "central",
          fill: s.color === "B" ? "#fff" : "#192c4d",
          "font-size": Math.max(14, stoneR * 0.68), "font-weight": 900
        }, grp);
        t.textContent = s.badge;
      }
    }

    // 堵气红叉封窗印记
    for (const bl of (opts.blocked || [])) {
      const mx = pad + ((bl.from[0] + bl.to[0]) / 2) * step;
      const my = pad + ((bl.from[1] + bl.to[1]) / 2) * step;
      const d = 10;
      el("circle", { cx: mx, cy: my, r: 13, fill: "#d94e4e", stroke: "#fff", "stroke-width": 2.5 }, svg);
      el("path", { d: `M${mx - d/2} ${my - d/2} L${mx + d/2} ${my + d/2} M${mx + d/2} ${my - d/2} L${mx - d/2} ${my + d/2}`, stroke: "#fff", "stroke-width": 3, "stroke-linecap": "round" }, svg);
    }

    // 标记（三角/圆点）
    for (const m of (opts.markers || [])) {
      const cx = pad + m.x * step, cy = pad + m.y * step;
      el("circle", { cx, cy, r: stoneR * 0.36, fill: "#e63946", stroke: "#fff", "stroke-width": 2.5 }, svg);
    }

    // 错误浮点（例如点到格子中间）
    if (opts.ghostPoint) {
      const gp = opts.ghostPoint;
      const cx = pad + gp.gx * step, cy = pad + gp.gy * step;
      el("circle", { cx, cy, r: stoneR * 0.85, fill: "rgba(217,78,78,0.22)", stroke: "#d94e4e", "stroke-width": 3.5, "stroke-dasharray": "6 5" }, svg);
      const t = el("text", { x: cx, y: cy + 1, "text-anchor": "middle", "dominant-baseline": "central", fill: "#b42f2f", "font-size": Math.max(18, stoneR * 0.9), "font-weight": 900 }, svg);
      t.textContent = "×";
    }

    // 点击/触控事件
    if (typeof opts.onTap === "function") {
      svg.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const hit = pointerToBoard(svg, e.clientX, e.clientY, n, pad, viewSize);
        if (hit.inside) opts.onTap(hit);
      });
    }

    return svg;
  }

  window.XXQY_BOARD = {
    getStarPoints,
    getOrthoNeighbors,
    analyzeStoneLiberties,
    createGoState,
    playMove,
    undoMove,
    renderGoBoard
  };
})();
