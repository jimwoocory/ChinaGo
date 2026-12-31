/* 小小棋友会 · 时间轴驱动的 16:9 故事动画播放器（真实视频镜头 + 保留呼吸停顿 + 清晰程序棋盘教学图） */
(function () {
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  const VIDEO_POOL = {};
  const BLOB_URL_CACHE = {};

  function ensureVideoDomContainer() {
    if (typeof document === "undefined" || !document.body) return null;
    let box = document.getElementById("xxqyVideoPool");
    if (!box) {
      box = document.createElement("div");
      box.id = "xxqyVideoPool";
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = "position:fixed;left:2px;bottom:2px;width:4px;height:4px;opacity:0.002;pointer-events:none;overflow:hidden;z-index:0;";
      document.body.appendChild(box);
    }
    return box;
  }

  function resolveVideoSrc(vid) {
    if (BLOB_URL_CACHE[vid]) return BLOB_URL_CACHE[vid];
    const inlineMap = (typeof window !== "undefined" && window.XXQY_VIDEOS) || null;
    const b64 = inlineMap && inlineMap[vid];
    if (b64 && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      try {
        const raw = b64.indexOf(",") >= 0 ? b64.split(",")[1] : b64;
        const bin = atob(raw);
        const len = bin.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
        const blobUrl = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
        BLOB_URL_CACHE[vid] = blobUrl;
        try { delete inlineMap[vid]; } catch (e) {}
        return blobUrl;
      } catch (e) {}
    }
    return `video/${vid}.mp4`;
  }

  function getOrCreateVideo(vid, onReady) {
    if (!vid) return null;
    let el = VIDEO_POOL[vid];
    if (!el) {
      el = document.createElement("video");
      el.muted = true;
      el.playsInline = true;
      el.setAttribute("playsinline", "");
      el.setAttribute("webkit-playsinline", "");
      el.preload = "auto";
      el.style.cssText = "width:4px;height:4px;display:block;";
      el._hasFrame = false;
      el._pendingSeek = 0.08;
      const domBox = ensureVideoDomContainer();
      if (domBox) domBox.appendChild(el);
      el.src = resolveVideoSrc(vid);
      el._listeners = new Set();
      const notify = () => {
        if (el.readyState >= 2 && el.videoWidth > 0) {
          el._hasFrame = true;
        }
        el._listeners.forEach((fn) => {
          try { fn(); } catch (e) {}
        });
      };
      el.addEventListener("loadedmetadata", () => {
        if (el._pendingSeek !== null && isFinite(el._pendingSeek)) {
          const t = Math.max(0.08, Math.min(Math.max(0.08, (el.duration || 60) - 0.05), el._pendingSeek));
          el._pendingSeek = null;
          try { el.currentTime = t; } catch (e) {}
        }
        notify();
      });
      if (typeof el.requestVideoFrameCallback === "function") {
        const onVfc = () => { el._hasFrame = true; notify(); };
        el.requestVideoFrameCallback(onVfc);
      }
      el.addEventListener("loadeddata", notify);
      el.addEventListener("canplay", notify);
      el.addEventListener("seeked", notify);
      try { el.load(); } catch (e) {}
      VIDEO_POOL[vid] = el;
    }
    if (typeof onReady === "function") {
      el._listeners.add(onReady);
    }
    return el;
  }

  class StoryPlayer {
    constructor(canvas, imageMap, sound) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.images = {};
      this.videos = {};
      this.sound = sound;
      this.playing = false;
      this.time = 0;
      this.duration = 60;
      this.script = null;
      this.lastTs = 0;
      this.raf = null;
      this.activeCueIdx = -1;
      this.activeVideoId = null;
      this.onTimeUpdate = null;
      this.onCaption = null;
      this.onEnd = null;
      this._onVideoFrame = () => {
        if (this.script && !this.playing) this.draw();
      };
      this.loadImages(imageMap || {});
    }

    loadImages(map) {
      Object.keys(map).forEach((k) => {
        const im = new Image();
        im.onload = () => {
          if (this.script && !this.playing) this.draw();
        };
        im.src = map[k];
        this.images[k] = im;
      });
    }

    ensureVideos(script) {
      if (!script || !script.keyframes) return;
      script.keyframes.forEach((kf) => {
        if (kf.video && !this.videos[kf.video]) {
          this.videos[kf.video] = getOrCreateVideo(kf.video, this._onVideoFrame);
        }
      });
    }

    /* 保留原版句间呼吸停顿：若实际配音比原槽位长，顺延后续时间但绝不压平停顿 */
    retimeScript(script) {
      if (!script) return null;
      const durMap = window.XXQY_VOICE_DUR || {};
      const origCues = script.cues || [];
      if (!origCues.length) return script;

      const origEnd = script.duration || origCues[origCues.length - 1].end;
      const tailPad = Math.max(0.8, origEnd - origCues[origCues.length - 1].end);

      const oldPts = [0];
      const newPts = [0];
      let cursor = 0;
      const newCues = origCues.map((c, idx) => {
        const origPause = idx === 0
          ? Math.max(0, c.start)
          : Math.max(0.35, c.start - origCues[idx - 1].end);
        const origDur = Math.max(0.5, c.end - c.start);
        const audioDur = c.nativeAudio ? (c.nativeDur || origDur) : (durMap[c.text] || 0);
        const finalDur = c.nativeAudio
          ? Math.max(origDur, audioDur)
          : Math.max(origDur, audioDur > 0 ? audioDur + 0.35 : origDur);
        const start = cursor + origPause;
        const end = start + finalDur;
        cursor = end;
        if (c.start > oldPts[oldPts.length - 1]) {
          oldPts.push(c.start);
          newPts.push(start);
        }
        oldPts.push(c.end);
        newPts.push(end);
        return { ...c, start, end, origPause };
      });
      const newTotal = cursor + tailPad;
      if (origEnd > oldPts[oldPts.length - 1]) {
        oldPts.push(origEnd);
        newPts.push(newTotal);
      }

      function mapTime(t) {
        if (t <= oldPts[0]) return newPts[0];
        for (let i = 1; i < oldPts.length; i++) {
          if (t <= oldPts[i]) {
            const span = Math.max(0.0001, oldPts[i] - oldPts[i - 1]);
            const frac = (t - oldPts[i - 1]) / span;
            return newPts[i - 1] + frac * (newPts[i] - newPts[i - 1]);
          }
        }
        return newPts[newPts.length - 1];
      }

      const newKfs = (script.keyframes || []).map((k) => ({ ...k, t: mapTime(k.t) }));
      // 计算连续同一视频镜头的起始时间，避免句首对齐关键帧把同一镜头重头播放
      let runVid = null;
      let runStart = 0;
      newKfs.forEach((k) => {
        if (k.video) {
          if (k.video !== runVid || k.videoRestart) {
            runVid = k.video;
            runStart = k.t;
          }
          k._videoRunStart = runStart;
        } else {
          runVid = null;
        }
      });

      return {
        ...script,
        duration: newTotal,
        cues: newCues,
        keyframes: newKfs
      };
    }

    pauseAllVideos(exceptId) {
      Object.keys(this.videos).forEach((vid) => {
        if (vid !== exceptId) {
          const el = this.videos[vid];
          if (el) {
            el.muted = true;
            if (!el.paused) {
              try { el.pause(); } catch (e) {}
            }
          }
        }
      });
    }

    getActiveCue() {
      const cues = (this.script && this.script.cues) || [];
      for (let i = 0; i < cues.length; i++) {
        if (this.time >= cues[i].start && this.time < cues[i].end) return cues[i];
      }
      return null;
    }

    applyVideoAudioState(el) {
      if (!el) return;
      const globalMuted = !!(this.sound && this.sound.muted);
      if (!this.playing || globalMuted || el._autoplayMutedFallback) {
        el.muted = true;
        return;
      }
      el.muted = false;
      el.removeAttribute("muted");
      const cue = this.getActiveCue();
      if (cue && cue.nativeAudio) {
        el.volume = 1.0;
      } else {
        const speaking = !!(this.sound && this.sound.isSpeaking());
        el.volume = speaking ? 0.48 : 0.85;
      }
    }

    syncAudioState() {
      if (this.activeVideoId && this.videos[this.activeVideoId]) {
        this.applyVideoAudioState(this.videos[this.activeVideoId]);
      }
    }

    primeVideosForGesture() {
      Object.keys(this.videos).forEach((vid) => {
        const el = this.videos[vid];
        if (el) el._autoplayMutedFallback = false;
      });
    }

    unlockAndUnmute() {
      this.primeVideosForGesture();
      if (this.playing) {
        this.syncCueAudio(true);
        this.syncVideoTime(false);
      }
    }

    replayCurrentCue() {
      const cue = this.getActiveCue();
      if (cue) {
        this.seek(cue.start + 0.02);
        if (!this.playing) this.play();
      } else if (this.sound) {
        this.sound.replayCurrent();
      }
    }

    loadScript(script) {
      this.stop();
      this.script = this.retimeScript(script);
      this.ensureVideos(this.script);
      this.time = 0;
      this.duration = this.script ? (this.script.duration || 60) : 60;
      this.activeCueIdx = -1;
      this.syncVideoTime(true);
      this.draw();
    }

    getActiveKeyframe() {
      if (!this.script || !this.script.keyframes || !this.script.keyframes.length) return null;
      const kfs = this.script.keyframes;
      let k0 = kfs[0], k1 = kfs[0];
      for (let i = 0; i < kfs.length; i++) {
        if (kfs[i].t <= this.time) k0 = kfs[i];
        if (kfs[i].t >= this.time) { k1 = kfs[i]; break; }
      }
      if (this.time >= kfs[kfs.length - 1].t) k0 = k1 = kfs[kfs.length - 1];
      return { k0, k1 };
    }

    syncVideoTime(forceSeek) {
      const pair = this.getActiveKeyframe();
      const k0 = pair ? pair.k0 : null;
      const vid = k0 && k0.video ? k0.video : null;
      if (!vid) {
        this.activeVideoId = null;
        this.pauseAllVideos(null);
        return null;
      }
      this.pauseAllVideos(vid);
      const el = this.videos[vid] || getOrCreateVideo(vid, this._onVideoFrame);
      this.videos[vid] = el;
      if (el.preload !== "auto") el.preload = "auto";
      // Pre-warm the single next upcoming video clip
      if (this.script && this.script.keyframes) {
        const nextKf = this.script.keyframes.find((k) => k.t > this.time && k.video && k.video !== vid);
        if (nextKf && this.videos[nextKf.video] && this.videos[nextKf.video].preload !== "auto") {
          this.videos[nextKf.video].preload = "auto";
        }
      }
      const segStart = k0._videoRunStart !== undefined ? k0._videoRunStart : k0.t;
      const elapsed = Math.max(0, this.time - segStart);
      const dur = (el.duration && isFinite(el.duration) && el.duration > 0) ? el.duration : 60;
      const maxT = Math.max(0, dur - 0.05);
      const targetT = Math.max(this.playing ? 0 : 0.08, Math.min(maxT, elapsed));
      const atEnd = dur < 59 && elapsed >= maxT;

      const switched = this.activeVideoId !== vid;
      this.activeVideoId = vid;

      if (this.playing) {
        if (atEnd) {
          el.muted = true;
          if (!el.paused) { try { el.pause(); } catch (e) {} }
          if (el.readyState >= 1 && Math.abs(el.currentTime - maxT) > 0.08) {
            try { el.currentTime = maxT; } catch (e) {}
          }
        } else {
          this.applyVideoAudioState(el);
          if (el.readyState >= 1) {
            el._pendingSeek = null;
            if (forceSeek || switched || Math.abs(el.currentTime - targetT) > 0.35) {
              try { el.currentTime = targetT; } catch (e) {}
            }
          } else {
            el._pendingSeek = targetT;
          }
          if (el.paused) {
            const p = el.play();
            if (p && typeof p.catch === "function") {
              p.catch(() => {
                if (!el.muted) {
                  el._autoplayMutedFallback = true;
                  el.muted = true;
                  const p2 = el.play();
                  if (p2 && typeof p2.catch === "function") p2.catch(() => {});
                  if (this.sound && typeof this.sound.onAutoplayBlocked === "function") {
                    this.sound.onAutoplayBlocked();
                  }
                }
              });
            }
          }
        }
      } else {
        el.muted = true;
        if (!el.paused) { try { el.pause(); } catch (e) {} }
        if (el.readyState >= 1) {
          el._pendingSeek = null;
          if (forceSeek || switched || Math.abs(el.currentTime - targetT) > 0.06) {
            try { el.currentTime = targetT; } catch (e) {}
          }
        } else {
          el._pendingSeek = targetT;
        }
      }
      return el;
    }

    play() {
      if (!this.script || this.playing) return;
      this.playing = true;
      this.primeVideosForGesture();
      this.lastTs = performance.now();
      this.syncCueAudio(true);
      this.syncVideoTime(true);
      const tick = (ts) => {
        if (!this.playing) return;
        const dt = Math.min(0.1, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        this.time += dt;
        if (this.time >= this.duration) {
          this.time = this.duration;
          this.syncVideoTime(false);
          this.draw();
          this.stop();
          if (typeof this.onTimeUpdate === "function") this.onTimeUpdate(this.time, this.duration);
          if (typeof this.onEnd === "function") this.onEnd();
          return;
        }
        this.syncCueAudio(false);
        this.syncVideoTime(false);
        this.draw();
        if (typeof this.onTimeUpdate === "function") this.onTimeUpdate(this.time, this.duration);
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }

    pause() {
      this.playing = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = null;
      this.pauseAllVideos(null);
      if (this.sound) this.sound.stopAll();
    }

    stop() { this.pause(); }

    seek(sec) {
      this.time = Math.max(0, Math.min(this.duration, sec));
      this.activeCueIdx = -1;
      this.syncCueAudio(this.playing);
      this.syncVideoTime(true);
      this.draw();
      if (typeof this.onTimeUpdate === "function") this.onTimeUpdate(this.time, this.duration);
    }

    async seekAsync(sec) {
      this.seek(sec);
      const pair = this.getActiveKeyframe();
      const vid = pair && pair.k0 && pair.k0.video;
      if (!vid) return;
      const el = this.videos[vid];
      if (!el) return;
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          el.removeEventListener("seeked", finish);
          el.removeEventListener("canplay", finish);
          this.syncVideoTime(true);
          this.draw();
          resolve();
        };
        if (el.readyState >= 2 && !el.seeking) {
          this.draw();
          resolve();
          return;
        }
        el.addEventListener("seeked", finish);
        el.addEventListener("canplay", finish);
        setTimeout(finish, 1200);
      });
    }

    syncCueAudio(force) {
      const cues = (this.script && this.script.cues) || [];
      let found = -1;
      for (let i = 0; i < cues.length; i++) {
        if (this.time >= cues[i].start && this.time < cues[i].end) { found = i; break; }
      }
      if (found !== this.activeCueIdx || force) {
        this.activeCueIdx = found;
        const cue = found >= 0 ? cues[found] : null;
        if (typeof this.onCaption === "function") this.onCaption(cue ? cue.text : "");
        if (this.playing && cue) {
          if (cue.nativeAudio) {
            if (this.sound) this.sound.stopAll();
          } else if (cue.text && this.sound) {
            this.sound.playText(cue.text);
          }
        }
      }
    }

    drawBoardOverlay(ctx, W, H, b) {
      const n = b.n || 5;
      const size = H * 0.68;
      const pad = n >= 9 ? 34 : 42;
      const gridSize = size - pad * 2;
      const step = gridSize / (n - 1);
      const bx = (W - size) / 2;
      const by = (H - size) / 2 - 4;
      const ox = bx + pad;
      const oy = by + pad;
      const stoneR = step * 0.42;

      ctx.save();
      ctx.fillStyle = "rgba(56, 38, 16, 0.28)";
      ctx.beginPath();
      ctx.roundRect(bx + 6, by + 10, size, size, 24);
      ctx.fill();

      const gWood = ctx.createLinearGradient(bx, by, bx + size, by + size);
      gWood.addColorStop(0, "#f3d59c");
      gWood.addColorStop(0.55, "#e5be7e");
      gWood.addColorStop(1, "#d6a964");
      ctx.fillStyle = gWood;
      ctx.strokeStyle = "#b07d3f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(bx, by, size, size, 24);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#4c351e";
      ctx.lineWidth = n >= 9 ? 2.6 : 4;
      ctx.lineCap = "round";
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + i * step);
        ctx.lineTo(ox + gridSize, oy + i * step);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox + i * step, oy);
        ctx.lineTo(ox + i * step, oy + gridSize);
        ctx.stroke();
      }

      // 高亮横竖线（逐步画线教学）
      (b.drawLines || []).forEach((ln) => {
        ctx.save();
        ctx.strokeStyle = ln.color || (ln.type === "v" ? "#e06d3b" : "#285ce0");
        ctx.lineWidth = n >= 9 ? 8 : 10;
        ctx.lineCap = "round";
        const prog = ln.prog !== undefined ? Math.max(0, Math.min(1, ln.prog)) : 1;
        ctx.beginPath();
        if (ln.type === "h") {
          const y = oy + ln.idx * step;
          ctx.moveTo(ox, y);
          ctx.lineTo(ox + gridSize * prog, y);
        } else {
          const x = ox + ln.idx * step;
          ctx.moveTo(x, oy);
          ctx.lineTo(x, oy + gridSize * prog);
        }
        ctx.stroke();
        ctx.restore();
      });

      const stars = n === 9
        ? [[2,2],[6,2],[4,4],[2,6],[6,6]]
        : [[2,2]];
      ctx.fillStyle = "#3c2816";
      stars.forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(ox + sx * step, oy + sy * step, n >= 9 ? 4.5 : 5.5, 0, Math.PI * 2);
        ctx.fill();
      });

      (b.libs || []).forEach((lb) => {
        const fx = ox + lb.from[0] * step;
        const fy = oy + lb.from[1] * step;
        const tx = ox + lb.to[0] * step;
        const ty = oy + lb.to[1] * step;
        const isJade = lb.color === "jade";
        ctx.strokeStyle = isJade ? "#21a36b" : "#f5a623";
        ctx.lineWidth = n >= 9 ? 6 : 8;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        const r = Math.max(12, Math.min(23, step * 0.25));
        ctx.fillStyle = isJade ? "rgba(54,201,137,0.3)" : "rgba(255,210,87,0.34)";
        ctx.beginPath(); ctx.arc(tx, ty, r + 5, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = isJade ? "#36c989" : "#ffd257";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        if (lb.label !== undefined && lb.label !== "") {
          ctx.fillStyle = isJade ? "#ffffff" : "#5e3800";
          ctx.font = `900 ${Math.round(r * 1.15)}px "Microsoft YaHei", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(lb.label), tx, ty + 1);
        }
      });

      (b.rings || []).forEach((rg) => {
        const rx = ox + rg.x * step;
        const ry = oy + rg.y * step;
        const r = stoneR * 1.12;
        const danger = !!rg.danger;
        ctx.save();
        ctx.fillStyle = danger ? "rgba(217,78,78,0.18)" : "rgba(40,92,224,0.16)";
        ctx.strokeStyle = danger ? "#d94e4e" : "#285ce0";
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        if (rg.text) {
          ctx.fillStyle = danger ? "#b42f2f" : "#1e48b8";
          ctx.font = `900 ${Math.max(18, Math.round(stoneR * 0.92))}px "Microsoft YaHei", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(rg.text), rx, ry + 1);
        }
        ctx.restore();
      });

      (b.stones || []).forEach((st) => {
        const cx = ox + st.x * step;
        const cy = oy + st.y * step;
        ctx.fillStyle = "rgba(38,24,10,0.28)";
        ctx.beginPath();
        ctx.arc(cx + 2, cy + 4, stoneR, 0, Math.PI * 2);
        ctx.fill();

        const isB = st.c === "B" || st.color === "B";
        const grd = ctx.createRadialGradient(cx - stoneR * 0.3, cy - stoneR * 0.32, stoneR * 0.08, cx, cy, stoneR);
        if (isB) {
          grd.addColorStop(0, "#646973");
          grd.addColorStop(0.42, "#262a31");
          grd.addColorStop(1, "#111419");
        } else {
          grd.addColorStop(0, "#ffffff");
          grd.addColorStop(0.68, "#f3efe6");
          grd.addColorStop(1, "#d5cebf");
        }
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(cx, cy, stoneR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = st.ringColor || (isB ? "#0d0f14" : "#c7c0b1");
        ctx.lineWidth = st.ringColor ? 4.5 : 1.5;
        ctx.stroke();

        if (st.label !== undefined && st.label !== "") {
          ctx.fillStyle = isB ? "#ffffff" : "#192c4d";
          ctx.font = `900 ${Math.max(16, Math.round(stoneR * 0.85))}px "Microsoft YaHei", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(st.label), cx, cy + 1);
        }
      });

      (b.blocked || []).forEach((bl) => {
        const mx = ox + ((bl.from[0] + bl.to[0]) / 2) * step;
        const my = oy + ((bl.from[1] + bl.to[1]) / 2) * step;
        const r = n >= 9 ? 12 : 15;
        ctx.fillStyle = "#d94e4e";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const d = r * 0.48;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(mx - d, my - d); ctx.lineTo(mx + d, my + d);
        ctx.moveTo(mx + d, my - d); ctx.lineTo(mx - d, my + d);
        ctx.stroke();
      });

      (b.crosses || []).forEach((cr) => {
        const cx = ox + cr.x * step;
        const cy = oy + cr.y * step;
        const r = Math.max(15, stoneR * 0.65);
        ctx.fillStyle = "rgba(217,78,78,0.92)";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const d = r * 0.45;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d);
        ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d);
        ctx.stroke();
      });

      ctx.restore();
    }

    drawImageOverlay(ctx, W, H, imgSpec) {
      const im = this.images[imgSpec.key];
      if (!im || !im.complete || !im.naturalWidth) return;
      const ratio = im.naturalWidth / im.naturalHeight;
      let h = (imgSpec.h || 0.58) * H;
      let w = ratio * h;
      const maxW = W * 0.80;
      if (w > maxW) {
        w = maxW;
        h = w / ratio;
      }
      const cx = (imgSpec.cx ?? 0.5) * W;
      const cy = (imgSpec.cy ?? 0.47) * H;
      const hasLabel = !!imgSpec.label;
      const extraBottom = hasLabel ? 46 : 0;
      const cardTop = cy - (h + extraBottom) / 2 - 14;
      const cardH = h + extraBottom + 28;
      const imgY = cardTop + 14;

      ctx.save();
      ctx.fillStyle = "rgba(255, 253, 247, 0.97)";
      ctx.shadowColor = "rgba(25, 44, 77, 0.18)";
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 8;
      ctx.beginPath();
      ctx.roundRect(cx - w / 2 - 16, cardTop, w + 32, cardH, 26);
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, imgY, w, h, 18);
      ctx.clip();
      ctx.drawImage(im, cx - w / 2, imgY, w, h);
      ctx.restore();

      if (hasLabel) {
        ctx.fillStyle = "#192c4d";
        ctx.font = '800 22px "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(imgSpec.label, cx, imgY + h + 28);
      }
      ctx.restore();
    }

    draw() {
      const ctx = this.ctx;
      const W = 1280, H = 720;
      const pair = this.getActiveKeyframe();
      if (!pair) {
        ctx.fillStyle = "#fff5e4";
        ctx.fillRect(0, 0, W, H);
        return;
      }
      const { k0, k1 } = pair;
      const span = Math.max(0.001, k1.t - k0.t);
      const u = k1.t === k0.t ? 0 : easeInOut(Math.max(0, Math.min(1, (this.time - k0.t) / span)));

      ctx.clearRect(0, 0, W, H);

      // 1. 视频层、全画幅儿童3D执子动画层 或 场景背景层
      const ov = k0.overlay;
      const gripSpec = ov && typeof ov === "object" && ov.grip ? ov.grip : null;
      let drewVideo = false;
      if (gripSpec && window.XXQY_WIDGETS && typeof window.XXQY_WIDGETS.drawGripScene === "function") {
        let prevGripKey = gripSpec.prevKey || null;
        if (!prevGripKey && this.script && this.script.keyframes) {
          const kIdx = this.script.keyframes.indexOf(k0);
          if (kIdx > 0) {
            const pk = this.script.keyframes[kIdx - 1];
            if (pk && pk.overlay && pk.overlay.grip) prevGripKey = pk.overlay.grip.key;
          }
        }
        const segElapsed = Math.max(0, this.time - k0.t);
        const transDur = gripSpec.transDur || 0.78;
        const blend = prevGripKey ? Math.min(1, segElapsed / transDur) : 1;
        window.XXQY_WIDGETS.drawGripScene(ctx, W, H, {
          images: this.images,
          stepKey: gripSpec.key,
          prevKey: prevGripKey,
          blend,
          pulsePhase: this.time * 2.6,
          highlightOn: gripSpec.highlightOn !== false,
          focusPart: gripSpec.focusPart || "all",
          loupeOn: gripSpec.loupeOn !== false,
          tipText: gripSpec.tipText,
          stepBadge: gripSpec.badge,
          zoomDrift: u * 0.024
        });
        drewVideo = true;
      } else if (k0.video) {
        const vel = this.videos[k0.video];
        if (vel && vel.videoWidth > 0 && (vel.readyState >= 2 || vel._hasFrame)) {
          try {
            ctx.drawImage(vel, 0, 0, W, H);
            vel._hasFrame = true;
            drewVideo = true;
          } catch (e) {}
        }
      }
      if (!drewVideo) {
        const bgImg = this.images[k0.bg];
        const cam0 = k0.cam || { zoom: 1, x: 0.5, y: 0.5 };
        const cam1 = k1.cam || cam0;
        const zoom = lerp(cam0.zoom || 1, cam1.zoom || 1, u);
        const cx = lerp(cam0.x ?? 0.5, cam1.x ?? 0.5, u);
        const cy = lerp(cam0.y ?? 0.5, cam1.y ?? 0.5, u);

        if (bgImg && bgImg.complete && bgImg.naturalWidth) {
          const iw = bgImg.naturalWidth, ih = bgImg.naturalHeight;
          const cw = iw / zoom, ch = ih / zoom;
          const sx = Math.max(0, Math.min(iw - cw, (iw - cw) * cx));
          const sy = Math.max(0, Math.min(ih - ch, (ih - ch) * cy));
          ctx.drawImage(bgImg, sx, sy, cw, ch, 0, 0, W, H);
        } else {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#e9f4ff"); g.addColorStop(1, "#fff5de");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        }
      }

      // 2. 清晰程序绘制的教学叠加层（棋盘 / 教学图）
      if (ov === "grid") {
        this.drawBoardOverlay(ctx, W, H, { n: 5 });
      } else if (ov === "liberties") {
        this.drawBoardOverlay(ctx, W, H, {
          n: 5,
          stones: [{ x: 2, y: 2, c: "B" }],
          libs: [
            { from: [2,2], to: [2,1] },
            { from: [2,2], to: [2,3] },
            { from: [2,2], to: [1,2] },
            { from: [2,2], to: [3,2] }
          ]
        });
      } else if (ov && typeof ov === "object") {
        if (ov.board) this.drawBoardOverlay(ctx, W, H, ov.board);
        if (ov.image) this.drawImageOverlay(ctx, W, H, ov.image);
      }

      // 3. 静态表情立绘陪学角标（可选，仅在无视频的教学卡片需要时启用）
      const activeCue = this.activeCueIdx >= 0 && this.script.cues ? this.script.cues[this.activeCueIdx] : null;
      const actors0 = k0.actors || [];
      const actors1 = k1.actors || [];
      const segElapsed = Math.max(0, this.time - k0.t);
      actors0.forEach((a0) => {
        if (!a0.sprite || String(a0.sprite).startsWith("rig:")) return;
        if (a0.appearAt !== undefined && segElapsed < a0.appearAt) return;
        const im = this.images[a0.sprite];
        if (!im || !im.complete || !im.naturalWidth) return;
        const a1 = actors1.find((x) => x.id === a0.id) || a0;
        const x = lerp(a0.x, a1.x, u) * W;
        let y = lerp(a0.y, a1.y, u) * H;
        const h = lerp(a0.h || 0.46, a1.h || a0.h || 0.46, u) * H;
        const isTalking = activeCue && activeCue.who === a0.id;
        const anim = isTalking ? "talk" : (a0.anim || "bob");
        let sy = 1;
        let rot = 0;
        const sx = a0.flip ? -1 : 1;
        if (anim === "bob") {
          y += Math.sin(this.time * 2.2) * 3.5;
          sy = 1 + Math.sin(this.time * 2.2) * 0.012;
        } else if (anim === "hop") {
          y -= Math.abs(Math.sin(this.time * 4.6)) * 12;
        } else if (anim === "tilt") {
          rot = Math.sin(this.time * 2.0) * 0.05;
        } else if (anim === "talk") {
          y += Math.sin(this.time * 4.5) * 3;
          sy = 1 + Math.sin(this.time * 4.5) * 0.015;
        }
        const w = (im.naturalWidth / im.naturalHeight) * h;

        ctx.save();
        ctx.fillStyle = "rgba(42, 34, 24, 0.18)";
        ctx.beginPath();
        ctx.ellipse(x, y - 4, w * 0.30, Math.max(5, h * 0.025), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(sx, sy);
        ctx.drawImage(im, -w / 2, -h, w, h);
        ctx.restore();
      });
    }
  }

  window.XXQY_StoryPlayer = StoryPlayer;
  window.XXQY_VIDEO_POOL = VIDEO_POOL;
})();
