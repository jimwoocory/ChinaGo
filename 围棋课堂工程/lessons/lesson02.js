/* 小小棋友会 · 第 2 课《棋子的气》60分钟精简互动版（尧与丹朱故事动画引入 + 充裕线下游戏时间 + 可选堵气减法扩展） */
(function () {
  const { renderGoBoard, analyzeStoneLiberties } = window.XXQY_BOARD;

  const PRESET = {
    center: [4, 4],
    edge: [0, 4],
    corner: [0, 0],
    firstWhite: [4, 3],
    demoSecondWhite: [5, 4],
    triad: [
      { id: "s_center", color: "B", x: 4, y: 4, libs: 4, label: "中间" },
      { id: "s_edge",   color: "B", x: 0, y: 4, libs: 3, label: "边上" },
      { id: "s_corner", color: "B", x: 8, y: 0, libs: 2, label: "角上" }
    ]
  };

  // 尧与丹朱 IP 故事动画与课堂示范时间轴
  function makeStoryScript(clipKey, app) {
    const w2 = app.state.secondWhitePos || PRESET.demoSecondWhite;

    if (clipKey === "A") {
      return {
        duration: 96.0,
        cues: [
          { start: 0.80, end: 5.47, who: "narrator", text: "清晨，微风吹过院子里的竹林，竹叶沙沙作响。" },
          { start: 7.50, end: 15.05, who: "danzhu", text: "哇，凉凉的风吹过来，呼吸一口真舒服呀！", nativeAudio: true },
          { start: 15.50, end: 25.05, who: "yao", text: "人要用小鼻子呼吸。那交叉点上的棋子，靠什么呼吸呢？", nativeAudio: true },
          { start: 25.50, end: 33.05, who: "danzhu", text: "咦？小石子又没有鼻子，它怎么透风呀？", nativeAudio: true },
          { start: 33.50, end: 39.39, who: "yao", text: "顺着横线和竖线，紧挨着它的空点，就像透风的小窗户。" },
          { start: 42.50, end: 48.60, who: "narrator", text: "顺着线紧挨着棋子的空交叉点，就叫棋子的【气】！" },
          { start: 52.00, end: 57.19, who: "danzhu", text: "上、下、左、右，一共四口气！" },
          { start: 61.50, end: 65.28, who: "danzhu", text: "爸爸，那斜角空着的地方，算不算它的气呀？" },
          { start: 69.00, end: 74.02, who: "yao", text: "斜角没有线直接连着它，风吹不过去，不算它的气哦。" },
          { start: 79.50, end: 84.88, who: "narrator", text: "只有顺着横竖线紧挨着的空点，才是棋子的气。" },
          { start: 87.50, end: 92.33, who: "narrator", text: "瞧这颗黑棋，它的气藏在哪儿呢？快来帮它点一点吧！" }
        ],
        keyframes: [
          { t: 0, video: "L2-V01", bg: "scene_bamboo" },
          { t: 0.80, video: "L2-V01", bg: "scene_bamboo" },
          { t: 7.50, video: "L2-V02", bg: "scene_bamboo" },
          { t: 15.50, video: "L2-V03", bg: "scene_bamboo" },
          { t: 25.50, video: "L2-V04", bg: "scene_bamboo" },
          { t: 33.50, bg: "scene_earth_top", overlay: { board: {
            n: 5,
            drawLines: [{ type: "h", idx: 2, color: "#285ce0" }, { type: "v", idx: 2, color: "#e06d3b" }],
            stones: [{ x: 2, y: 2, c: "B" }]
          } } },
          { t: 42.50, bg: "scene_earth_top", overlay: { board: {
            n: 5,
            stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1] }, { from: [2,2], to: [2,3] },
              { from: [2,2], to: [1,2] }, { from: [2,2], to: [3,2] }
            ]
          } } },
          { t: 52.00, bg: "scene_earth_top", overlay: { board: {
            n: 5,
            stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ]
          } } },
          { t: 61.50, bg: "scene_earth_top", overlay: { board: {
            n: 5,
            stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ],
            rings: [{ x: 3, y: 1, text: "?" }, { x: 3, y: 3, text: "?" }]
          } } },
          { t: 69.00, bg: "scene_earth_top", overlay: { board: {
            n: 5,
            stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ],
            crosses: [{ x: 3, y: 1 }, { x: 3, y: 3 }]
          } } },
          { t: 79.50, bg: "scene_earth_top", overlay: { board: {
            n: 5,
            stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ],
            crosses: [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 1, y: 3 }, { x: 3, y: 3 }]
          } } },
          { t: 87.50, video: "L2-V05", bg: "scene_classroom" }
        ]
      };
    }

    if (clipKey === "B") {
      const triadLibs = [];
      PRESET.triad.forEach((it) => {
        analyzeStoneLiberties(it.x, it.y, PRESET.triad, 9).openLibs.forEach((nb) => {
          triadLibs.push({ from: [it.x, it.y], to: [nb.x, nb.y], color: "jade" });
        });
      });
      return {
        duration: 76.0,
        cues: [
          { start: 1.00, end: 5.21, who: "narrator", text: "棋子坐在不同的位置，拥有的气是不一样的哦。" },
          { start: 9.00, end: 15.29, who: "narrator", text: "住在棋盘中间：上、下、左、右，四扇小窗全打开，有 4 口气！" },
          { start: 22.00, end: 27.76, who: "narrator", text: "走到棋盘边上：外面没有线啦，少了一扇窗，变成 3 口气。" },
          { start: 36.00, end: 41.96, who: "narrator", text: "躲进棋盘角落的小拐弯里：只剩两条线连着，只有 2 口气啦！" },
          { start: 50.50, end: 56.22, who: "narrator", text: "小口诀：中间四口气，边上三口气，角上两口气！" },
          { start: 62.50, end: 68.34, who: "narrator", text: "和好朋友一人放一颗棋子，用小手指点着数一数它的气吧！" }
        ],
        keyframes: [
          { t: 0, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B" }] } } },
          { t: 1.00, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B" }] } } },
          { t: 9.00, bg: "scene_earth_top", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ]
          } } },
          { t: 22.00, bg: "scene_earth_top", overlay: { board: {
            n: 5, stones: [{ x: 0, y: 2, c: "B" }],
            libs: [
              { from: [0,2], to: [0,1], label: "1" }, { from: [0,2], to: [0,3], label: "2" },
              { from: [0,2], to: [1,2], label: "3" }
            ]
          } } },
          { t: 36.00, bg: "scene_earth_top", overlay: { board: {
            n: 5, stones: [{ x: 0, y: 0, c: "B" }],
            libs: [
              { from: [0,0], to: [1,0], label: "1" }, { from: [0,0], to: [0,1], label: "2" }
            ]
          } } },
          { t: 50.50, bg: "scene_bamboo", overlay: { board: {
            n: 9,
            stones: PRESET.triad.map((it) => ({ x: it.x, y: it.y, c: "B", label: String(it.libs) })),
            libs: triadLibs
          } } },
          { t: 62.50, video: "L2-V06", bg: "scene_classroom" }
        ]
      };
    }

    if (clipKey === "C") {
      return {
        duration: 56.0,
        cues: [
          { start: 1.00, end: 7.77, who: "narrator", text: "棋盘正中间的黑棋，正开着四扇小窗痛快呼吸呢。" },
          { start: 14.00, end: 19.86, who: "narrator", text: "噔！白棋邻居落在正上方，坐住了上面那口气！" },
          { start: 27.50, end: 32.33, who: "narrator", text: "被对方棋子坐住的地方，风吹不进来，气就变少啦。" },
          { start: 40.50, end: 47.17, who: "narrator", text: "原来有 4 口气，白棋挡住了 1 口。现在黑棋还剩几口气呢？" }
        ],
        keyframes: [
          { t: 0, bg: "scene_bamboo", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ]
          } } },
          { t: 1.00, bg: "scene_bamboo", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ]
          } } },
          { t: 14.00, bg: "scene_bamboo", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }, { x: 2, y: 1, c: "W" }],
            blocked: [{ from: [2,2], to: [2,1] }],
            libs: [
              { from: [2,2], to: [1,2] }, { from: [2,2], to: [3,2] }, { from: [2,2], to: [2,3] }
            ]
          } } },
          { t: 27.50, bg: "scene_bamboo", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }, { x: 2, y: 1, c: "W" }],
            blocked: [{ from: [2,2], to: [2,1] }],
            libs: [
              { from: [2,2], to: [1,2] }, { from: [2,2], to: [3,2] }, { from: [2,2], to: [2,3] }
            ]
          } } },
          { t: 40.50, bg: "scene_bamboo", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }, { x: 2, y: 1, c: "W" }],
            blocked: [{ from: [2,2], to: [2,1] }],
            rings: [{ x: 1, y: 2, text: "?" }, { x: 3, y: 2, text: "?" }, { x: 2, y: 3, text: "?" }]
          } } }
        ]
      };
    }

    // CLIP_D (含 3 岁版)
    if (app.state.ageMode === "age3") {
      return {
        duration: 32.0,
        cues: [
          { start: 1.00, end: 4.58, who: "narrator", text: "顺着线紧挨着棋子的空点，叫什么呀？" },
          { start: 9.50, end: 11.30, who: "narrator", text: "对啦，叫棋子的【气】！" },
          { start: 16.00, end: 23.24, who: "narrator", text: "上、下、左、右，中间有四口气！谢谢好朋友陪我下棋！" }
        ],
        keyframes: [
          { t: 0, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B" }], rings: [{ x: 2, y: 1, text: "?" }] } } },
          { t: 1.00, bg: "scene_earth_top", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B" }], rings: [{ x: 2, y: 1, text: "?" }] } } },
          { t: 9.50, bg: "scene_earth_top", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1] }, { from: [2,2], to: [2,3] },
              { from: [2,2], to: [1,2] }, { from: [2,2], to: [3,2] }
            ]
          } } },
          { t: 16.00, bg: "scene_earth_top", overlay: { board: {
            n: 5, stones: [{ x: 2, y: 2, c: "B" }],
            libs: [
              { from: [2,2], to: [2,1], label: "1" }, { from: [2,2], to: [2,3], label: "2" },
              { from: [2,2], to: [1,2], label: "3" }, { from: [2,2], to: [3,2], label: "4" }
            ]
          } } },
          { t: 20.20, video: "L1-V15", bg: "scene_classroom" }
        ]
      };
    }

    const d1Libs = [];
    PRESET.triad.forEach((it) => {
      analyzeStoneLiberties(it.x, it.y, PRESET.triad, 9).openLibs.forEach((nb) => {
        d1Libs.push({ from: [it.x, it.y], to: [nb.x, nb.y], color: "jade" });
      });
    });
    const d2Stones = [{ x: 4, y: 4, color: "B" }, { x: 4, y: 3, color: "W" }, { x: w2[0], y: w2[1], color: "W" }];
    const d2Open = analyzeStoneLiberties(4, 4, d2Stones, 9).openLibs;
    return {
      duration: 56.0,
      cues: [
        { start: 1.00, end: 7.58, who: "narrator", text: "今天我们发现了棋子呼吸的秘密。顺着线紧挨着的空点，叫什么呀？" },
        { start: 11.00, end: 17.36, who: "narrator", text: "对啦，叫棋子的【气】！中间四口气，边上三口气，角上两口气！" },
        { start: 22.00, end: 28.07, who: "narrator", text: "回看咱们刚才的棋局：黑棋原有 4 口气，白棋挡住了 2 口。" },
        { start: 36.00, end: 40.33, who: "narrator", text: "一、二！黑棋还剩下 2 口亮晶晶的气。" },
        { start: 44.50, end: 50.64, who: "narrator", text: "观察得真仔细！快对好朋友说声：谢谢你陪我下棋！" }
      ],
      keyframes: [
        { t: 0, bg: "scene_bamboo", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B" }], rings: [{ x: 2, y: 1, text: "?" }] } } },
        { t: 1.00, bg: "scene_bamboo", overlay: { board: { n: 5, stones: [{ x: 2, y: 2, c: "B" }], rings: [{ x: 2, y: 1, text: "?" }] } } },
        { t: 11.00, bg: "scene_bamboo", overlay: { board: {
          n: 9,
          stones: PRESET.triad.map((it) => ({ x: it.x, y: it.y, c: "B", label: String(it.libs) })),
          libs: d1Libs
        } } },
        { t: 22.00, bg: "scene_bamboo", overlay: { board: {
          n: 9,
          stones: [
            { x: 4, y: 4, c: "B" },
            { x: 4, y: 3, c: "W" },
            { x: w2[0], y: w2[1], c: "W", ringColor: "#1fa36b" }
          ],
          blocked: [{ from: [4,4], to: [4,3] }, { from: [4,4], to: w2 }]
        } } },
        { t: 36.00, bg: "scene_bamboo", overlay: { board: {
          n: 9,
          stones: [
            { x: 4, y: 4, c: "B" },
            { x: 4, y: 3, c: "W" },
            { x: w2[0], y: w2[1], c: "W", ringColor: "#1fa36b" }
          ],
          blocked: [{ from: [4,4], to: [4,3] }, { from: [4,4], to: w2 }],
          libs: d2Open.map((nb, i) => ({ from: [4,4], to: [nb.x, nb.y], label: String(i + 1) }))
        } } },
        { t: 44.50, video: "L1-V15", bg: "scene_classroom" }
      ]
    };
  }

  function renderStoryStep(step, stage, app) {
    stage.innerHTML = "";
    const wrap = document.createElement("div"); wrap.className = "story-wrap";
    const box = document.createElement("div"); box.className = "story-stage";
    const cvs = document.createElement("canvas"); cvs.width = 1280; cvs.height = 720;
    box.appendChild(cvs);
    const cap = document.createElement("div"); cap.className = "story-caption";
    cap.hidden = !app.state.subtitlesOn; cap.textContent = "点击播放，一起看故事吧！";
    const ctrl = document.createElement("div"); ctrl.className = "story-controls";
    const bPlay = document.createElement("button"); bPlay.type = "button"; bPlay.className = "btn-primary";
    bPlay.style.minHeight = "48px"; bPlay.style.fontSize = "16px"; bPlay.style.padding = "0 18px"; bPlay.textContent = "播放";
    const slider = document.createElement("input"); slider.type = "range"; slider.min = "0"; slider.step = "0.1"; slider.value = "0";
    const timeLbl = document.createElement("span");
    timeLbl.style.cssText = "font-variant-numeric:tabular-nums;font-weight:800;font-size:15px;min-width:92px;text-align:right;color:var(--soft);";
    const script = makeStoryScript(step.clipKey, app);
    const fmt = (s) => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(Math.floor(s%60)).padStart(2,"0")}`;

    const player = new window.XXQY_StoryPlayer(cvs, app.images, app.sound);
    app.storyPlayer = player;
    player.onCaption = (t) => { if (t) cap.textContent = t; };
    player.onTimeUpdate = (t, d) => { slider.value = String(t); timeLbl.textContent = `${fmt(t)} / ${fmt(d)}`; };
    player.onEnd = () => {
      bPlay.textContent = "重播"; app.markDone();
      if (step.autoNext) setTimeout(() => { if (app.state.stepId === step.id) app.goToStep(step.autoNext); }, 600);
    };
    player.loadScript(script);
    slider.max = String(player.duration);
    timeLbl.textContent = `00:00 / ${fmt(player.duration)}`;

    bPlay.addEventListener("click", () => {
      app.sound.unlock();
      if (player.playing) { player.pause(); bPlay.textContent = "播放"; }
      else { if (player.time >= player.duration) player.seek(0); player.play(); bPlay.textContent = "暂停"; }
    });
    box.style.cursor = "pointer";
    box.addEventListener("click", () => bPlay.click());
    slider.addEventListener("input", () => player.seek(parseFloat(slider.value) || 0));
    ctrl.append(bPlay, slider, timeLbl);
    wrap.append(box, cap, ctrl); stage.appendChild(wrap);
  }

  window.XXQY_LESSON = {
    id: "lesson02",
    number: 2,
    badge: "第一册 · 第 2 课",
    title: "幼儿园围棋第2课《棋子的气》｜棋迹成长中心",
    heroTitleHtml: '棋子的<span class="hl">气</span>',
    subtitle: "听尧和丹朱的竹林故事动画，认识中间四、边上三、角上二与快乐堵气游戏。",
    durationText: "60 分钟",
    heroImage: "welcome",
    phases: [
      { title: "问好与故事", time: "9 分钟", icon: "bell", startStepId: "S00" },
      { title: "认识四口气", time: "4 分钟", icon: "find", startStepId: "T02" },
      { title: "桌上与游戏", time: "20 分钟", icon: "spin", startStepId: "CLIP_B" },
      { title: "堵气关小窗", time: "15 分钟", icon: "board", startStepId: "CLIP_C" },
      { title: "排序与扩展", time: "7 分钟", icon: "star", startStepId: "T09" },
      { title: "复盘与收棋", time: "5 分钟", icon: "award", startStepId: "CLIP_D" }
    ],
    initStep(step, app) {
      app.state.taskData = {
        lit: [], wrong: null, wrongPt: null, picked: null,
        gQ: false, gH: false, order: [],
        age3Stone: null, age3Lit: [],
        showExt: false, libFilter: "all"
      };
      if (step.id === "T06" && app.state.ageMode === "age3") {
        app.state.hostWho = "He";
        app.state.hostText = "先在中间放一颗黑棋，再拍亮它周围的四口气！";
      }
    },
    onHint(step, app) {
      if (step.id === "T06" && app.state.ageMode === "age3") {
        app.setHostFeedback("先在中间放一颗黑棋，再点它上、下、左、右紧挨着的四个点！", "warn", "Wonder");
        return;
      }
      if (step.hint) app.setHostFeedback(step.hint, "warn", "Wonder");
    },
    onDemo(step, app) {
      const d = app.state.taskData;
      if (step.id === "S00") {
        d.gQ = true; d.gH = true;
        app.markDone("请多指教！先用小鼻子吸一口气，呼一口气。今天咱们去看看棋子是怎么呼吸的！");
        app.renderLesson();
      } else if (step.id === "T02") {
        d.lit = [[4,3],[4,5],[3,4],[5,4]].map(([x,y]) => ({x,y})); d.wrongPt = null;
        app.markDone("一、二、三、四！太棒啦，中间的黑棋上下左右一共有四口气！");
        app.renderLesson();
      } else if (step.id === "T06") {
        if (app.state.ageMode === "age3") {
          d.age3Stone = { x: 4, y: 4, color: "B" };
          d.age3Lit = [{ x: 4, y: 3 }, { x: 4, y: 5 }, { x: 3, y: 4 }, { x: 5, y: 4 }];
          app.markDone("一二三四！四扇小气窗全亮啦！");
        } else {
          app.state.secondWhitePos = [5, 4]; d.ghost = null;
          app.markDone("落得真准！这颗白棋又关上了黑棋的一扇小气窗！");
        }
        app.renderLesson();
      } else if (step.id === "T09") {
        d.order = ["s_center", "s_edge", "s_corner"];
        app.markDone("排得真整齐！中间四口气最多，边上三口气第二，角上两口气最少！");
        app.renderLesson();
      } else if (step.id === "T10") {
        d.picked = 2; d.wrong = null;
        app.markDone("算得真棒！四口气去掉被挡住的两口，还剩下两口气！");
        app.renderLesson();
      } else if (step.id === "S04" || step.id === "S05" || step.id === "S08") {
        app.markDone("真棒！我们继续吧！");
        app.renderLesson();
      } else if (step.id === "S11") {
        if (d.items) d.items.forEach((x) => { x.back = true; });
        d.selectedId = null;
        app.markDone("棋子全回家啦！第二课圆满结课！");
        app.renderLesson();
      }
    },
    renderStep(step, stage, app) {
      if (step.type === "story") { renderStoryStep(step, stage, app); return; }
      stage.innerHTML = "";
      const d = app.state.taskData;
      const w2 = app.state.secondWhitePos || PRESET.demoSecondWhite;

      const makeChoices = (opts, onPick) => {
        const g = document.createElement("div"); g.className = "choice-grid";
        opts.forEach((o) => {
          const b = document.createElement("button"); b.type = "button";
          b.className = "choice-btn" + (o.state === "good" ? " selected-good" : o.state === "warn" ? " selected-warn" : "");
          b.textContent = o.label; b.addEventListener("click", () => onPick(o.value));
          g.appendChild(b);
        });
        return g;
      };

      const flashWrong = (x, y) => {
        d.wrongPt = { gx: x, gy: y };
        app.sound.playSfx("soft_warn");
        app.renderLesson();
      };

      if (step.id === "S00") {
        const wrap = document.createElement("div"); wrap.className = "task-layout single-col";
        wrap.innerHTML = `<span class="task-kicker">第 2 课 · 深呼吸问好</span><h2 class="task-title">吸一口气，呼一口气！</h2><p style="margin:0;color:var(--soft);font-weight:700;">点一点阿青和小禾，一起去看尧和丹朱的竹林故事！</p>`;
        const grid = document.createElement("div"); grid.className = "greet-grid";
        [["Qing", "我是阿青", "gQ", "你好呀！我是阿青，今天我们一起学《棋子的气》！"], ["He", "我是小禾", "gH", "我是小禾！棋子也要呼吸，我们快去看看吧！"]].forEach(([who, lbl, flag, line]) => {
          const key = who.toLowerCase();
          const c = document.createElement("button"); c.type = "button";
          c.className = "greet-card" + (d[flag] ? " done" : "");
          c.innerHTML = `<img class="greet-char-img" src="${app.images[who + '_full']}" alt="${lbl}" /><span class="greet-name">${d[flag] ? "已问好 · " : ""}${lbl}</span>`;
          c.addEventListener("click", () => {
            d[flag] = true;
            if (d.gQ && d.gH) app.markDone("请多指教！先用小鼻子吸一口气，呼一口气。今天咱们去看看棋子是怎么呼吸的！");
            else app.say(line, key);
            app.renderLesson();
          });
          grid.appendChild(c);
        });
        wrap.appendChild(grid); stage.appendChild(wrap); return;
      }

      if (step.id === "T02") {
        const wrap = document.createElement("div"); wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        side.innerHTML = `<span class="task-kicker">认识气 · 中间四口气</span><h2 class="task-title">点亮中间黑棋的气（${d.lit.length}/4）</h2>`;
        side.appendChild(app.createHostBubble());
        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        renderGoBoard(frame, {
          n: 9,
          stones: [{ x: 4, y: 4, color: "B" }],
          liberties: d.lit.map((p, i) => ({ from: [4,4], to: [p.x, p.y], label: i + 1 })),
          rings: app.state.hintOn ? [[4,3],[4,5],[3,4],[5,4]].filter(([x,y]) => !d.lit.some(p => p.x===x && p.y===y)).map(([x,y]) => ({x,y})) : [],
          ghostPoint: d.wrongPt,
          onTap: (hit) => {
            if (!hit.onIntersection || (hit.ix === 4 && hit.iy === 4)) return;
            const dx = Math.abs(hit.ix - 4), dy = Math.abs(hit.iy - 4);
            if (dx + dy === 1) {
              if (!d.lit.some((p) => p.x === hit.ix && p.y === hit.iy)) {
                d.lit.push({ x: hit.ix, y: hit.iy }); d.wrongPt = null; app.sound.playSfx("chime");
                if (d.lit.length === 4) app.markDone("一、二、三、四！太棒啦，中间的黑棋上下左右一共有四口气！");
                else app.setHostFeedback("点亮一口气啦！继续找找其他方向紧挨着它的空交叉点吧。", "", "Happy", "Qing");
                app.renderLesson();
              }
            } else if (dx === 1 && dy === 1) {
              app.setHostFeedback("斜角没有线直接连着黑棋，不算它的气哦。要找横线和竖线紧挨着它的点！", "warn", "Wonder", "He");
              flashWrong(hit.ix, hit.iy);
            } else {
              app.setHostFeedback("那里离黑棋太远啦，隔了一格不算气，要找紧紧挨着黑棋的第一格空点哦。", "warn", "Wonder", "He");
              flashWrong(hit.ix, hit.iy);
            }
          }
        });
        bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "S04") {
        window.XXQY_WIDGETS.renderPractice(stage, app, {
          kicker: "第一轮桌上游戏（10 分钟）",
          title: "你放棋子我数气",
          doneMsg: "真棒！我们继续吧！",
          cards: [
            { line: "先在桌上棋盘中间放一颗棋子，用小手指点着数出它的四口气吧。", board: { n: 9, stones: [{ x: 4, y: 4, color: "B" }], liberties: [[4,3],[4,5],[3,4],[5,4]].map(([x,y],i) => ({ from: [4,4], to: [x,y], label: i + 1 })) } },
            { line: "把棋子挪到棋盘边上和角上，和好朋友一起指一指：边上三口气，角上两口气！", board: { n: 9, stones: [{ x: 0, y: 4, color: "B" }], liberties: [[0,3],[0,5],[1,4]].map(([x,y],i) => ({ from: [0,4], to: [x,y], label: i + 1 })) } },
            { line: "你放一颗棋，我来数数气！考考你的好朋友能不能不数斜角、一次数对！", board: { n: 9, stones: [{ x: 0, y: 0, color: "B" }], liberties: [[1,0],[0,1]].map(([x,y],i) => ({ from: [0,0], to: [x,y], label: i + 1 })) } }
          ]
        });
        return;
      }

      if (step.id === "S05") {
        window.XXQY_WIDGETS.renderPractice(stage, app, {
          kicker: "课堂身体游戏（7 分钟）",
          title: "小棋子转风车，前后左右找气",
          doneMsg: "身体活动好啦，我们继续学堵气！",
          cards: [
            { line: "站起来放松一下！向前后左右伸出小手变四口气；要是后背贴着墙，还剩几口气呀？", image: "Pose_roll" },
            { line: "举起双手伸伸腰，数一数自己有几口气！", image: "Pose_up" },
            { line: "如果后背贴着墙，挡住了一边就少一口气！", image: "Pose_far" }
          ]
        });
        return;
      }

      if (step.id === "T06") {
        if (app.state.ageMode === "age3") {
          const wrap = document.createElement("div"); wrap.className = "task-layout";
          const side = document.createElement("div"); side.className = "task-side";
          side.innerHTML = `<span class="task-kicker">3岁起步互动游戏</span><h2 class="task-title">${d.age3Stone ? `拍亮四扇小气窗（${d.age3Lit.length}/4）` : "先在中间放一颗黑棋"}</h2>`;
          side.appendChild(app.createHostBubble());
          const bs = document.createElement("div"); bs.className = "board-side";
          const frame = document.createElement("div"); frame.className = "board-frame";
          renderGoBoard(frame, {
            n: 9,
            stones: d.age3Stone ? [d.age3Stone] : [],
            liberties: d.age3Stone ? d.age3Lit.map((p, i) => ({ from: [d.age3Stone.x, d.age3Stone.y], to: [p.x, p.y], label: i + 1 })) : [],
            rings: !d.age3Stone ? [{ x: 4, y: 4, text: "这" }] : [],
            onTap: (hit) => {
              if (!hit.onIntersection) return;
              if (!d.age3Stone) {
                d.age3Stone = { x: Math.max(1, Math.min(7, hit.ix)), y: Math.max(1, Math.min(7, hit.iy)), color: "B", pop: true };
                app.sound.playSfx("stone"); app.renderLesson(); return;
              }
              if (Math.abs(hit.ix - d.age3Stone.x) + Math.abs(hit.iy - d.age3Stone.y) === 1 && !d.age3Lit.some(p => p.x===hit.ix && p.y===hit.iy)) {
                d.age3Lit.push({ x: hit.ix, y: hit.iy }); app.sound.playSfx("chime");
                if (d.age3Lit.length >= 4) app.markDone("一二三四！四扇小气窗全亮啦！");
                app.renderLesson();
              }
            }
          });
          bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
        }

        const wrap = document.createElement("div"); wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        side.innerHTML = `<span class="task-kicker">亲手堵气</span><h2 class="task-title">放下白棋，再挡住黑棋一口气！</h2>`;
        side.appendChild(app.createHostBubble());
        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        const stones = [{ x: 4, y: 4, color: "B" }, { x: 4, y: 3, color: "W" }];
        const blocked = [{ from: [4,4], to: [4,3] }];
        if (app.state.secondWhitePos) {
          stones.push({ x: app.state.secondWhitePos[0], y: app.state.secondWhitePos[1], color: "W", ringColor: "#1fa36b", pop: true });
          blocked.push({ from: [4,4], to: app.state.secondWhitePos });
        }
        renderGoBoard(frame, {
          n: 9, stones, blocked,
          rings: app.state.hintOn && !app.state.secondWhitePos ? [[3,4],[5,4],[4,5]].map(([x,y]) => ({x,y})) : [],
          ghostPoint: d.ghost,
          onTap: (hit) => {
            if (!hit.onIntersection || hit.dist > 0.38) {
              d.ghost = { gx: hit.gx, gy: hit.gy }; app.sound.playSfx("soft_warn");
              app.setHostFeedback("差一点点，要对准两条线碰头的交叉点稳稳放下白棋哦！", "warn", "Wonder", "He");
              app.renderLesson(); return;
            }
            if ((hit.ix === 4 && hit.iy === 4) || (hit.ix === 4 && hit.iy === 3)) {
              app.sound.playSfx("soft_warn");
              app.setHostFeedback("这里已经有棋子坐着啦，去找黑棋旁边空着的气点吧！", "warn", "Wonder", "Qing"); return;
            }
            if (Math.abs(hit.ix - 4) + Math.abs(hit.iy - 4) !== 1) {
              d.ghost = { gx: hit.ix, gy: hit.iy }; app.sound.playSfx("soft_warn");
              app.setHostFeedback("这里没有紧挨着黑棋，挡不住黑棋的气哦。请点黑棋左边、右边或下面的空点吧！", "warn", "Wonder", "Qing");
              app.renderLesson(); return;
            }
            app.state.secondWhitePos = [hit.ix, hit.iy]; d.ghost = null;
            app.sound.playSfx("stone");
            app.markDone("落得真准！这颗白棋又关上了黑棋的一扇小气窗！");
            app.renderLesson();
          }
        });
        bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "S08") {
        window.XXQY_WIDGETS.renderPractice(stage, app, {
          kicker: "第二轮桌上游戏（10 分钟）",
          title: "关小窗与数余气",
          doneMsg: "练习完成啦，接下来比一比不同位置的气！",
          cards: [
            { line: "回到桌上：一人在中间放黑棋，好朋友放一到两颗白棋去关小窗，数数还剩几口气，再换色玩一次！", board: { n: 9, stones: [{ x: 4, y: 4, color: "B" }, { x: 4, y: 3, color: "W" }], blocked: [{ from: [4,4], to: [4,3] }], liberties: [[3,4],[5,4],[4,5]].map(([x,y],i) => ({ from: [4,4], to: [x,y], label: i + 1 })) } },
            { line: "白棋再挡住一口气，黑棋只剩两口气。", board: { n: 9, stones: [{ x: 4, y: 4, color: "B" }, { x: 4, y: 3, color: "W" }, { x: 5, y: 4, color: "W" }], blocked: [{ from: [4,4], to: [4,3] }, { from: [4,4], to: [5,4] }], liberties: [[3,4],[4,5]].map(([x,y],i) => ({ from: [4,4], to: [x,y], label: i + 1 })) } },
            { line: "清盘交换颜色，轮流当白棋再玩一次！", board: { n: 9, stones: [] } }
          ]
        });
        return;
      }

      if (step.id === "T09") {
        const wrap = document.createElement("div"); wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        side.innerHTML = `<span class="task-kicker">位置与气数 · 递减排序</span><h2 class="task-title">按气从多到少依次点击（${d.order.length}/3）</h2>`;
        side.appendChild(app.createHostBubble());
        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        const libs = [];
        PRESET.triad.forEach((it) => {
          const picked = d.order.includes(it.id);
          analyzeStoneLiberties(it.x, it.y, PRESET.triad, 9).openLibs.forEach((nb) => {
            libs.push({ from: [it.x, it.y], to: [nb.x, nb.y], color: picked ? "jade" : undefined, alpha: picked ? 1 : 0.72, radius: 13 });
          });
        });
        renderGoBoard(frame, {
          n: 9,
          stones: PRESET.triad.map((it) => ({
            x: it.x, y: it.y, color: "B",
            ringColor: d.order.includes(it.id) ? "#1fa36b" : undefined,
            badge: d.order.includes(it.id) ? `${it.libs}气` : undefined
          })),
          liberties: libs,
          onTap: (hit) => {
            if (!hit.onIntersection) return;
            const tapped = PRESET.triad.find((s) => Math.hypot(hit.gx - s.x, hit.gy - s.y) <= 0.7);
            if (!tapped || d.order.includes(tapped.id)) return;
            const need = 4 - d.order.length;
            if (tapped.libs === need) {
              d.order.push(tapped.id); app.sound.playSfx("chime");
              if (d.order.length < 3) app.setHostFeedback("选得对！接着在剩下的棋子里，点一点气更多的那一颗吧！", "", "Happy", "He");
              else app.markDone("排得真整齐！中间四口气最多，边上三口气第二，角上两口气最少！");
              app.renderLesson();
            } else {
              app.sound.playSfx("soft_warn");
              app.setHostFeedback("先数数哪颗棋子亮着的气最多？要按四口气、三口气、两口气的顺序从多到少点哦！", "warn", "Wonder", "He");
              app.renderLesson();
            }
          }
        });
        bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "T10") {
        const stones = [{ x: 4, y: 4, color: "B" }, { x: 4, y: 3, color: "W" }, { x: w2[0], y: w2[1], color: "W" }];
        const open = analyzeStoneLiberties(4, 4, stones, 9).openLibs;
        const orbIcons = (cnt, kind) => Array.from({ length: cnt }, () =>
          `<span class="cm-lib-orb ${kind}">${kind === "blocked" ? "×" : ""}</span>`
        ).join("");

        const wrap = document.createElement("div"); wrap.className = "task-layout";
        const side = document.createElement("div"); side.className = "task-side";
        side.innerHTML = `<span class="task-kicker">${d.showExt ? "扩展训练 · 堵气减法" : "数数余气"}</span><h2 class="task-title">四口气去掉两口，还剩几口？</h2>`;
        side.appendChild(app.createHostBubble());
        side.appendChild(makeChoices([1, 2, 3].map((v) => ({
          label: `${v} 口气`, value: v,
          state: d.picked === v ? "good" : d.wrong === v ? "warn" : ""
        })), (v) => {
          if (v === 2) {
            d.picked = 2; d.wrong = null;
            app.markDone("算得真棒！四口气去掉被挡住的两口，还剩下两口气！");
          } else {
            d.wrong = v; app.sound.playSfx("soft_warn");
            app.setHostFeedback("看盘面上亮着金光的小气点，一、二，一共还剩几口气呢？再选一选吧！", "warn", "Wonder", "Qing");
          }
          app.renderLesson();
        }));

        // 本课唯一数学扩展训练（默认收起，老师按需点开选讲）
        const ext10 = document.createElement("div");
        ext10.className = "math-ext-wrap";
        const tab10 = document.createElement("div");
        tab10.className = "math-ext-tabs";

        const bExt = document.createElement("button");
        bExt.type = "button";
        bExt.className = "math-tab-btn ext-btn" + (d.showExt ? " active" : "");
        bExt.textContent = d.showExt ? "收起扩展训练" : "扩展训练：堵气减法（4口气 − 2口气 = 2余气）";
        bExt.addEventListener("click", () => {
          d.showExt = !d.showExt;
          if (d.showExt) {
            d.libFilter = "all";
            app.sound.playSfx("chime");
            app.setHostFeedback("黑棋原有四口气，去掉白棋堵住的两口，还剩下两口气。", "", "Happy", "Qing");
          }
          app.renderLesson();
        });
        tab10.appendChild(bExt);
        ext10.appendChild(tab10);

        if (d.showExt) {
          const card10 = document.createElement("div");
          card10.className = "color-math-card";
          const mkLibBtn = (cls, iconsHtml, numTxt, subTxt, fKey, onSpeak) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `cm-group ${cls}` + (d.libFilter === fKey || d.libFilter === "all" ? " focused" : "");
            btn.innerHTML = `<div class="cm-stones">${iconsHtml}</div><span class="cm-num">${numTxt}</span><span class="cm-sub">${subTxt}</span>`;
            btn.addEventListener("click", () => {
              d.libFilter = fKey;
              app.sound.playSfx("stone");
              onSpeak();
              app.renderLesson();
            });
            return btn;
          };
          const gAll = mkLibBtn("cm-black", orbIcons(4, "gold"), "原有 4 口气", "点我看全部四向", "all", () => app.say("中间的黑棋本来上下左右有四口气。", "qing"));
          const opMinus = document.createElement("span"); opMinus.className = "cm-op"; opMinus.textContent = "−";
          const gBlk = mkLibBtn("cm-white", orbIcons(2, "blocked"), "堵住 2 口气", "点我看被堵位置", "blocked", () => app.say("上方和旁边的两口气被白棋堵住啦。", "he"));
          const opEq = document.createElement("span"); opEq.className = "cm-op"; opEq.textContent = "=";
          const gRem = mkLibBtn("cm-sum", orbIcons(2, "gold"), "还剩 2 口气（余气）", "4 − 2 = 2", "rem", () => app.say("一、二，黑棋还剩下两口气！", "qing"));
          card10.append(gAll, opMinus, gBlk, opEq, gRem);
          ext10.appendChild(card10);
        }
        side.appendChild(ext10);

        const showBlocked = !d.showExt || d.libFilter === "all" || d.libFilter === "blocked";
        const showRem = !d.showExt || d.libFilter === "all" || d.libFilter === "rem";
        const bs = document.createElement("div"); bs.className = "board-side";
        const frame = document.createElement("div"); frame.className = "board-frame";
        renderGoBoard(frame, {
          n: 9, stones,
          blocked: showBlocked ? [{ from: [4,4], to: [4,3] }, { from: [4,4], to: w2 }] : [],
          liberties: showRem ? open.map((p, i) => ({ from: [4,4], to: [p.x, p.y], label: (d.picked === 2 || d.showExt) ? i + 1 : "" })) : []
        });
        bs.appendChild(frame); wrap.append(side, bs); stage.appendChild(wrap); return;
      }

      if (step.id === "S11") {
        window.XXQY_WIDGETS.renderCleanup(stage, app, {
          doneMsg: "棋子全回家啦！第二课圆满结课！"
        });
      }
    }
  };
})();
