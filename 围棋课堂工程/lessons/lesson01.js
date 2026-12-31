/* 小小棋友会 · 第 1 课《围棋的起源与规则》60分钟精简互动版（尧与丹朱故事动画引入 + 儿童版3D六步执子 + 充裕线下游戏时间 + 可选分色相加扩展） */
(function () {
  const { renderGoBoard } = window.XXQY_BOARD;

  const PRESET_4 = [
    { x: 2, y: 2, color: "B" },
    { x: 6, y: 2, color: "W" },
    { x: 2, y: 6, color: "B" },
    { x: 6, y: 6, color: "W" }
  ];

  // 尧与丹朱 IP 故事动画与课堂示范时间轴
  function makeStoryScript(clipKey, app) {
    const fifth = app.state.fifthMovePos || [4, 4];
    const age3Pair = app.state.age3Pair && app.state.age3Pair.length === 2
      ? app.state.age3Pair
      : [{ x: 1, y: 2, color: "B" }, { x: 3, y: 2, color: "W" }];

    if (clipKey === "A") {
      const teams9 = [
        ...[2, 3, 4, 5, 6].map((y) => ({ x: 2, y, c: "B" })),
        ...[2, 3, 4, 5, 6].map((y) => ({ x: 6, y, c: "W" }))
      ];
      const gap5 = [
        { x: 0, y: 1, c: "B" }, { x: 1, y: 2, c: "B" }, { x: 0, y: 3, c: "B" },
        { x: 4, y: 1, c: "W" }, { x: 3, y: 2, c: "W" }, { x: 4, y: 3, c: "W" }
      ];
      return {
        duration: 120.0,
        cues: [
          { start: 0.90, end: 6.47, who: "narrator", text: "围棋起源于中国。关于它，有一个古老的传说。" },
          { start: 6.80, end: 13.39, who: "narrator", text: "瞧，跑在前面的小男孩叫丹朱。他的爸爸尧，是部落的首领。" },
          { start: 14.20, end: 17.44, who: "narrator", text: "这天，尧正带着大家排兵布阵。" },
          { start: 21.40, end: 22.71, who: "friend", text: "丹朱，快来呀！" },
          { start: 28.60, end: 31.10, who: "danzhu", text: "咦？这儿怎么空出来了？" },
          { start: 35.00, end: 39.56, who: "narrator", text: "平时跑得最快的丹朱，今天竟看得这么入神。" },
          { start: 43.00, end: 47.55, who: "yao", text: "丹朱，在看什么呢？", nativeAudio: true },
          { start: 48.00, end: 48.64, who: "danzhu", text: "从这儿！" },
          { start: 51.40, end: 54.42, who: "narrator", text: "过了几天，尧想到了一个游戏。" },
          { start: 55.20, end: 62.70, who: "yao", text: "咱们去河边，找些黑石子和白石子吧。", nativeAudio: true },
          { start: 63.20, end: 74.70, who: "danzhu", text: "这颗黑的……哇，还有一颗白的！", nativeAudio: true },
          { start: 75.20, end: 85.70, who: "yao", text: "你还记得，那两队人是怎么走的吗？", nativeAudio: true },
          { start: 86.20, end: 87.73, who: "danzhu", text: "看！中间有条路！" },
          { start: 96.00, end: 100.50, who: "narrator", text: "传说，尧为了教丹朱，想出了围棋这个游戏。" },
          { start: 104.50, end: 107.26, who: "narrator", text: "现在，轮到我们来试一试啦。" },
          { start: 112.40, end: 116.63, who: "narrator", text: "今天咱们下围棋，黑棋、白棋，谁先来？" }
        ],
        keyframes: [
          { t: 0, video: "L1-V01", bg: "scene_village" },
          { t: 0.90, video: "L1-V01", bg: "scene_village" },
          { t: 6.80, video: "L1-V02", bg: "scene_village" },
          { t: 14.20, video: "L1-V03", bg: "scene_village" },
          { t: 21.40, video: "L1-V04", bg: "scene_village" },
          { t: 28.60, bg: "scene_village", overlay: { board: { n: 9, stones: teams9, rings: [{ x: 4, y: 4, text: "?" }] } } },
          { t: 35.00, video: "L1-V05", bg: "scene_village" },
          { t: 43.00, video: "L1-V06", bg: "scene_village" },
          { t: 48.00, bg: "scene_village", overlay: { board: { n: 9, stones: teams9, rings: [{ x: 4, y: 4 }] } } },
          { t: 51.40, video: "L1-V07", bg: "scene_bamboo" },
          { t: 55.20, video: "L1-V08", bg: "scene_bamboo" },
          { t: 63.20, video: "L1-V09", bg: "scene_river" },
          { t: 75.20, video: "L1-V10", bg: "scene_river" },
          { t: 86.20, bg: "scene_earth_top", overlay: { board: { n: 5, stones: gap5, drawLines: [{ type: "v", idx: 2, color: "#1fa36b" }] } } },
          { t: 96.00, video: "L1-V11", bg: "scene_bamboo" },
          { t: 104.50, video: "L1-V12", bg: "scene_classroom" },
          { t: 112.40, video: "L1-V13", bg: "scene_classroom" }
        ]
      };
    }

    if (clipKey === "B") {
      return {
        duration: 120.0,
        cues: [
          { start: 1.20, end: 6.04, who: "narrator", text: "食指在下面，中指在上面，轻轻夹住一颗棋子。" },
          { start: 11.50, end: 16.33, who: "narrator", text: "小手先用大拇指和食指拿稳大棋片，也可以哦。" },
          { start: 23.00, end: 26.56, who: "narrator", text: "瞧，放进小方格中间，碰到线了吗？" },
          { start: 35.00, end: 38.04, who: "narrator", text: "再看这儿，只碰到一条线，对不对呢？" },
          { start: 48.00, end: 54.48, who: "narrator", text: "一条横线，一条竖线，两条线碰头了，这里叫交叉点。" },
          { start: 61.50, end: 66.39, who: "narrator", text: "边上的丁字，还有棋盘角上的拐弯，也是交叉点哦。" },
          { start: 75.00, end: 79.63, who: "narrator", text: "九路空盘准备好，黑棋先下第一颗，小手收回来。" },
          { start: 88.50, end: 92.76, who: "narrator", text: "白棋来了——哎呀，这里有人啦，快找个空位吧！" },
          { start: 103.50, end: 107.93, who: "narrator", text: "一黑，一白。放好一颗，手回来，等朋友。" }
        ],
        keyframes: [
          { t: 0, bg: "scene_classroom", overlay: { grip: { key: "grip_1_take", badge: "1. 棋盒取子 · 从棋盒只取一颗" } } },
          { t: 0.62, bg: "scene_classroom", overlay: { grip: { key: "grip_2_switch", badge: "2. 换指夹好 · 换成食指和中指来夹", transDur: 0.45 } } },
          { t: 1.20, bg: "scene_classroom", overlay: { grip: { key: "grip_3_hold", badge: "3. 空中持子 · 中指指腹在上，食指指甲面在下", loupeOn: true } } },
          { t: 7.00, bg: "scene_classroom", overlay: { grip: { key: "grip_4_aim", badge: "4. 对准落点 · 手腕放松，对准两条线的交叉点" } } },
          { t: 9.20, bg: "scene_classroom", overlay: { grip: { key: "grip_5_place", badge: "5. 轻轻落子 · 食指往回收，中指轻放交叉点" } } },
          { t: 11.50, bg: "scene_classroom", overlay: { grip: { key: "grip_1_take", badge: "小手贴士 · 先用大拇指和食指拿稳一颗也可以", tipText: "拇指与食指先拿稳一颗" } } },
          { t: 17.40, bg: "scene_classroom", overlay: { grip: { key: "grip_6_done", badge: "6. 松手抬起 · 棋子中心稳稳对准交叉点" } } },
          { t: 23.00, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 1.5, y: 1.5, c: "B" }], rings: [{ x: 1.5, y: 1.5, danger: true, text: "×" }] } } },
          { t: 35.00, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 2, y: 1.5, c: "B" }], rings: [{ x: 2, y: 1.5, danger: true, text: "×" }] } } },
          { t: 48.00, bg: "scene_earth_top", overlay: { board: { n: 5, drawLines: [{ type: "h", idx: 2, color: "#285ce0" }] } } },
          { t: 50.50, bg: "scene_earth_top", overlay: { board: { n: 5, drawLines: [{ type: "h", idx: 2, color: "#285ce0" }, { type: "v", idx: 2, color: "#e06d3b" }] } } },
          { t: 53.00, bg: "scene_earth_top", overlay: { board: { n: 5, drawLines: [{ type: "h", idx: 2, color: "#285ce0" }, { type: "v", idx: 2, color: "#e06d3b" }], stones: [{ x: 2, y: 2, c: "B", ringColor: "#1fa36b" }], rings: [{ x: 2, y: 2 }] } } },
          { t: 61.50, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 0, y: 2, c: "B", ringColor: "#1fa36b" }, { x: 0, y: 0, c: "B", ringColor: "#1fa36b" }], rings: [{ x: 0, y: 2 }, { x: 0, y: 0 }] } } },
          { t: 75.00, bg: "scene_classroom", overlay: { board: { n: 9, stones: [{ x: 4, y: 4, c: "B", label: "1" }] } } },
          { t: 88.50, bg: "scene_classroom", overlay: { board: { n: 9, stones: [{ x: 4, y: 4, c: "B" }], rings: [{ x: 4, y: 4, danger: true, text: "×" }] } } },
          { t: 91.50, bg: "scene_classroom", overlay: { board: { n: 9, stones: [{ x: 4, y: 4, c: "B", label: "1" }, { x: 6, y: 4, c: "W", label: "2" }] } } },
          { t: 103.50, bg: "scene_classroom", overlay: { board: { n: 9, stones: [{ x: 4, y: 4, c: "B", label: "1" }, { x: 6, y: 4, c: "W", label: "2" }] } } }
        ]
      };
    }

    if (clipKey === "C") {
      return {
        duration: 60.0,
        cues: [
          { start: 1.00, end: 9.06, who: "narrator", text: "休息好啦，回到咱们的棋盘。刚才下了一黑、一白，第三颗轮到谁接着下？" },
          { start: 12.80, end: 14.81, who: "narrator", text: "对，轮到黑棋！" },
          { start: 19.50, end: 29.33, who: "narrator", text: "黑棋下完，第四颗白棋跟上，小手收回来。瞧，一黑配一白，又是一黑配一白。" },
          { start: 39.50, end: 46.33, who: "narrator", text: "两颗黑的，两颗白的。哎，我忘了，接下来该谁下啦？" }
        ],
        keyframes: [
          { t: 0, video: "L1-V14", bg: "scene_classroom" },
          { t: 1.00, video: "L1-V14", bg: "scene_classroom" },
          { t: 12.80, bg: "scene_classroom", overlay: { board: { n: 9, stones: [{ x: 2, y: 2, c: "B", label: "1" }, { x: 6, y: 2, c: "W", label: "2" }, { x: 2, y: 6, c: "B", label: "3" }] } } },
          { t: 19.50, bg: "scene_classroom", overlay: { board: { n: 9, stones: [
            { x: 2, y: 2, c: "B", label: "1" }, { x: 6, y: 2, c: "W", label: "2" },
            { x: 2, y: 6, c: "B", label: "3" }, { x: 6, y: 6, c: "W", label: "4" }
          ] } } },
          { t: 25.00, bg: "scene_classroom", overlay: { board: { n: 9, stones: [
            { x: 2, y: 2, c: "B", label: "1", ringColor: "#1fa36b" }, { x: 6, y: 2, c: "W", label: "2", ringColor: "#1fa36b" },
            { x: 2, y: 6, c: "B", label: "3", ringColor: "#285ce0" }, { x: 6, y: 6, c: "W", label: "4", ringColor: "#285ce0" }
          ] } } },
          { t: 39.50, bg: "scene_classroom", overlay: { board: { n: 9, stones: [
            { x: 2, y: 2, c: "B", label: "1" }, { x: 6, y: 2, c: "W", label: "2" },
            { x: 2, y: 6, c: "B", label: "3" }, { x: 6, y: 6, c: "W", label: "4" }
          ], rings: [{ x: 4, y: 4, text: "?" }] } } }
        ]
      };
    }

    // CLIP_D (含 3 岁版)
    if (app.state.ageMode === "age3") {
      const p0 = age3Pair[0], p1 = age3Pair[1];
      const map5 = (s) => ({ x: Math.max(0, Math.min(4, Math.round(s.x * 4 / 8))), y: Math.max(0, Math.min(4, Math.round(s.y * 4 / 8))), c: s.color || "B" });
      const s0 = map5(p0), s1 = map5(p1);
      if (s0.x === s1.x && s0.y === s1.y) { s0.x = 1; s0.y = 2; s1.x = 3; s1.y = 2; }
      return {
        duration: 32.0,
        cues: [
          { start: 1.00, end: 7.20, who: "narrator", text: "朋友正在想，小手先等等。两条线碰头的地方，叫什么呀？" },
          { start: 11.20, end: 14.33, who: "narrator", text: "对啦，叫交叉点！" },
          { start: 18.50, end: 24.42, who: "narrator", text: "一黑，一白，一共两颗好棋子。谢谢好朋友陪我下棋！" }
        ],
        keyframes: [
          { t: 0, bg: "scene_earth_top", overlay: { board: { n: 5, drawLines: [{ type: "h", idx: 2, color: "#285ce0" }, { type: "v", idx: 2, color: "#e06d3b" }], rings: [{ x: 2, y: 2, text: "?" }] } } },
          { t: 1.00, bg: "scene_earth_top", overlay: { board: { n: 5, drawLines: [{ type: "h", idx: 2, color: "#285ce0" }, { type: "v", idx: 2, color: "#e06d3b" }], rings: [{ x: 2, y: 2, text: "?" }] } } },
          { t: 11.20, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B", ringColor: "#1fa36b" }], rings: [{ x: 2, y: 2 }] } } },
          { t: 18.50, bg: "scene_classroom", overlay: { board: { n: 5, stones: [s0, s1] } } },
          { t: 21.50, video: "L1-V15", bg: "scene_classroom" }
        ]
      };
    }

    return {
      duration: 60.0,
      cues: [
        { start: 1.00, end: 7.20, who: "narrator", text: "朋友正在想，小手先等等。两条线碰头的地方，叫什么呀？" },
        { start: 11.20, end: 14.33, who: "narrator", text: "对啦，叫交叉点！" },
        { start: 19.00, end: 25.52, who: "narrator", text: "一黑、一白、一黑、一白，有四颗了。再来一颗……五！" },
        { start: 38.00, end: 45.43, who: "narrator", text: "按颜色来数一数：黑棋一、二、三；接着数白棋，四、五。" },
        { start: 49.00, end: 54.95, who: "narrator", text: "换个办法数，还是五颗！快对你的好朋友说声谢谢吧！" }
      ],
      keyframes: [
        { t: 0, bg: "scene_bamboo", overlay: { board: { n: 5, drawLines: [{ type: "h", idx: 2, color: "#285ce0" }, { type: "v", idx: 2, color: "#e06d3b" }], rings: [{ x: 2, y: 2, text: "?" }] } } },
        { t: 1.00, bg: "scene_bamboo", overlay: { board: { n: 5, drawLines: [{ type: "h", idx: 2, color: "#285ce0" }, { type: "v", idx: 2, color: "#e06d3b" }], rings: [{ x: 2, y: 2, text: "?" }] } } },
        { t: 11.20, bg: "scene_bamboo", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B", ringColor: "#1fa36b" }] } } },
        { t: 19.00, bg: "scene_bamboo", overlay: { board: { n: 9, stones: [
          { x: 2, y: 2, c: "B", label: "1" }, { x: 6, y: 2, c: "W", label: "2" },
          { x: 2, y: 6, c: "B", label: "3" }, { x: 6, y: 6, c: "W", label: "4" }
        ] } } },
        { t: 23.50, bg: "scene_bamboo", overlay: { board: { n: 9, stones: [
          { x: 2, y: 2, c: "B", label: "1" }, { x: 6, y: 2, c: "W", label: "2" },
          { x: 2, y: 6, c: "B", label: "3" }, { x: 6, y: 6, c: "W", label: "4" },
          { x: fifth[0], y: fifth[1], c: "B", label: "5", ringColor: "#1fa36b" }
        ] } } },
        { t: 38.00, bg: "scene_bamboo", overlay: { board: { n: 9, stones: [
          { x: 2, y: 2, c: "B", label: "1", ringColor: "#1fa36b" },
          { x: 2, y: 6, c: "B", label: "2", ringColor: "#1fa36b" },
          { x: fifth[0], y: fifth[1], c: "B", label: "3", ringColor: "#1fa36b" },
          { x: 6, y: 2, c: "W" }, { x: 6, y: 6, c: "W" }
        ] } } },
        { t: 42.00, bg: "scene_bamboo", overlay: { board: { n: 9, stones: [
          { x: 2, y: 2, c: "B", label: "1" },
          { x: 2, y: 6, c: "B", label: "2" },
          { x: fifth[0], y: fifth[1], c: "B", label: "3" },
          { x: 6, y: 2, c: "W", label: "4", ringColor: "#285ce0" },
          { x: 6, y: 6, c: "W", label: "5", ringColor: "#285ce0" }
        ] } } },
        { t: 49.00, video: "L1-V15", bg: "scene_classroom" }
      ]
    };
  }

  function renderStoryStep(step, stage, app) {
    stage.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "story-wrap";
    const box = document.createElement("div");
    box.className = "story-stage";
    const cvs = document.createElement("canvas");
    cvs.width = 1280; cvs.height = 720;
    box.appendChild(cvs);

    const cap = document.createElement("div");
    cap.className = "story-caption";
    cap.hidden = !app.state.subtitlesOn;
    cap.textContent = "点击播放，一起看故事吧！";

    const ctrl = document.createElement("div");
    ctrl.className = "story-controls";
    const bPlay = document.createElement("button");
    bPlay.type = "button"; bPlay.className = "btn-primary";
    bPlay.style.minHeight = "48px"; bPlay.style.fontSize = "16px"; bPlay.style.padding = "0 18px";
    bPlay.textContent = "播放";
    const slider = document.createElement("input");
    slider.type = "range"; slider.min = "0"; slider.max = "60"; slider.step = "0.1"; slider.value = "0";
    const timeLbl = document.createElement("span");
    timeLbl.style.cssText = "font-variant-numeric:tabular-nums;font-weight:800;font-size:15px;min-width:92px;text-align:right;color:var(--soft);";

    const script = makeStoryScript(step.clipKey, app);
    const fmt = (s) => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(Math.floor(s%60)).padStart(2,"0")}`;

    const player = new window.XXQY_StoryPlayer(cvs, app.images, app.sound);
    app.storyPlayer = player;
    player.onCaption = (txt) => { if (txt) cap.textContent = txt; };
    player.onTimeUpdate = (t, d) => { slider.value = String(t); timeLbl.textContent = `${fmt(t)} / ${fmt(d)}`; };
    player.onEnd = () => {
      bPlay.textContent = "重播";
      app.markDone();
      if (step.autoNext) setTimeout(() => { if (app.state.stepId === step.id) app.goToStep(step.autoNext); }, 600);
    };
    player.loadScript(script);
    slider.max = String(player.duration);
    timeLbl.textContent = `00:00 / ${fmt(player.duration)}`;

    bPlay.addEventListener("click", () => {
      app.sound.unlock();
      if (player.playing) { player.pause(); bPlay.textContent = "播放"; }
      else {
        if (player.time >= player.duration) player.seek(0);
        player.play(); bPlay.textContent = "暂停";
      }
    });
    box.style.cursor = "pointer";
    box.addEventListener("click", () => bPlay.click());
    slider.addEventListener("input", () => player.seek(parseFloat(slider.value) || 0));

    ctrl.append(bPlay, slider, timeLbl);
    wrap.append(box, cap, ctrl);
    stage.appendChild(wrap);
  }

  let recountTimer = null;
  function stopRecount() {
    if (recountTimer) { clearInterval(recountTimer); recountTimer = null; }
  }

  window.XXQY_LESSON = {
    id: "lesson01",
    number: 1,
    badge: "第一册 · 第 1 课",
    title: "幼儿园围棋第1课《围棋的起源与规则》｜棋迹成长中心",
    heroTitleHtml: '围棋的<span class="hl">起源</span>与规则',
    subtitle: "听尧和丹朱的故事动画，认识棋盘与标准执子，快乐对弈游戏。",
    durationText: "60 分钟",
    heroImage: "welcome",
    phases: [
      { title: "问好与故事", time: "9 分钟", icon: "bell", startStepId: "S00" },
      { title: "认识棋盘", time: "9 分钟", icon: "find", startStepId: "T02" },
      { title: "拿棋与游戏", time: "20 分钟", icon: "spin", startStepId: "CLIP_B" },
      { title: "接第五手", time: "14 分钟", icon: "board", startStepId: "CLIP_C" },
      { title: "数数与扩展", time: "3 分钟", icon: "star", startStepId: "T09" },
      { title: "复盘与收棋", time: "5 分钟", icon: "award", startStepId: "CLIP_D" }
    ],
    initStep(step, app) {
      stopRecount();
      if (step.id === "S00") app.state.taskData = { gQ: false, gH: false };
      else if (step.id === "T02") app.state.taskData = { found: false, wrongPt: null, show19: false };
      else if (step.id === "T04") app.state.taskData = { phase: 1, hIdx: null, vIdx: null, placed: null, ghost: null };
      else if (step.id === "T06") {
        app.state.taskData = { ghost: null, age3Stones: [] };
        if (app.state.ageMode === "age3") {
          app.state.hostWho = "He";
          app.state.hostText = "先放一颗黑棋，再放一颗白棋当好朋友吧！";
        }
      }
      else if (step.id === "T09") app.state.taskData = { picked: null, wrong: null, recountCount: 0, showExt: false, colorFilter: "all" };
      else if (step.id === "S11") app.state.taskData = {};
    },
    onHint(step, app) {
      if (step.id === "T06" && app.state.ageMode === "age3") {
        app.setHostFeedback("先点一个空交叉点放黑棋，再点另一个空点放白棋哦。", "warn", "Wonder");
        return;
      }
      if (step.hint) app.setHostFeedback(step.hint, "warn", "Wonder");
    },
    onDemo(step, app) {
      const d = app.state.taskData;
      stopRecount();
      if (step.id === "S00") {
        d.gQ = true; d.gH = true;
        app.markDone("请多指教！这一盘你拿哪种颜色？下一盘，咱们换一换。");
        app.renderLesson();
      } else if (step.id === "T02") {
        d.found = true; d.wrongPt = null;
        app.markDone("找得真准！正中间这颗星，叫天元。");
        app.renderLesson();
      } else if (step.id === "T04") {
        d.phase = 3; d.hIdx = 4; d.vIdx = 4; d.placed = [4, 4]; d.ghost = null;
        app.markDone("太棒啦！横线和竖线碰头的地方，就叫交叉点！");
        app.renderLesson();
      } else if (step.id === "T06") {
        if (app.state.ageMode === "age3") {
          d.age3Stones = [{ x: 3, y: 4, color: "B" }, { x: 5, y: 4, color: "W" }];
          app.state.age3Pair = d.age3Stones.slice();
          app.markDone("一黑一白，手拉手数到 2！");
        } else {
          app.state.fifthMovePos = [4, 4]; d.ghost = null;
          app.markDone("落得真稳！第五颗黑棋坐到交叉点上啦！");
        }
        app.renderLesson();
      } else if (step.id === "T09") {
        d.picked = 5; d.wrong = null; d.recountCount = 5;
        app.markDone("四，接着数，五！四颗再添一颗，就是五颗！");
        app.renderLesson();
      } else if (step.id === "S04" || step.id === "S05" || step.id === "S08") {
        app.markDone("真棒！我们进入下一个环节！");
        app.renderLesson();
      } else if (step.id === "S11") {
        if (d.items) d.items.forEach((x) => { x.back = true; });
        d.selectedId = null;
        app.markDone("棋子全回家啦！下节课我们继续听尧和丹朱讲《棋子的气》！");
        app.renderLesson();
      }
    },
    renderStep(step, stage, app) {
      if (step.id !== "T09") stopRecount();
      if (step.type === "story") { renderStoryStep(step, stage, app); return; }
      stage.innerHTML = "";
      const d = app.state.taskData;
      const fifth = app.state.fifthMovePos || [4, 4];
      const fiveStones = [...PRESET_4, { x: fifth[0], y: fifth[1], color: "B", last: true }];

      const makeChoices = (opts, onPick) => {
        const g = document.createElement("div");
        g.className = "choice-grid";
        opts.forEach((o) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "choice-btn" + (o.state === "good" ? " selected-good" : o.state === "warn" ? " selected-warn" : "");
          b.textContent = o.label;
          b.addEventListener("click", () => onPick(o.value));
          g.appendChild(b);
        });
        return g;
      };

      if (step.id === "S00") {
        const wrap = document.createElement("div");
        wrap.className = "task-layout single-col";
        wrap.innerHTML = `<span class="task-kicker">第 1 课 · 问好选色</span><h2 class="task-title">你好，小棋友！</h2><p style="margin:0;color:var(--soft);font-weight:700;">和好朋友面对面坐好，点一点阿青和小禾，马上看尧和丹朱的故事！</p>`;
        const grid = document.createElement("div");
        grid.className = "greet-grid";
        [["Qing", "我是阿青", "gQ", "你好，我是阿青！请多指教！"], ["He", "我是小禾", "gH", "你好，我是小禾！黑棋先下，我们开始吧！"]].forEach(([who, lbl, flag, line]) => {
          const key = who.toLowerCase();
          const c = document.createElement("button");
          c.type = "button"; c.className = "greet-card" + (d[flag] ? " done" : "");
          c.innerHTML = `<img class="greet-char-img" src="${app.images[who + "_full"]}" alt="${lbl}" /><span class="greet-name">${d[flag] ? "已问好 · " : ""}${lbl}</span>`;
          c.addEventListener("click", () => {
            d[flag] = true;
            if (d.gQ && d.gH) app.markDone("请多指教！这一盘你拿哪种颜色？下一盘，咱们换一换。");
            else app.say(line, key);
            app.renderLesson();
          });
          grid.appendChild(c);
        });
        wrap.appendChild(grid); stage.appendChild(wrap); return;
      }

      if (step.id === "T02") {
        const wrap = document.createElement("div");
        wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        side.innerHTML = `<span class="task-kicker">${d.show19 ? "十九路大棋盘展示" : "黑棋先下 · 九路棋盘找天元"}</span><h2 class="task-title">正中间的天元在哪儿？</h2>`;
        side.appendChild(app.createHostBubble());
        const btnToggle19 = document.createElement("button");
        btnToggle19.type = "button"; btnToggle19.className = "tool-btn";
        btnToggle19.style.alignSelf = "flex-start";
        btnToggle19.textContent = d.show19 ? "切回 9 路练习盘" : "看看 19 路大棋盘";
        btnToggle19.addEventListener("click", () => { d.show19 = !d.show19; app.renderLesson(); });
        side.appendChild(btnToggle19);

        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        renderGoBoard(frame, {
          n: d.show19 ? 19 : 9,
          highlightStar: d.found ? (d.show19 ? [9, 9] : [4, 4]) : null,
          rings: app.state.hintOn && !d.found && !d.show19 ? [{ x: 4, y: 4, text: "?" }] : [],
          ghostPoint: d.show19 ? null : d.wrongPt,
          onTap: d.show19 ? null : (hit) => {
            if (d.found) return;
            if (!hit.onIntersection || hit.dist > 0.44) {
              d.wrongPt = { gx: hit.gx, gy: hit.gy }; app.sound.playSfx("soft_warn");
              app.setHostFeedback("它在旁边呢。从上往下、从左往右，找找最中间的那颗星吧。", "warn", "Wonder", "Qing");
            } else if (hit.ix === 4 && hit.iy === 4) {
              d.found = true; d.wrongPt = null; app.markDone("找得真准！正中间这颗星，叫天元。");
            } else {
              d.wrongPt = { gx: hit.ix, gy: hit.iy }; app.sound.playSfx("soft_warn");
              app.setHostFeedback("它在旁边呢。从上往下、从左往右，找找最中间的那颗星吧。", "warn", "Wonder", "Qing");
            }
            app.renderLesson();
          }
        });
        bs.appendChild(frame);
        wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "T04") {
        const wrap = document.createElement("div"); wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        const phaseTitle = d.placed
          ? "找到啦！这就是交叉点！"
          : d.phase === 1
            ? "第一步：点一条平平的横线"
            : d.phase === 2
              ? "第二步：点一条直直的竖线"
              : "第三步：点两条线碰头的地方！";
        side.innerHTML = `<span class="task-kicker">标准执子与落点 · 第 ${d.placed ? 3 : d.phase}/3 步</span><h2 class="task-title">${phaseTitle}</h2>`;
        side.appendChild(app.createHostBubble());
        const gripWrap = document.createElement("div");
        gripWrap.className = "hold-demo";
        window.XXQY_WIDGETS.renderGripSteps(gripWrap, app, { compact: true, autoPlay: true, initialIdx: 2 });
        side.appendChild(gripWrap);

        const hlLines = [];
        if (d.hIdx !== null) hlLines.push({ type: "h", idx: d.hIdx, color: "#285ce0" });
        if (d.vIdx !== null) hlLines.push({ type: "v", idx: d.vIdx, color: "#e06d3b" });

        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        renderGoBoard(frame, {
          n: 9,
          highlightLines: hlLines,
          stones: d.placed ? [{ x: d.placed[0], y: d.placed[1], color: "B", pop: true }] : [],
          rings: (d.phase === 3 && !d.placed) ? [{ x: d.vIdx, y: d.hIdx, text: app.state.hintOn ? "这" : "" }] : [],
          ghostPoint: d.ghost,
          onTap: (hit) => {
            if (d.placed) return;
            if (d.phase === 1) {
              const ry = Math.round(hit.gy);
              if (ry >= 0 && ry < 9 && Math.abs(hit.gy - ry) <= 0.30) {
                d.hIdx = ry; d.phase = 2; d.ghost = null;
                app.sound.playSfx("chime");
                app.setHostFeedback("平平长长的是横线！第二步，再来点一条直直站立的竖线吧。", "", "Happy", "He");
              } else {
                d.ghost = { gx: hit.gx, gy: hit.gy }; app.sound.playSfx("soft_warn");
                app.setHostFeedback("再贴近一条横着画的线点一点哦！", "warn", "Wonder", "He");
              }
              app.renderLesson(); return;
            }
            if (d.phase === 2) {
              const rx = Math.round(hit.gx);
              if (rx >= 0 && rx < 9 && Math.abs(hit.gx - rx) <= 0.30) {
                d.vIdx = rx; d.phase = 3; d.ghost = null;
                app.sound.playSfx("chime");
                app.setHostFeedback("直直站立的是竖线！最后一步，点一点这两条线碰头的地方！", "", "Happy", "He");
              } else {
                d.ghost = { gx: hit.gx, gy: hit.gy }; app.sound.playSfx("soft_warn");
                app.setHostFeedback("找一条从上到下直直站着的竖线点一点哦！", "warn", "Wonder", "He");
              }
              app.renderLesson(); return;
            }
            if (hit.onIntersection && hit.ix === d.vIdx && hit.iy === d.hIdx && hit.dist <= 0.44) {
              d.placed = [hit.ix, hit.iy]; d.ghost = null;
              app.sound.playSfx("stone");
              app.markDone("太棒啦！横线和竖线碰头的地方，就叫交叉点！");
            } else {
              d.ghost = { gx: hit.gx, gy: hit.gy }; app.sound.playSfx("soft_warn");
              app.setHostFeedback("跟着亮起来的横线和竖线看过去，只点它们俩碰头的那一个点哦。", "warn", "Wonder", "He");
            }
            app.renderLesson();
          }
        });
        bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "S04") {
        window.XXQY_WIDGETS.renderPractice(stage, app, {
          kicker: "第一轮桌上互动（10 分钟）",
          title: "一人一颗，轮流下满四颗棋",
          doneMsg: "真棒！我们进入下一个环节！",
          cards: [
            { line: "先在桌上找一个交叉点试放一颗，请好朋友检查，再送回棋盒。", board: { n: 9, stones: [{ x: 4, y: 4, color: "B" }], rings: [{ x: 4, y: 4 }] } },
            { line: "黑棋先下，白棋跟上，一人一颗轮流下满四颗，小手放回膝盖。", board: { n: 9, stones: PRESET_4.map((s, i) => ({ ...s, badge: String(i + 1) })) } },
            { line: "棋子留在原地不动，用小手指隔空连出两对黑白好朋友吧。", board: { n: 9, stones: PRESET_4.map((s, i) => ({ ...s, ringColor: i < 2 ? "#1fa36b" : "#285ce0" })) } }
          ]
        });
        return;
      }

      if (step.id === "S05") {
        window.XXQY_WIDGETS.renderPractice(stage, app, {
          kicker: "课堂身体游戏（7 分钟）",
          title: "手臂变横线和竖线，找找交叉点",
          doneMsg: "活动得好开心！我们继续吧！",
          cards: [
            { line: "棋子留在原地。把手臂平平打开，再举高，两条线在哪里碰头呀？", image: "Pose_roll" },
            { line: "双手举高变竖线。", image: "Pose_up" },
            { line: "两条线碰头的地方就是交叉点！", image: "Pose_far" }
          ]
        });
        return;
      }

      if (step.id === "T06") {
        if (app.state.ageMode === "age3") {
          const stones3 = d.age3Stones || [];
          const wrap = document.createElement("div"); wrap.className = "task-layout";
          const side = document.createElement("div"); side.className = "task-side";
          side.innerHTML = `<span class="task-kicker">3岁起步互动游戏</span><h2 class="task-title">一黑一白手拉手！</h2>`;
          side.appendChild(app.createHostBubble());
          const bs = document.createElement("div"); bs.className = "board-side";
          const frame = document.createElement("div"); frame.className = "board-frame";
          renderGoBoard(frame, {
            n: 9, stones: stones3,
            onTap: (hit) => {
              if (!hit.onIntersection || stones3.length >= 2) return;
              if (stones3.some((s) => s.x === hit.ix && s.y === hit.iy)) return;
              const c = stones3.length === 0 ? "B" : "W";
              stones3.push({ x: hit.ix, y: hit.iy, color: c, pop: true });
              d.age3Stones = stones3;
              app.sound.playSfx("stone");
              if (stones3.length === 2) {
                app.state.age3Pair = stones3.map((s) => ({ x: s.x, y: s.y, color: s.color }));
                app.markDone("一黑一白，手拉手数到 2！");
              } else {
                app.setHostFeedback("黑棋放好啦，再放一颗白棋当好朋友！", "", "Happy", "He");
              }
              app.renderLesson();
            }
          });
          bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
        }

        const wrap = document.createElement("div"); wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        side.innerHTML = `<span class="task-kicker">原盘续下 · 接第五手</span><h2 class="task-title">亲手放下第五颗黑棋！</h2>`;
        side.appendChild(app.createHostBubble());
        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        const curStones = app.state.fifthMovePos ? fiveStones : PRESET_4;
        renderGoBoard(frame, {
          n: 9, stones: curStones,
          rings: app.state.hintOn && !app.state.fifthMovePos ? [{ x: 4, y: 4, text: "5" }] : [],
          ghostPoint: d.ghost,
          onTap: (hit) => {
            if (!hit.onIntersection || hit.dist > 0.42) {
              d.ghost = { gx: hit.gx, gy: hit.gy }; app.sound.playSfx("soft_warn");
              app.setHostFeedback("差一点点，要让两条线都碰到它，对准交叉点再点一次吧。", "warn", "Wonder", "He");
              app.renderLesson(); return;
            }
            if (PRESET_4.some((s) => s.x === hit.ix && s.y === hit.iy)) {
              app.sound.playSfx("soft_warn");
              app.setHostFeedback("这里已经有朋友坐着啦，咱们找一个空空的交叉点吧。", "warn", "Wonder", "Qing"); return;
            }
            app.state.fifthMovePos = [hit.ix, hit.iy]; d.ghost = null;
            app.sound.playSfx("stone");
            app.markDone("落得真稳！第五颗黑棋坐到交叉点上啦！");
            app.renderLesson();
          }
        });
        bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "S08") {
        window.XXQY_WIDGETS.renderPractice(stage, app, {
          kicker: "第二轮桌上游戏（10 分钟）",
          title: "清盘换颜色，再下五手棋",
          doneMsg: "换色对弈完成啦，去数一数棋盘上的棋子吧！",
          cards: [
            { line: "回到桌上的四颗棋，接上第五颗；然后清盘换颜色，再轮流下五颗吧！", board: { n: 9, stones: [...PRESET_4, { x: fifth[0], y: fifth[1], color: "B", badge: "5" }] } },
            { line: "清空棋盘，交换黑白棋盒。", board: { n: 9, stones: [] } },
            { line: "刚换白棋的小朋友说一说：下一手轮到谁？", board: { n: 9, stones: [...PRESET_4, { x: fifth[0], y: fifth[1], color: "B", last: true }] } }
          ]
        });
        return;
      }

      if (step.id === "T09") {
        const wrap = document.createElement("div"); wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        side.innerHTML = `<span class="task-kicker">${d.showExt ? "扩展训练 · 分颜色相加" : "数数融合 · 接着数"}</span><h2 class="task-title">${d.showExt ? "3 颗黑棋 + 2 颗白棋，总和是几颗？" : "四颗再添一颗，一共有几颗？"}</h2>`;
        side.appendChild(app.createHostBubble());
        side.appendChild(makeChoices([
          { label: "4 颗", value: 4, state: d.wrong === 4 ? "warn" : "" },
          { label: "5 颗", value: 5, state: d.picked === 5 ? "good" : "" },
          { label: "6 颗", value: 6, state: d.wrong === 6 ? "warn" : "" }
        ], (v) => {
          if (v === 5) {
            d.picked = 5; d.wrong = null; d.recountCount = 1;
            app.markDone("四，接着数，五！四颗再添一颗，就是五颗！");
            stopRecount();
            recountTimer = setInterval(() => {
              if (app.state.stepId !== "T09" || d.recountCount >= 5) { stopRecount(); return; }
              d.recountCount += 1;
              app.renderLesson();
            }, 520);
          } else {
            d.wrong = v; app.sound.playSfx("soft_warn");
            app.setHostFeedback("前边已经有四颗啦，再添上这一颗，四的后边是几呢？再试一试。", "warn", "Wonder", "He");
          }
          app.renderLesson();
        }));

        // 本课唯一数学扩展训练（默认收起，老师按需点开选讲）
        const extWrap = document.createElement("div");
        extWrap.className = "math-ext-wrap";
        const tabRow = document.createElement("div");
        tabRow.className = "math-ext-tabs";

        const bExt = document.createElement("button");
        bExt.type = "button";
        bExt.className = "math-tab-btn ext-btn" + (d.showExt ? " active" : "");
        bExt.textContent = d.showExt ? "收起扩展训练" : "扩展训练：分颜色相加（3黑 + 2白 = 5）";
        bExt.addEventListener("click", () => {
          stopRecount();
          d.showExt = !d.showExt;
          if (d.showExt) {
            d.colorFilter = "all";
            d.recountCount = 5;
            app.sound.playSfx("chime");
            app.setHostFeedback("按颜色相加看看：三颗黑棋加两颗白棋，总和也是五颗棋子！", "", "Happy", "Qing");
          }
          app.renderLesson();
        });
        tabRow.appendChild(bExt);
        extWrap.appendChild(tabRow);

        if (d.showExt) {
          const card = document.createElement("div");
          card.className = "color-math-card";
          const mkGroupBtn = (cls, stonesArr, numTxt, subTxt, filterKey, onSpeak) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `cm-group ${cls}` + (d.colorFilter === filterKey || d.colorFilter === "all" ? " focused" : "");
            const icons = stonesArr.map((c) => `<img class="cm-stone-ic" src="${app.images[c === "B" ? "stoneBlack" : "stoneWhite"]}" alt="" />`).join("");
            btn.innerHTML = `<div class="cm-stones">${icons}</div><span class="cm-num">${numTxt}</span><span class="cm-sub">${subTxt}</span>`;
            btn.addEventListener("click", () => {
              d.colorFilter = filterKey;
              app.sound.playSfx("stone");
              onSpeak();
              app.renderLesson();
            });
            return btn;
          };
          const gB = mkGroupBtn("cm-black", ["B", "B", "B"], "3 颗黑棋", "点我单看黑棋", "B", () => app.say("一、二、三，盘上有三颗黑棋。", "qing"));
          const opPlus = document.createElement("span"); opPlus.className = "cm-op"; opPlus.textContent = "+";
          const gW = mkGroupBtn("cm-white", ["W", "W"], "2 颗白棋", "点我单看白棋", "W", () => app.say("一、二，盘上有两颗白棋。", "he"));
          const opEq = document.createElement("span"); opEq.className = "cm-op"; opEq.textContent = "=";
          const gSum = mkGroupBtn("cm-sum", ["B", "B", "B", "W", "W"], "5 颗棋子（总和）", "3 + 2 = 5（合起来）", "all", () => app.say("三颗黑棋加两颗白棋，总和是五颗棋子！", "qing"));
          card.append(gB, opPlus, gW, opEq, gSum);
          extWrap.appendChild(card);
        }
        side.appendChild(extWrap);

        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        let bSeq = 0, wSeq = 0;
        const boardStones = fiveStones.map((s, i) => {
          if (d.showExt) {
            if (s.color === "B") {
              bSeq += 1;
              const show = d.colorFilter === "all" || d.colorFilter === "B";
              return { ...s, last: !show && s.last, ringColor: show ? "#1fa36b" : undefined, badge: show ? `黑${bSeq}` : undefined };
            } else {
              wSeq += 1;
              const show = d.colorFilter === "all" || d.colorFilter === "W";
              return { ...s, last: false, ringColor: show ? "#285ce0" : undefined, badge: show ? `白${wSeq}` : undefined };
            }
          }
          const showOrd = d.picked === 5 && i < d.recountCount;
          return {
            ...s,
            last: !showOrd && s.last,
            ringColor: showOrd ? "#1fa36b" : undefined,
            badge: showOrd ? String(i + 1) : undefined
          };
        });
        renderGoBoard(frame, { n: 9, stones: boardStones });
        bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "S11") {
        window.XXQY_WIDGETS.renderCleanup(stage, app, {
          doneMsg: "棋子全回家啦！下节课我们继续听尧和丹朱讲《棋子的气》！"
        });
      }
    }
  };
})();
