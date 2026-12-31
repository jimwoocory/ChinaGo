/* 小小棋友会 · 音频与轻音效引擎（支持 iOS/微信预解锁） */
(function () {
  // 极短静音 WAV，用于首次触摸时解锁 iOS Safari / 微信 WKWebView 音频通道
  const SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

  class SoundEngine {
    constructor(voiceMap) {
      this.map = voiceMap || {};
      this.voiceEl = new Audio();
      this.voiceEl.preload = "auto";
      this.voiceEl.playsInline = true;
      this.muted = false;
      this.volume = 0.92;
      this.unlocked = false;
      this.currentText = null;
      this.onAutoplayBlocked = null;
      this.ctx = null;

      if (typeof document !== "undefined" && typeof window !== "undefined") {
        document.addEventListener("WeixinJSBridgeReady", () => this.unlock(), { once: true });
      }
    }

    ensureCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    unlock() {
      this.ensureCtx();
      if (this.unlocked) return;
      this.unlocked = true;
      try {
        this.voiceEl.src = SILENT_WAV;
        this.voiceEl.volume = 0.01;
        const p = this.voiceEl.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            this.voiceEl.pause();
            this.voiceEl.volume = this.muted ? 0 : this.volume;
          }).catch(() => { this.unlocked = false; });
        }
      } catch (e) { this.unlocked = false; }
    }

    setMuted(m) {
      this.muted = !!m;
      this.voiceEl.volume = this.muted ? 0 : this.volume;
      if (this.muted) this.voiceEl.pause();
    }

    stopAll() {
      try { this.voiceEl.pause(); } catch (e) {}
      this.currentText = null;
      this.speakUntil = 0;
    }

    playText(text) {
      if (!text) return;
      this.currentText = text;
      const est = Math.min(8000, Math.max(1800, String(text).length * 220));
      this.speakUntil = performance.now() + est;
      const src = this.map[text];
      if (!src || this.muted) return;
      try {
        this.voiceEl.pause();
        this.voiceEl.src = src;
        this.voiceEl.currentTime = 0;
        this.voiceEl.volume = this.volume;
        const p = this.voiceEl.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            if (typeof this.onAutoplayBlocked === "function") this.onAutoplayBlocked();
          });
        }
      } catch (e) {}
    }

    isSpeaking() {
      if (this.voiceEl && !this.voiceEl.paused && !this.voiceEl.ended && this.voiceEl.currentTime > 0) {
        return true;
      }
      return !!(this.speakUntil && performance.now() < this.speakUntil);
    }

    playCue(keyOrText) {
      this.playText(keyOrText);
    }

    replayCurrent() {
      if (this.currentText) this.playText(this.currentText);
    }

    // 柔和木头落子声 & 反馈音效（离线即时合成，零体积）
    playSfx(kind) {
      if (this.muted) return;
      this.ensureCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (kind === "stone") {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.065);
        g.gain.setValueAtTime(0.28 * this.volume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.09);
      } else if (kind === "good" || kind === "chime") {
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + i * 0.075);
          g.gain.setValueAtTime(0.001, now + i * 0.075);
          g.gain.linearRampToValueAtTime(0.16 * this.volume, now + i * 0.075 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.34);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(now + i * 0.075); osc.stop(now + i * 0.075 + 0.36);
        });
      } else if (kind === "soft_warn") {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.16);
        g.gain.setValueAtTime(0.14 * this.volume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.2);
      }
    }
  }

  window.XXQY_SoundEngine = SoundEngine;
})();
