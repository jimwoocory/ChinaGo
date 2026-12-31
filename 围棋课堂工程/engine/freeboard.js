/* 小小棋友会 · 自由棋盘模块（5/7/9/13/19 路 · 自动提子 · 禁自杀 · 简单劫） */
(function () {
  const { createGoState, playMove, undoMove, renderGoBoard } = window.XXQY_BOARD;

  class FreeBoardView {
    constructor(mountEl, sound) {
      this.mountEl = mountEl;
      this.sound = sound;
      this.n = 9;
      this.mode = "play"; // "play" | "setup" | "mark"
      this.setupColor = "B";
      this.gs = createGoState(this.n);
      this.msg = "黑先白后，点击空交叉点落子。";
    }

    setSize(n) {
      this.n = n;
      this.gs = createGoState(n);
      this.msg = `已切换为 ${n} 路棋盘，黑先白后。`;
      this.render();
    }

    render() {
      const m = this.mountEl;
      m.innerHTML = "";
      const layout = document.createElement("div");
      layout.className = "free-layout";

      const panel = document.createElement("div");
      panel.className = "panel-card";

      const h = document.createElement("h2");
      h.style.margin = "0";
      h.textContent = "自由棋盘";
      panel.appendChild(h);

      // 路数选择
      const szLbl = document.createElement("div");
      szLbl.style.cssText = "font-size:14px;font-weight:800;color:var(--muted)";
      szLbl.textContent = "棋盘路数";
      panel.appendChild(szLbl);

      const szGrp = document.createElement("div");
      szGrp.className = "seg-group";
      [5, 7, 9, 13, 19].forEach((sz) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "seg-btn" + (this.n === sz ? " active" : "");
        b.textContent = `${sz}路`;
        b.addEventListener("click", () => this.setSize(sz));
        szGrp.appendChild(b);
      });
      panel.appendChild(szGrp);

      // 模式选择
      const mdLbl = document.createElement("div");
      mdLbl.style.cssText = "font-size:14px;font-weight:800;color:var(--muted)";
      mdLbl.textContent = "操作方式";
      panel.appendChild(mdLbl);

      const mdGrp = document.createElement("div");
      mdGrp.className = "seg-group";
      [
        ["play", "轮流下"],
        ["setup", "摆棋"],
        ["mark", "标记"]
      ].forEach(([key, label]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "seg-btn" + (this.mode === key ? " active" : "");
        b.textContent = label;
        b.addEventListener("click", () => { this.mode = key; this.render(); });
        mdGrp.appendChild(b);
      });
      panel.appendChild(mdGrp);

      if (this.mode === "setup") {
        const cg = document.createElement("div");
        cg.className = "seg-group";
        [["B", "放黑棋"], ["W", "放白棋"]].forEach(([c, lbl]) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "seg-btn" + (this.setupColor === c ? " active" : "");
          b.textContent = lbl;
          b.addEventListener("click", () => { this.setupColor = c; this.render(); });
          cg.appendChild(b);
        });
        panel.appendChild(cg);
      }

      // 提子计数
      const cap = document.createElement("div");
      cap.className = "capture-row";
      cap.innerHTML = `<div class="cap-box"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:#192c4d;vertical-align:-2px;margin-right:6px;"></span>黑提 ${this.gs.captures.B} 子</div><div class="cap-box"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:#fff;border:1.5px solid #c7c0b1;vertical-align:-2px;margin-right:6px;"></span>白提 ${this.gs.captures.W} 子</div>`;
      panel.appendChild(cap);

      const turnP = document.createElement("div");
      turnP.style.cssText = "padding:10px 14px;border-radius:14px;background:var(--azure);color:var(--blue);font-weight:800;font-size:15px;";
      turnP.textContent = this.mode === "play"
        ? `轮到${this.gs.turn === "B" ? "黑棋" : "白棋"} · ${this.msg}`
        : this.msg;
      panel.appendChild(turnP);

      // 操作按钮
      const actGrp = document.createElement("div");
      actGrp.className = "seg-group";
      const btnUndo = document.createElement("button");
      btnUndo.type = "button"; btnUndo.className = "tool-btn"; btnUndo.textContent = "悔棋";
      btnUndo.disabled = this.gs.history.length === 0;
      btnUndo.addEventListener("click", () => {
        if (undoMove(this.gs)) { this.msg = "已悔一步。"; this.render(); }
      });

      const btnPass = document.createElement("button");
      btnPass.type = "button"; btnPass.className = "tool-btn"; btnPass.textContent = "停一手";
      btnPass.addEventListener("click", () => {
        this.gs.passCount += 1;
        this.gs.koPoint = null;
        this.gs.turn = this.gs.turn === "B" ? "W" : "B";
        this.msg = this.gs.passCount >= 2 ? "双方都停一手，本局结束。" : "已停一手，轮到对方。";
        this.render();
      });

      const btnClear = document.createElement("button");
      btnClear.type = "button"; btnClear.className = "tool-btn"; btnClear.textContent = "清空";
      btnClear.addEventListener("click", () => {
        this.gs = createGoState(this.n);
        this.msg = "棋盘已清空，黑先白后。";
        this.render();
      });

      actGrp.append(btnUndo, btnPass, btnClear);
      panel.appendChild(actGrp);

      // 右侧棋盘
      const boardSide = document.createElement("div");
      boardSide.className = "board-side";
      const frame = document.createElement("div");
      frame.className = "board-frame";

      const stones = [];
      for (let y = 0; y < this.n; y++) {
        for (let x = 0; x < this.n; x++) {
          const c = this.gs.grid[y][x];
          if (c) {
            stones.push({
              x, y, color: c,
              last: this.gs.lastMove && this.gs.lastMove.x === x && this.gs.lastMove.y === y
            });
          }
        }
      }

      renderGoBoard(frame, {
        n: this.n,
        stones,
        markers: this.gs.markers,
        onTap: (hit) => {
          if (!hit.onIntersection) return;
          if (this.mode === "mark") {
            const idx = this.gs.markers.findIndex((mk) => mk.x === hit.ix && mk.y === hit.iy);
            if (idx >= 0) this.gs.markers.splice(idx, 1);
            else this.gs.markers.push({ x: hit.ix, y: hit.iy });
            this.msg = "点击可添加或取消红点标记。";
            this.render();
            return;
          }
          const res = playMove(this.gs, hit.ix, hit.iy, this.mode === "setup" ? this.setupColor : null);
          if (!res.ok) {
            this.sound.playSfx("soft_warn");
            if (res.reason === "occupied") this.msg = "这里已经有棋子啦。";
            else if (res.reason === "suicide") this.msg = "这里放下去没有气，不能自杀哦。";
            else if (res.reason === "ko") this.msg = "打劫不能马上提回，先别处下一手。";
            this.render();
            return;
          }
          this.sound.playSfx(res.captured.length > 0 ? "good" : "stone");
          this.msg = res.captured.length > 0
            ? `漂亮！提走对方 ${res.captured.length} 颗棋子！`
            : "落子成功。";
          this.render();
        }
      });

      const tip = document.createElement("div");
      tip.className = "board-caption";
      tip.textContent = "轮流下棋时自动提子，禁止自杀与简单打劫立即回提。";
      boardSide.append(frame, tip);

      layout.append(panel, boardSide);
      m.appendChild(layout);
    }
  }

  window.XXQY_FreeBoardView = FreeBoardView;
})();
