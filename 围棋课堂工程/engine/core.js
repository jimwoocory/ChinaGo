/* 小小棋友会 · 统一课堂应用主框架与启动器协议桥接 */
(function () {
  const BRAND = "棋迹成长中心";
  const BRAND_SUB = "幼儿园围棋互动课堂";
  const AGE_LABELS = {
    age3: "3岁起步",
    k4: "中班",
    k5: "大班"
  };

  function svgIcon(pathD, cls) {
    return `<svg class="${cls || "btn-ic"}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pathD}</svg>`;
  }

  const ICONS = {
    spkOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    spkOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
    more: '<circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    full: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
  };
  window.XXQY_ICONS = ICONS;
  window.XXQY_SVG_ICON = svgIcon;

  function makeBrandLogo(src) {
    if (src) {
      return `<img class="brand-logo" src="${src}" alt="${BRAND}" />`;
    }
    return `<svg class="brand-logo" viewBox="0 0 256 256" aria-hidden="true">
      <rect x="8" y="8" width="240" height="240" rx="56" fill="#e5b870" stroke="#8e5d29" stroke-width="6"/>
      <path d="M74 18v220M182 18v220M18 82h220M18 186h220" fill="none" stroke="#4b3016" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M82 176 Q118 112 172 88" fill="none" stroke="#fff0a6" stroke-width="10" stroke-linecap="round"/>
      <path d="M74 62 C56 62 42 50 40 36 C56 34 70 44 74 62 Z" fill="#27bd78"/>
      <path d="M75 56 C78 38 92 26 108 27 C106 43 93 55 75 56 Z" fill="#27bd78"/>
      <circle cx="74" cy="186" r="35" fill="#1e222a"/>
      <circle cx="182" cy="82" r="35" fill="#fffdf6"/>
    </svg>`;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  class ClassroomApp {
    constructor() {
      this.lesson = window.XXQY_LESSON;
      this.images = window.XXQY_IMAGES || {};
      this.voiceMap = window.XXQY_VOICE || {};
      this.steps = window.LESSON_STEPS || [];
      this.sound = new window.XXQY_SoundEngine(this.voiceMap);
      this.records = window.XXQY_RECORDS;

      this.state = {
        view: "home", // "home" | "lesson" | "freeboard" | "records"
        ageMode: this.records.getAgePref(),
        stepId: this.steps[0] ? this.steps[0].id : "S00",
        subtitlesOn: true,
        taskDone: false,
        hintOn: false,
        hostMood: "base",
        hostWho: "Qing",
        hostText: "",
        hostTone: "", // "" | "good" | "warn"
        timerSec: 300,
        timerRunning: false,
        taskData: {},
        secondWhitePos: null // 第二课跨关保留白棋
      };

      this.storyPlayer = null;
      this.timerIv = null;
      this.hintTimer = null;
      this.freeView = null;
      this.host = this.resolveHostBridge();
      if (this.host && typeof this.host.setNativeHeader === "function") {
        this.host.setNativeHeader(true);
      }
      this.root = document.getElementById("appShell");

      this.sound.onAutoplayBlocked = () => this.showAutoplayBar();
      this.hookVoiceSpeakingClass();
      this.buildFrame();
      this.exposeLauncherBridge();
      this.render();
    }

    getStepsForAge() {
      const list = this.steps.filter((s) => !s.ages || s.ages.includes(this.state.ageMode));
      return list.length ? list : this.steps;
    }

    getStepDef(id) {
      return this.steps.find((s) => s.id === (id || this.state.stepId)) || this.steps[0];
    }

    // 兼容一体机启动器协议 window.__GO_V2__
    exposeLauncherBridge() {
      window.__GO_V2__ = {
        setAgeMode: (age) => this.setAgeMode(age),
        goToStep: (stepId) => this.goToStep(stepId),
        audio: {
          unlock: () => this.sound.unlock(),
          stopAll: () => {
            this.sound.stopAll();
            if (this.storyPlayer) this.storyPlayer.stop();
          }
        },
        state: this.state
      };
    }

    resolveHostBridge() {
      try {
        if (window.parent && window.parent !== window && window.parent.__QIJI_HOST__) {
          return window.parent.__QIJI_HOST__;
        }
      } catch (e) {}
      return null;
    }

    buildFrame() {
      this.root.innerHTML = "";
      this.topNav = document.createElement("header");
      this.topNav.className = "top-nav";

      this.homeView = document.createElement("main");
      this.homeView.className = "view-wrap home-view";

      this.freeWrap = document.createElement("main");
      this.freeWrap.className = "view-wrap free-view";

      this.recWrap = document.createElement("main");
      this.recWrap.className = "view-wrap";

      this.lessonView = document.createElement("div");
      this.lessonView.id = "lessonView";

      this.root.append(this.topNav, this.homeView, this.freeWrap, this.recWrap, this.lessonView);
    }

    toast(msg) {
      const old = document.querySelector(".toast");
      if (old) old.remove();
      const t = document.createElement("div");
      t.className = "toast";
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2200);
    }

    setAgeMode(age) {
      if (!["age3", "k4", "k5"].includes(age)) return;
      this.state.ageMode = age;
      this.records.setAgePref(age);
      const valid = this.getStepsForAge();
      if (!valid.some((s) => s.id === this.state.stepId)) {
        this.state.stepId = valid[0].id;
        this.initStep(this.state.stepId);
      }
      this.render();
    }

    toggleFullscreen() {
      if (this.host && typeof this.host.toggleFullscreen === "function") {
        this.host.toggleFullscreen();
        return;
      }
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    toggleOrient() {
      document.body.classList.toggle("forced-landscape");
      this.toast(document.body.classList.contains("forced-landscape") ? "已切换为横屏满屏" : "已恢复竖屏");
      this.render();
    }

    clearHintTimer() {
      if (this.hintTimer) { clearTimeout(this.hintTimer); this.hintTimer = null; }
    }

    hookVoiceSpeakingClass() {
      const syncSpeak = () => {
        const speaking = !!(this.sound && this.sound.voiceEl && !this.sound.voiceEl.paused && !this.sound.voiceEl.ended);
        document.querySelectorAll(".host-avatar").forEach((img) => {
          img.classList.toggle("speaking", speaking);
        });
      };
      if (this.sound && this.sound.voiceEl) {
        ["play", "playing", "pause", "ended", "emptied"].forEach((ev) => {
          this.sound.voiceEl.addEventListener(ev, syncSpeak);
        });
      }
    }

    getHostAvatarSrc() {
      const who = this.state.hostWho === "He" ? "He" : "Qing";
      const mood = this.state.hostMood || "base";
      return this.images[`${who}_${mood}`] || this.images[`${who}_base`] || "";
    }

    getHostMoodClass() {
      const mood = this.state.hostMood || "base";
      if (mood === "Happy" || mood === "Giggle") return "mood-happy";
      if (mood === "Wonder") return "mood-wonder";
      return "mood-base";
    }

    goView(v) {
      this.clearHintTimer();
      if (document.body) document.body.dataset.heldStone = "";
      if (this.storyPlayer) this.storyPlayer.stop();
      this.sound.stopAll();
      if (this.state.view === "freeboard" && v !== "freeboard" && this.freeWrap) {
        this.freeWrap.innerHTML = "";
      }
      this.state.view = v;
      this.render();
    }

    goToStep(stepId) {
      this.clearHintTimer();
      this.sound.unlock();
      if (this.storyPlayer) this.storyPlayer.stop();
      if (this.state.view === "freeboard" && this.freeWrap) {
        this.freeWrap.innerHTML = "";
      }
      const valid = this.getStepsForAge();
      let target = valid.find((s) => s.id === stepId);
      if (!target && stepId) {
        const raw = this.steps.find((s) => s.id === stepId);
        if (raw) {
          target = valid.find((s) => s.phase === raw.phase) || valid.find((s) => s.phase >= raw.phase);
        }
      }
      target = target || valid[0];
      this.state.view = "lesson";
      this.state.stepId = target.id;
      this.initStep(target.id);
      this.render();
    }

    say(text, who) {
      if (!text) return;
      if (who) this.state.hostWho = who.toLowerCase() === "he" ? "He" : who.toLowerCase() === "qing" ? "Qing" : this.state.hostWho;
      this.sound.playText(text);
    }

    initStep(stepId) {
      const step = this.getStepDef(stepId);
      this.clearHintTimer();
      if (document.body) document.body.dataset.heldStone = "";
      this.state.taskDone = false;
      this.state.hintOn = false;
      this.state.taskData = {};
      this.state.hostMood = "base";
      this.state.hostTone = "";
      this.state.hostWho = step.host || "Qing";
      this.state.hostText = step.prompt || "";
      this.state.timerSec = (step.timerMin || 3) * 60;
      this.stopTimer();

      if (this.lesson && typeof this.lesson.initStep === "function") {
        this.lesson.initStep(step, this);
      }
      if (step.type !== "story" && this.state.hostText) {
        this.sound.playText(this.state.hostText);
      }
      // 15 秒无操作自动提示一次（每步仅触发一次）
      if (step.type === "task" && step.hint) {
        const myStep = step.id;
        this.hintTimer = setTimeout(() => {
          this.hintTimer = null;
          if (this.state.view === "lesson" && this.state.stepId === myStep && !this.state.taskDone && !this.state.hintOn) {
            this.state.hintOn = true;
            this.setHostFeedback(step.hint, "warn", "Wonder");
          }
        }, 15000);
      }
    }

    setHostFeedback(text, tone, mood, who) {
      this.state.hostText = text;
      this.state.hostTone = tone || "";
      this.state.hostMood = mood || (tone === "good" ? "Happy" : tone === "warn" ? "Wonder" : "base");
      if (who) this.state.hostWho = who;
      this.refreshHostUI(true);
      if (text) this.sound.playText(text);
    }

    refreshHostUI(triggerReaction) {
      const av = document.querySelector(".host-avatar");
      if (av) {
        const nextSrc = this.getHostAvatarSrc();
        if (nextSrc && av.getAttribute("src") !== nextSrc) av.src = nextSrc;
        av.alt = this.state.hostWho === "He" ? "小禾" : "阿青";
        av.classList.remove("mood-base", "mood-happy", "mood-wonder", "react-pop");
        av.classList.add(this.getHostMoodClass());
        if (triggerReaction) {
          void av.offsetWidth;
          av.classList.add("react-pop");
        }
      }
      const bt = document.querySelector(".bubble-text");
      if (bt) {
        bt.textContent = this.state.hostText;
        bt.className = "bubble-text" + (this.state.hostTone ? " " + this.state.hostTone : "");
      }
      const nextBtn = document.getElementById("btnNextStep");
      if (nextBtn) {
        nextBtn.classList.toggle("ready", this.state.taskDone);
        nextBtn.textContent = this.state.taskDone ? "下一步 ›" : "老师跳过 ›";
      }
    }

    markDone(msg) {
      this.clearHintTimer();
      this.state.taskDone = true;
      this.records.markStepDone(this.lesson.id, this.state.stepId);
      if (msg) {
        this.setHostFeedback(msg, "good", "Giggle");
      } else {
        this.refreshHostUI(true);
      }
      this.sound.playSfx("good");
      const valid = this.getStepsForAge();
      if (valid[valid.length - 1].id === this.state.stepId) {
        this.records.markLessonFinished(this.lesson.id);
      }
    }

    showAutoplayBar() {
      const stage = document.querySelector(".stage-card");
      if (!stage || stage.querySelector(".audio-unlock-bar")) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "audio-unlock-bar";
      b.innerHTML = `${svgIcon(ICONS.spkOn)}<span>点击开启声音</span>`;
      b.addEventListener("click", () => {
        this.sound.unlock();
        b.remove();
        if (this.storyPlayer && this.storyPlayer.playing) {
          this.storyPlayer.unlockAndUnmute();
        } else {
          this.sound.replayCurrent();
        }
      });
      stage.appendChild(b);
    }

    stopTimer() {
      this.state.timerRunning = false;
      if (this.timerIv) { clearInterval(this.timerIv); this.timerIv = null; }
    }

    toggleTimer() {
      if (this.state.timerRunning) {
        this.stopTimer();
      } else {
        this.state.timerRunning = true;
        this.timerIv = setInterval(() => {
        if (this.state.timerSec > 0) this.state.timerSec -= 1;
        else this.stopTimer();
        const el = document.getElementById("clsTimerBtn");
        if (el) el.innerHTML = `${svgIcon(this.state.timerRunning ? ICONS.pause : ICONS.play)}<span>${fmtTime(this.state.timerSec)}</span>`;
      }, 1000);
    }
    const el = document.getElementById("clsTimerBtn");
    if (el) el.innerHTML = `${svgIcon(this.state.timerRunning ? ICONS.pause : ICONS.play)}<span>${fmtTime(this.state.timerSec)}</span>`;
    }

    goPrev() {
      const valid = this.getStepsForAge();
      const idx = valid.findIndex((s) => s.id === this.state.stepId);
      if (idx > 0) this.goToStep(valid[idx - 1].id);
    }

    goNext(skipConfirmed) {
      const valid = this.getStepsForAge();
      const idx = valid.findIndex((s) => s.id === this.state.stepId);
      const step = valid[idx];
      const nextStep = idx < valid.length - 1 ? valid[idx + 1] : null;
      const needsConfirm = !this.state.taskDone && !skipConfirmed && step.type !== "story" && step.type !== "practice";
      if (needsConfirm) {
        window.XXQY_UI_MODALS.openConfirmSkip(nextStep ? nextStep.title : "", () => {
          this.records.markStepSkipped(this.lesson.id, step.id);
          if (nextStep) this.goToStep(nextStep.id);
          else { this.records.markLessonFinished(this.lesson.id); this.goView("records"); }
        });
        return;
      }
      if (nextStep) this.goToStep(nextStep.id);
      else {
        this.records.markLessonFinished(this.lesson.id);
        this.toast("恭喜完成本节课！");
        this.goView("records");
      }
    }

    render() {
      const v = this.state.view;
      this.topNav.hidden = (v === "lesson");
      this.homeView.hidden = (v !== "home");
      this.freeWrap.hidden = (v !== "freeboard");
      this.recWrap.hidden = (v !== "records");
      this.lessonView.hidden = (v !== "lesson");

      if (v !== "lesson") this.renderTopNav();
      if (v === "home") this.renderHome();
      else if (v === "freeboard") {
        if (!this.freeView) this.freeView = new window.XXQY_FreeBoardView(this.freeWrap, this.sound);
        this.freeView.render();
      } else if (v === "records") this.renderRecords();
      else if (v === "lesson") this.renderLesson();
    }

    renderTopNav() {
      this.topNav.innerHTML = "";
      const leftWrap = document.createElement("div");
      leftWrap.className = "nav-left";

      if (this.host && typeof this.host.returnToHall === "function") {
        const backBtn = document.createElement("button");
        backBtn.type = "button";
        backBtn.className = "host-back-btn";
        backBtn.textContent = "‹ 选课大厅";
        backBtn.addEventListener("click", () => this.host.returnToHall());
        leftWrap.appendChild(backBtn);
      }

      const brand = document.createElement("button");
      brand.type = "button";
      brand.className = "brand-btn";
      brand.innerHTML = makeBrandLogo(this.images.brand_logo) +
        `<span class="brand-text"><span class="brand-name">${BRAND}</span><span class="brand-sep" aria-hidden="true"></span><span class="brand-sub">${BRAND_SUB}</span></span>`;
      brand.addEventListener("click", () => this.goView("home"));
      leftWrap.appendChild(brand);

      const tabs = document.createElement("nav");
      tabs.className = "nav-tabs";
      tabs.setAttribute("aria-label", "主导航");
      [
        ["home", "今日课堂"],
        ["freeboard", "自由棋盘"],
        ["records", "上课记录"]
      ].forEach(([k, lbl]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nav-tab" + (this.state.view === k ? " active" : "");
        b.textContent = lbl;
        b.addEventListener("click", () => this.goView(k));
        tabs.appendChild(b);
      });

      const right = document.createElement("div");
      right.className = "nav-right";

      if (this.host && typeof this.host.openGoBoard === "function") {
        const boardBtn = document.createElement("button");
        boardBtn.type = "button";
        boardBtn.className = "host-board-btn";
        boardBtn.textContent = "教学挂盘";
        boardBtn.addEventListener("click", () => this.host.openGoBoard());
        right.appendChild(boardBtn);
      }

      const ageBtn = document.createElement("button");
      ageBtn.type = "button";
      ageBtn.className = "age-chip-btn";
      ageBtn.textContent = `${AGE_LABELS[this.state.ageMode]} ▾`;
      ageBtn.addEventListener("click", () => {
        const order = ["age3", "k4", "k5"];
        this.setAgeMode(order[(order.indexOf(this.state.ageMode) + 1) % order.length]);
      });

      const fsBtn = document.createElement("button");
      fsBtn.type = "button";
      fsBtn.className = "icon-circle-btn";
      fsBtn.setAttribute("aria-label", "切换全屏");
      fsBtn.innerHTML = svgIcon(ICONS.full);
      fsBtn.addEventListener("click", () => this.toggleFullscreen());

      right.append(ageBtn, fsBtn);
      this.topNav.append(leftWrap, tabs, right);
    }

    renderHome() {
      const L = this.lesson;
      this.homeView.innerHTML = "";

      const hero = document.createElement("section");
      hero.className = "hero-card";

      const left = document.createElement("div");
      left.className = "hero-left";
      left.innerHTML = `
        <div class="hero-meta">
          <span class="pill-badge">${L.badge}</span>
          <span class="pill-time">${svgIcon(ICONS.clock)}${L.durationText || "45 分钟"}</span>
        </div>
        <h1 class="hero-title">${L.heroTitleHtml || L.title}</h1>
        <p class="hero-sub">${L.subtitle || ""}</p>
      `;

      const ageRow = document.createElement("div");
      ageRow.className = "hero-age-row";
      [["age3", "3岁起步"], ["k4", "中班"], ["k5", "大班"]].forEach(([k, lbl]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "age-pill" + (this.state.ageMode === k ? " active" : "");
        b.textContent = lbl;
        b.addEventListener("click", () => { this.sound.unlock(); this.setAgeMode(k); });
        ageRow.appendChild(b);
      });
      left.appendChild(ageRow);

      const acts = document.createElement("div");
      acts.className = "hero-actions";
      const bStart = document.createElement("button");
      bStart.type = "button"; bStart.className = "btn-primary";
      bStart.innerHTML = `${svgIcon(ICONS.play)}<span>开始上课</span>`;
      bStart.addEventListener("click", () => this.goToStep(this.getStepsForAge()[0].id));

      const bPrep = document.createElement("button");
      bPrep.type = "button"; bPrep.className = "btn-secondary"; bPrep.textContent = "备课";
      bPrep.addEventListener("click", () => window.XXQY_UI_MODALS.openTeacherTip(this.getStepDef(this.getStepsForAge()[0].id)));

      const bDir = document.createElement("button");
      bDir.type = "button"; bDir.className = "btn-text"; bDir.textContent = "互动目录 ›";
      bDir.addEventListener("click", () => {
        const rec = this.records.getLessonRec(L.id);
        window.XXQY_UI_MODALS.openDirectory(this.getStepsForAge(), this.state.stepId, new Set(rec.doneSteps), (id) => this.goToStep(id));
      });
      acts.append(bStart, bPrep, bDir);
      left.appendChild(acts);

      const art = document.createElement("div");
      art.className = "hero-art";
      const heroImg = document.createElement("img");
      heroImg.src = this.images[L.heroImage || "welcome"] || "";
      heroImg.alt = L.title;
      art.appendChild(heroImg);

      hero.append(left, art);
      this.homeView.appendChild(hero);

      // 课堂流程分组卡片
      const flowSec = document.createElement("section");
      flowSec.className = "flow-section";
      flowSec.innerHTML = `<div class="flow-head"><h2>课堂流程</h2><span class="flow-hint">点击环节，直接进入</span></div>`;
      const grid = document.createElement("div");
      grid.className = "flow-grid";
      (L.phases || []).forEach((ph) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "flow-card";
        card.innerHTML = `
          <img src="${this.images[ph.icon] || ""}" alt="" />
          <span class="fc-title">${ph.title}</span>
          <span class="fc-time">${ph.time}</span>
        `;
        card.addEventListener("click", () => this.goToStep(ph.startStepId));
        grid.appendChild(card);
      });
      flowSec.appendChild(grid);
      this.homeView.appendChild(flowSec);
    }

    renderRecords() {
      const L = this.lesson;
      const rec = this.records.getLessonRec(L.id);
      const valid = this.getStepsForAge();
      this.recWrap.innerHTML = "";

      const card = document.createElement("div");
      card.className = "record-card";
      card.innerHTML = `
        <h2 style="margin:0 0 8px;">上课记录</h2>
        <p style="margin:0 0 16px;color:var(--soft);font-weight:600;">${AGE_LABELS[this.state.ageMode]} · 记录只保存在当前浏览器中</p>
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
          <span class="pill-badge">已完成环节：${rec.doneSteps.length} / ${valid.length}</span>
          <span class="pill-badge" style="background:${rec.skippedSteps.length ? "var(--orange-soft)" : "var(--green-soft)"};color:${rec.skippedSteps.length ? "#98400c" : "#116240"}">跳过待补记：${rec.skippedSteps.length}</span>
        </div>
      `;

      if (rec.skippedSteps.length) {
        const skipBox = document.createElement("div");
        skipBox.className = "teacher-block";
        skipBox.innerHTML = `<div class="tb-lbl">待补记的环节（点击可回去补做）</div>`;
        const row = document.createElement("div");
        row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;";
        rec.skippedSteps.forEach((sid) => {
          const st = this.steps.find((x) => x.id === sid);
          const b = document.createElement("button");
          b.type = "button"; b.className = "tool-btn";
          b.textContent = st ? st.title : sid;
          b.addEventListener("click", () => this.goToStep(sid));
          row.appendChild(b);
        });
        skipBox.appendChild(row);
        card.appendChild(skipBox);
      }

      const noteLbl = document.createElement("div");
      noteLbl.style.cssText = "font-size:15px;font-weight:800;margin:14px 0 8px;";
      noteLbl.textContent = "课后备注（留到下次备课查看）";
      const ta = document.createElement("textarea");
      ta.className = "note-textarea";
      ta.placeholder = "例如：今天孩子们在找天元时特别兴奋，下次再巩固一下交叉点……";
      ta.value = rec.note || "";
      const bSave = document.createElement("button");
      bSave.type = "button"; bSave.className = "btn-primary"; bSave.style.marginTop = "12px"; bSave.style.minHeight = "52px";
      bSave.textContent = "保存备注";
      bSave.addEventListener("click", () => {
        this.records.setNote(L.id, ta.value);
        this.toast("备注已保存在本机浏览器");
      });

      card.append(noteLbl, ta, bSave);
      this.recWrap.appendChild(card);
    }

    renderLesson() {
      const valid = this.getStepsForAge();
      const stepIdx = Math.max(0, valid.findIndex((s) => s.id === this.state.stepId));
      const step = valid[stepIdx];
      const rec = this.records.getLessonRec(this.lesson.id);
      const doneSet = new Set(rec.doneSteps);

      this.lessonView.innerHTML = "";

      // ===== 顶栏 =====
      const top = document.createElement("header");
      top.className = "cls-top";

      const tl = document.createElement("div");
      tl.className = "cls-top-l";
      if (this.host && typeof this.host.returnToHall === "function") {
        const bHall = document.createElement("button");
        bHall.type = "button"; bHall.className = "host-back-btn";
        bHall.textContent = "‹ 选课大厅";
        bHall.addEventListener("click", () => this.host.returnToHall());
        tl.appendChild(bHall);
      }
      const bHome = document.createElement("button");
      bHome.type = "button"; bHome.className = "cls-home-btn";
      bHome.textContent = this.host ? "本课首页" : "‹ 首页";
      bHome.addEventListener("click", () => this.goView("home"));

      const bDrop = document.createElement("button");
      bDrop.type = "button"; bDrop.className = "cls-step-drop";
      bDrop.textContent = `${step.shortTitle || step.title} ▾`;
      bDrop.addEventListener("click", () => {
        window.XXQY_UI_MODALS.openDirectory(valid, step.id, doneSet, (id) => this.goToStep(id));
      });
      tl.append(bHome, bDrop);

      const pills = document.createElement("div");
      pills.className = "phase-pills";
      (this.lesson.phases || []).forEach((ph, i) => {
        const p = document.createElement("button");
        p.type = "button";
        const isActive = step.phase === (i + 1);
        p.className = "phase-pill" + (isActive ? " active" : "");
        p.textContent = isActive ? `${i + 1} ${ph.title}` : `${i + 1}`;
        p.addEventListener("click", () => this.goToStep(ph.startStepId));
        pills.appendChild(p);
      });

      const tr = document.createElement("div");
      tr.className = "cls-top-r";

      if (this.host && typeof this.host.openGoBoard === "function") {
        const bBoard = document.createElement("button");
        bBoard.type = "button"; bBoard.className = "host-board-btn";
        bBoard.textContent = "教学挂盘";
        bBoard.addEventListener("click", () => this.host.openGoBoard());
        tr.appendChild(bBoard);
      }

      const bMute = document.createElement("button");
      bMute.type = "button"; bMute.className = "icon-circle-btn";
      bMute.setAttribute("aria-label", this.sound.muted ? "开启声音" : "静音");
      bMute.innerHTML = svgIcon(this.sound.muted ? ICONS.spkOff : ICONS.spkOn);
      bMute.addEventListener("click", () => {
        this.sound.setMuted(!this.sound.muted);
        if (this.storyPlayer) this.storyPlayer.syncAudioState();
        bMute.innerHTML = svgIcon(this.sound.muted ? ICONS.spkOff : ICONS.spkOn);
      });

      const bTimer = document.createElement("button");
      bTimer.type = "button"; bTimer.id = "clsTimerBtn"; bTimer.className = "timer-btn";
      bTimer.innerHTML = `${svgIcon(this.state.timerRunning ? ICONS.pause : ICONS.play)}<span>${fmtTime(this.state.timerSec)}</span>`;
      bTimer.addEventListener("click", () => this.toggleTimer());

      const isNarrow = window.innerWidth <= 700 || document.body.classList.contains("forced-landscape");
      if (isNarrow) {
        const bRot = document.createElement("button");
        bRot.type = "button"; bRot.className = "orient-btn"; bRot.id = "btnOrientToggle";
        bRot.innerHTML = `${svgIcon(ICONS.rotate)}<span>${document.body.classList.contains("forced-landscape") ? "竖屏" : "横屏满屏"}</span>`;
        bRot.addEventListener("click", () => this.toggleOrient());
        tr.appendChild(bRot);
      }

      const bFs = document.createElement("button");
      bFs.type = "button"; bFs.className = "icon-circle-btn"; bFs.setAttribute("aria-label", "全屏");
      bFs.innerHTML = svgIcon(ICONS.full);
      bFs.addEventListener("click", () => this.toggleFullscreen());

      tr.append(bMute, bTimer, bFs);
      top.append(tl, pills, tr);

      // ===== 舞台主体 =====
      const stageWrap = document.createElement("div");
      stageWrap.className = "cls-stage-wrap";
      const stageCard = document.createElement("div");
      stageCard.className = "stage-card";

      if (this.lesson && typeof this.lesson.renderStep === "function") {
        this.lesson.renderStep(step, stageCard, this);
      }
      stageWrap.appendChild(stageCard);

      // ===== 底栏 =====
      const bot = document.createElement("footer");
      bot.className = "cls-bottom";

      const bl = document.createElement("div");
      bl.className = "cls-tools-l";

      const toolDefs = [
        { label: "目录", icon: ICONS.list, onClick: () => window.XXQY_UI_MODALS.openDirectory(valid, step.id, doneSet, (id) => this.goToStep(id)) },
        { label: "带课提示", icon: ICONS.bulb, onClick: () => window.XXQY_UI_MODALS.openTeacherTip(step) }
      ];
      if (step.type !== "story") {
        if (step.hint) {
          toolDefs.push({ label: "提示", cls: "hide-short", active: this.state.hintOn, onClick: () => {
            this.state.hintOn = !this.state.hintOn;
            if (this.state.hintOn && step.hint) {
              this.setHostFeedback(step.hint, "warn", "Wonder");
            } else if (typeof this.lesson.onHint === "function") {
              this.lesson.onHint(step, this);
            }
            this.renderLesson();
          }});
        }
        toolDefs.push({ label: "示范一步", cls: "hide-short", onClick: () => {
          if (typeof this.lesson.onDemo === "function") this.lesson.onDemo(step, this);
        }});
      }
      toolDefs.push({ label: "重做", cls: "hide-short", onClick: () => {
        this.initStep(step.id);
        this.renderLesson();
      }});
      if (step.type === "story") {
        toolDefs.push({ label: this.state.subtitlesOn ? "字幕:开" : "字幕:关", cls: "hide-short", active: this.state.subtitlesOn, onClick: () => {
          this.state.subtitlesOn = !this.state.subtitlesOn;
          this.renderLesson();
        }});
      }

      toolDefs.forEach((td) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tool-btn desktop-tool" + (td.cls ? " " + td.cls : "") + (td.active ? " active" : "");
        b.innerHTML = (td.icon ? svgIcon(td.icon) : "") + `<span>${td.label}</span>`;
        b.addEventListener("click", td.onClick);
        bl.appendChild(b);
      });

      const bMore = document.createElement("button");
      bMore.type = "button"; bMore.className = "tool-btn mobile-more-btn";
      bMore.setAttribute("aria-label", "更多工具");
      bMore.innerHTML = `${svgIcon(ICONS.more)}<span>工具</span>`;
      bMore.addEventListener("click", () => {
        window.XXQY_UI_MODALS.openMobileToolSheet([
          ...toolDefs,
          { label: "重听本句", onClick: () => {
            if (step.type === "story" && this.storyPlayer) this.storyPlayer.replayCurrentCue();
            else this.sound.replayCurrent();
          } },
          { label: document.body.classList.contains("forced-landscape") ? "切回竖屏" : "横屏满屏", onClick: () => this.toggleOrient() }
        ]);
      });
      bl.appendChild(bMore);

      const br = document.createElement("div");
      br.className = "cls-tools-r";
      const bPrev = document.createElement("button");
      bPrev.type = "button"; bPrev.className = "tool-btn";
      bPrev.textContent = "‹ 上一步";
      bPrev.disabled = stepIdx === 0;
      bPrev.addEventListener("click", () => this.goPrev());

      const bNext = document.createElement("button");
      bNext.type = "button"; bNext.id = "btnNextStep";
      bNext.className = "next-btn" + (this.state.taskDone ? " ready" : "");
      bNext.textContent = this.state.taskDone ? "下一步 ›" : "老师跳过 ›";
      bNext.addEventListener("click", () => this.goNext(false));
      br.append(bPrev, bNext);

      bot.append(bl, br);
      this.lessonView.append(top, stageWrap, bot);
    }

    // 工具方法：生成主持人表情头像（平常/开心/偷笑/疑惑）+ 自然呼吸轻跳 + 气泡组件
    createHostBubble() {
      const wrap = document.createElement("div");
      wrap.className = "host-bubble";
      const av = document.createElement("img");
      const speaking = !!(this.sound && this.sound.voiceEl && !this.sound.voiceEl.paused && !this.sound.voiceEl.ended);
      av.className = "host-avatar " + this.getHostMoodClass() + (speaking ? " speaking" : "");
      av.src = this.getHostAvatarSrc();
      av.alt = this.state.hostWho === "He" ? "小禾" : "阿青";
      const txt = document.createElement("div");
      txt.className = "bubble-text" + (this.state.hostTone ? " " + this.state.hostTone : "");
      txt.textContent = this.state.hostText || "";
      wrap.append(av, txt);
      return wrap;
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.XXQY_APP = new ClassroomApp();
  });
})();
