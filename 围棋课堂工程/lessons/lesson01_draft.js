/* 小小棋友会 · 第 1 课样板（Phase 2 审核用：首页、认黑白、9路找天元、接第五手） */
window.XXQY_LESSON = {
  id: "lesson01",
  number: 1,
  badge: "第一册 · 第 1 课",
  title: "幼儿园围棋第1课《围棋的起源与规则》｜小小棋友会",
  heroTitleHtml: '围棋的<span class="hl">起源</span>与规则',
  subtitle: "听尧和丹朱的故事，认识棋盘，接着下第五颗。",
  durationText: "45 分钟",
  heroImage: "welcome",
  assets: [
    "welcome", "board", "empty", "duo", "pots",
    "stoneBlack", "stoneWhite", "bell", "find", "spin", "award", "star", "pin",
    "Qing_full", "Qing_base", "Qing_Happy", "Qing_Giggle", "Qing_Wonder",
    "He_full", "He_base", "He_Happy", "He_Giggle", "He_Wonder",
    "Hold_standard", "Hold_little"
  ],
  phases: [
    { title: "问好与故事", time: "5 分钟", icon: "bell", startStepId: "S00" },
    { title: "认识棋盘", time: "10 分钟", icon: "find", startStepId: "T01" },
    { title: "接第五手", time: "15 分钟", icon: "board", startStepId: "T06" }
  ],
  initStep(step, app) {
    if (step.id === "S00") {
      app.state.taskData = { greetedQ: false, greetedH: false };
    } else if (step.id === "T01") {
      app.state.taskData = { wrong: null, picked: null };
    } else if (step.id === "T02") {
      app.state.taskData = { found: false, wrongPt: null };
    } else if (step.id === "T06") {
      app.state.taskData = { placed: null, ghost: null };
    }
  },
  onHint(step, app) {
    if (step.id === "T02") {
      app.setHostFeedback("看棋盘最中间，上下左右都在正中央的小黑点。", "", "base", "Qing");
    } else if (step.id === "T06") {
      app.setHostFeedback("黑、白、黑、白……第五颗轮到黑棋啦！找个空的交叉点轻轻放下。", "", "base", "He");
    }
  },
  onDemo(step, app) {
    if (step.id === "T02") {
      app.state.taskData.found = true;
      app.markDone("示范好啦！正中间这颗小黑点就是「天元」。");
      app.renderLesson();
    } else if (step.id === "T06") {
      app.state.taskData.placed = [4, 4];
      app.markDone("黑棋稳稳放在正中间的交叉点上啦！");
      app.renderLesson();
    }
  },
  renderStep(step, stage, app) {
    stage.innerHTML = "";
    const { renderGoBoard } = window.XXQY_BOARD;

    if (step.id === "S00") {
      const wrap = document.createElement("div");
      wrap.className = "task-layout single-col";
      wrap.innerHTML = `
        <span class="task-kicker">第 1 课 · 问好选色</span>
        <h2 class="task-title">你好，小棋友！</h2>
        <p style="margin:0;color:var(--soft);font-weight:700;">点一点阿青和小禾，向小伙伴问好。</p>
      `;
      const grid = document.createElement("div");
      grid.className = "greet-grid";
      [["Qing", "我是阿青", "greetedQ"], ["He", "我是小禾", "greetedH"]].forEach(([who, lbl, flag]) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "greet-card" + (app.state.taskData[flag] ? " done" : "");
        card.innerHTML = `<img src="${app.images[who + "_full"]}" alt="${lbl}" /><span class="greet-name">${app.state.taskData[flag] ? "✓ " : ""}${lbl}</span>`;
        card.addEventListener("click", () => {
          app.state.taskData[flag] = true;
          app.sound.playSfx("chime");
          if (app.state.taskData.greetedQ && app.state.taskData.greetedH) {
            app.markDone("太棒啦！请多指教，我们准备认识黑白棋子吧！");
          }
          app.renderLesson();
        });
        grid.appendChild(card);
      });
      wrap.appendChild(grid);
      stage.appendChild(wrap);
      return;
    }

    if (step.id === "T01") {
      const wrap = document.createElement("div");
      wrap.className = "task-layout single-col";
      wrap.innerHTML = `
        <span class="task-kicker">认识棋盘 · 认黑白</span>
        <h2 class="task-title">哪颗是黑棋？</h2>
      `;
      wrap.appendChild(app.createHostBubble());

      const grid = document.createElement("div");
      grid.className = "stone-pick-grid";
      [
        { key: "B", img: "stoneBlack", label: "黑棋" },
        { key: "W", img: "stoneWhite", label: "白棋" }
      ].forEach((opt) => {
        const c = document.createElement("button");
        c.type = "button";
        const isGood = app.state.taskData.picked === "B" && opt.key === "B";
        const isWarn = app.state.taskData.wrong === opt.key;
        c.className = "stone-card" + (isGood ? " selected-good" : isWarn ? " selected-warn" : "");
        c.innerHTML = `<img src="${app.images[opt.img]}" alt="${opt.label}" /><span class="sc-label">${isGood ? "✓ " + opt.label : "？"}</span>`;
        c.addEventListener("click", () => {
          if (opt.key === "B") {
            app.state.taskData.picked = "B";
            app.state.taskData.wrong = null;
            app.markDone("答对啦！黑黑圆圆的这颗就是黑棋，黑棋先下哦！");
          } else {
            app.state.taskData.wrong = "W";
            app.sound.playSfx("soft_warn");
            app.setHostFeedback("这是白白亮亮的白棋，再找找哪颗是黑棋？", "warn", "Wonder", "He");
          }
          app.renderLesson();
        });
        grid.appendChild(c);
      });
      wrap.appendChild(grid);
      stage.appendChild(wrap);
      return;
    }

    if (step.id === "T02") {
      const wrap = document.createElement("div");
      wrap.className = "task-layout";

      const side = document.createElement("div");
      side.className = "task-side";
      side.innerHTML = `
        <span class="task-kicker">九路棋盘 · 找天元</span>
        <h2 class="task-title">正中间的星在哪儿？</h2>
      `;
      side.appendChild(app.createHostBubble());

      const boardSide = document.createElement("div");
      boardSide.className = "board-side";
      const frame = document.createElement("div");
      frame.className = "board-frame";

      const d = app.state.taskData;
      renderGoBoard(frame, {
        n: 9,
        highlightStar: d.found ? [4, 4] : null,
        rings: app.state.hintOn && !d.found ? [{ x: 4, y: 4, text: "?" }] : [],
        ghostPoint: d.wrongPt,
        onTap: (hit) => {
          if (d.found) return;
          if (!hit.onIntersection || hit.dist > 0.44) {
            d.wrongPt = { gx: hit.gx, gy: hit.gy };
            app.sound.playSfx("soft_warn");
            app.setHostFeedback("棋子要对准线和线碰头的地方，再点一次小黑点。", "warn", "Wonder", "Qing");
            app.renderLesson();
            return;
          }
          if (hit.ix === 4 && hit.iy === 4) {
            d.found = true;
            d.wrongPt = null;
            app.markDone("找到啦！正中间这颗星位叫做「天元」。");
          } else {
            d.wrongPt = { gx: hit.ix, gy: hit.iy };
            app.sound.playSfx("soft_warn");
            app.setHostFeedback("差一点点！再往棋盘最中间找找看。", "warn", "Wonder", "Qing");
          }
          app.renderLesson();
        }
      });

      const cap = document.createElement("div");
      cap.className = "board-caption";
      cap.textContent = "9 路小棋盘（星位更大，小手指更容易点准）";
      boardSide.append(frame, cap);
      wrap.append(side, boardSide);
      stage.appendChild(wrap);
      return;
    }

    if (step.id === "T06") {
      const wrap = document.createElement("div");
      wrap.className = "task-layout";

      const side = document.createElement("div");
      side.className = "task-side";
      side.innerHTML = `
        <span class="task-kicker">轮流下棋 · 接第五手</span>
        <h2 class="task-title">第五颗该谁下？放上去！</h2>
      `;
      side.appendChild(app.createHostBubble());

      const seq = document.createElement("div");
      seq.className = "choice-grid";
      seq.innerHTML = `
        <span class="pill-badge" style="background:#192c4d;color:#fff;">1 黑</span>
        <span class="pill-badge" style="background:#fff;border:1.5px solid #d5cebf;color:#192c4d;">2 白</span>
        <span class="pill-badge" style="background:#192c4d;color:#fff;">3 黑</span>
        <span class="pill-badge" style="background:#fff;border:1.5px solid #d5cebf;color:#192c4d;">4 白</span>
        <span class="pill-badge" style="background:${app.state.taskData.placed ? "#1fa36b" : "#ffe9b8"};color:${app.state.taskData.placed ? "#fff" : "#7c4d00"};">5 黑</span>
      `;
      side.appendChild(seq);

      const boardSide = document.createElement("div");
      boardSide.className = "board-side";
      const frame = document.createElement("div");
      frame.className = "board-frame";

      const baseStones = [
        { x: 2, y: 2, color: "B" },
        { x: 6, y: 2, color: "W" },
        { x: 2, y: 6, color: "B" },
        { x: 6, y: 6, color: "W" }
      ];
      const d = app.state.taskData;
      const stones = d.placed ? [...baseStones, { x: d.placed[0], y: d.placed[1], color: "B", last: true, pop: true }] : baseStones;

      renderGoBoard(frame, {
        n: 9,
        stones,
        rings: app.state.hintOn && !d.placed ? [{ x: 4, y: 4, text: "5" }] : [],
        ghostPoint: d.ghost,
        onTap: (hit) => {
          if (d.placed) return;
          if (!hit.onIntersection || hit.dist > 0.42) {
            d.ghost = { gx: hit.gx, gy: hit.gy };
            app.sound.playSfx("soft_warn");
            app.setHostFeedback("咦，跑到格子中间啦！棋子要落在横竖线碰头的交叉点上。", "warn", "Wonder", "He");
            app.renderLesson();
            return;
          }
          if (baseStones.some((s) => s.x === hit.ix && s.y === hit.iy)) {
            app.sound.playSfx("soft_warn");
            app.setHostFeedback("这里已经有棋子住着啦，换一个空的交叉点吧。", "warn", "Wonder", "Qing");
            return;
          }
          d.placed = [hit.ix, hit.iy];
          d.ghost = null;
          app.sound.playSfx("stone");
          app.markDone("落得真稳！黑、白、黑、白、黑，第五手轮到黑棋！");
          app.renderLesson();
        }
      });

      const cap = document.createElement("div");
      cap.className = "board-caption";
      cap.textContent = "在任意空交叉点轻轻一点，放下第 5 颗黑棋";
      boardSide.append(frame, cap);
      wrap.append(side, boardSide);
      stage.appendChild(wrap);
    }
  }
};

window.XXQY_DRAFT_STEPS = [
  {
    id: "S00",
    minute: "0–5 分钟",
    title: "问好选色",
    shortTitle: "问好选色",
    phase: 1,
    ages: ["age3", "k4", "k5"],
    host: "Qing",
    prompt: "你好，小棋友！",
    timerMin: 5,
    teacher: {
      duration: "建议 5 分钟",
      ask: "请和搭档面对面坐好，向对方说“请多指教”。",
      watch: "两人一盘九路小棋盘，黑白大棋片摆在右手边。"
    }
  },
  {
    id: "T01",
    minute: "5–9 分钟",
    title: "认识黑棋与白棋",
    shortTitle: "认黑白",
    phase: 2,
    ages: ["age3", "k4", "k5"],
    host: "He",
    prompt: "哪一颗是黑棋？点一点告诉小禾。",
    timerMin: 4,
    teacher: {
      duration: "建议 4 分钟",
      ask: "谁来帮小禾找出黑棋？黑棋和白棋谁先下？",
      watch: "帮助幼儿建立“黑棋先手”的直观印象。"
    }
  },
  {
    id: "T02",
    minute: "9–15 分钟",
    title: "九路棋盘找天元",
    shortTitle: "找天元",
    phase: 2,
    ages: ["age3", "k4", "k5"],
    host: "Qing",
    prompt: "棋盘上有五个小黑点，点一点最中间那个。",
    timerMin: 6,
    teacher: {
      duration: "建议 6 分钟",
      ask: "先用眼睛找中间，再用手指稳稳点在交叉点上。",
      watch: "点到格子中间时，系统会温柔提醒对准线的碰头处。"
    }
  },
  {
    id: "T06",
    minute: "15–30 分钟",
    title: "轮流下棋 · 接第五手",
    shortTitle: "接第五手",
    phase: 3,
    ages: ["age3", "k4", "k5"],
    host: "He",
    prompt: "黑、白、黑、白……第五颗轮到黑棋啦！",
    timerMin: 10,
    teacher: {
      duration: "建议 10 分钟",
      ask: "全班一起念：一黑、二白、三黑、四白、五……？",
      watch: "确认孩子落子在空交叉点，而不是格子里面或已有棋子上。"
    }
  }
];
