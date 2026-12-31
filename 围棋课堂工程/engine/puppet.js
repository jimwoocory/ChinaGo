/* 小小棋友会 · 2D 骨骼/剪纸偶动画引擎 */
(function () {
  "use strict";

  const DEG = Math.PI / 180;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function hashSeed(s) {
    if (typeof s === "number" && isFinite(s)) return s;
    const str = String(s || "xxqy");
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
  }

  function blinkWave(t, seedOffset) {
    const period = 3.2 + (seedOffset % 1) * 1.25; // 3.2 - 4.45s
    const dur = 0.16;
    const local = ((t + seedOffset * 5.7) % period + period) % period;
    if (local > dur) return 0;
    const u = local / dur;
    return Math.sin(u * Math.PI);
  }

  function mouthSpeechWave(t, seedOffset) {
    const s = t * 11.5 + seedOffset * 13;
    const env = 0.55 + 0.45 * Math.sin(t * 2.7 + seedOffset * 4);
    const syl = Math.max(0, Math.sin(s) * 0.65 + Math.sin(s * 1.73 + 0.8) * 0.35);
    return clamp(syl * env * 1.15, 0, 1);
  }

  function clampPartAngle(part, deg) {
    if (!deg || !isFinite(deg)) return 0;
    const n = part.name || "";
    const k = part.kind || "";
    if (k === "arm" || n.startsWith("arm")) {
      // Canvas +deg = clockwise. Left arm (viewer left) raises UP via +deg; Right arm raises UP via -deg.
      if (n === "armL") return clamp(deg, -40, 160);
      if (n === "armR") return clamp(deg, -160, 40);
      return clamp(deg, -160, 160);
    }
    if (k === "leg" || n.startsWith("leg")) return clamp(deg, -30, 30);
    if (k === "head" || n === "head") return clamp(deg, -12, 12);
    if (k === "torso" || n === "torso") return clamp(deg, -15, 15);
    return clamp(deg, -45, 45);
  }

  const XXQY_MOTIONS = {
    idle(t, seed) {
      const sd = hashSeed(seed);
      const b = Math.sin(t * 2.1 + sd * 6.28);
      return {
        dy: -b * 0.008,
        scaleX: 1 - b * 0.008,
        scaleY: 1 + b * 0.012,
        torso: Math.sin(t * 1.05 + sd * 4) * 1.4,
        head: Math.sin(t * 1.35 + sd * 3) * 2.5,
        armL: Math.sin(t * 1.6 + sd * 5) * 4.5 + 3,
        armR: -Math.sin(t * 1.6 + sd * 5 + 0.6) * 4.5 - 3,
        legL: 0,
        legR: 0,
        blink: blinkWave(t, sd),
        mouth: 0
      };
    },
    talk(t, seed) {
      const sd = hashSeed(seed);
      const b = Math.sin(t * 2.9 + sd * 6.28);
      const g = Math.sin(t * 4.2 + sd * 2.1);
      return {
        dy: -Math.abs(b) * 0.01,
        scaleX: 1,
        scaleY: 1 + b * 0.01,
        torso: Math.sin(t * 1.8 + sd * 3) * 2.0,
        head: Math.sin(t * 3.1 + sd * 4) * 4.8,
        armL: 16 + g * 14,
        armR: -18 + Math.sin(t * 3.7 + 1.2) * 15,
        legL: 0,
        legR: 0,
        blink: blinkWave(t, sd),
        mouth: mouthSpeechWave(t, sd)
      };
    },
    wave(t, side, seed) {
      const sd = hashSeed(seed);
      const s = side === "R" ? "R" : "L";
      const w = Math.sin(t * 8.5);
      const b = Math.sin(t * 2.6 + sd * 5);
      const lift = 108 + w * 14;
      return {
        dy: -Math.abs(b) * 0.016,
        scaleX: 1 + b * 0.008,
        scaleY: 1 - b * 0.01,
        torso: s === "L" ? 3.5 + w * 1.8 : -3.5 - w * 1.8,
        head: (s === "L" ? -5 : 5) + Math.sin(t * 3.2) * 2.5,
        armL: s === "L" ? lift : 10 + Math.sin(t * 2.6) * 6,
        armR: s === "R" ? -lift : -10 - Math.sin(t * 2.6) * 6,
        legL: -w * 2.5,
        legR: w * 2.5,
        blink: blinkWave(t, sd),
        mouth: 0.25 + 0.12 * Math.max(0, w)
      };
    },
    point(t, side, angle, seed) {
      const sd = hashSeed(seed);
      const s = side === "L" ? "L" : "R";
      const baseDeg = typeof angle === "number" && isFinite(angle) ? angle : 88;
      const pulse = Math.sin(t * 4.5) * 6;
      const b = Math.sin(t * 2.1 + sd * 4);
      return {
        dy: -b * 0.008,
        scaleX: 1,
        scaleY: 1 + b * 0.008,
        torso: s === "R" ? 4.5 : -4.5,
        head: (s === "R" ? 6 : -6) + Math.sin(t * 2.4) * 2.0,
        armL: s === "L" ? clamp(baseDeg + pulse, 15, 150) : 8 + b * 3,
        armR: s === "R" ? -clamp(baseDeg + pulse, 15, 150) : -8 - b * 3,
        legL: 0,
        legR: 0,
        blink: blinkWave(t, sd),
        mouth: 0.14
      };
    },
    walk(t, seed) {
      const sd = hashSeed(seed);
      const p = t * 6.8 + sd * 6.28;
      const sw = Math.sin(p);
      const hop = Math.abs(sw);
      return {
        dy: -hop * 0.036,
        scaleX: 1 + (1 - hop) * 0.018,
        scaleY: 1 - (1 - hop) * 0.022,
        torso: sw * 3.8,
        head: -sw * 2.5 + 1.5,
        armL: -sw * 26 + 8,
        armR: sw * 26 - 8,
        legL: sw * 24,
        legR: -sw * 24,
        blink: blinkWave(t, sd),
        mouth: 0
      };
    },
    cheer(t, seed) {
      const sd = hashSeed(seed);
      const p = t * 6.2 + sd * 4;
      const j = Math.abs(Math.sin(p));
      const w = Math.sin(p * 1.15);
      return {
        dy: -j * 0.055,
        scaleX: 1 + (1 - j) * 0.035,
        scaleY: 1 - (1 - j) * 0.04,
        torso: w * 4.5,
        head: Math.sin(p * 0.5) * 6.5,
        armL: 112 + w * 12,
        armR: -112 + w * 12,
        legL: -j * 10,
        legR: j * 10,
        blink: blinkWave(t, sd),
        mouth: 0.65 + 0.25 * j
      };
    },
    think(t, seed) {
      const sd = hashSeed(seed);
      const sw = Math.sin(t * 1.6 + sd * 5);
      return {
        dy: -sw * 0.006,
        scaleX: 1,
        scaleY: 1 + sw * 0.006,
        torso: -2,
        head: -10 + sw * 2,
        armL: 6 + sw * 3,
        armR: -18 + Math.sin(t * 2.4) * 4,
        legL: 0,
        legR: 0,
        blink: blinkWave(t, sd),
        mouth: 0,
        thinkBubble: 1
      };
    },
    nod(t, seed) {
      const sd = hashSeed(seed);
      const n = Math.sin(t * 5.2 + sd * 3);
      return {
        dy: -Math.max(0, -n) * 0.008,
        scaleX: 1,
        scaleY: 1 - n * 0.01,
        torso: Math.max(0, n) * 2.2,
        head: n * 9.5,
        armL: 8 + Math.sin(t * 2.2) * 3,
        armR: -8 - Math.sin(t * 2.2) * 3,
        legL: 0,
        legR: 0,
        blink: blinkWave(t, sd),
        mouth: 0.16
      };
    }
  };

  function resolveMotion(nameOrSpec, t, seed, opts) {
    opts = opts || {};
    if (!nameOrSpec) return XXQY_MOTIONS.idle(t, seed);
    if (typeof nameOrSpec === "object") return nameOrSpec;
    const raw = String(nameOrSpec);
    const fn = XXQY_MOTIONS[raw];
    if (!fn) return XXQY_MOTIONS.idle(t, seed);
    if (raw === "wave") return fn(t, opts.side || "L", seed);
    if (raw === "point") return fn(t, opts.side || "R", opts.angle, seed);
    return fn(t, seed);
  }

  class XXQY_Puppet {
    constructor(rigJson, imagesMap) {
      this.rig = rigJson;
      this.images = imagesMap || {};
      this.byName = {};
      this.children = {};
      this.sortedParts = (rigJson.parts || []).slice().sort((a, b) => (a.z || 0) - (b.z || 0));
      for (const p of this.sortedParts) {
        this.byName[p.name] = p;
        const parent = p.parent || "__root__";
        if (!this.children[parent]) this.children[parent] = [];
        this.children[parent].push(p);
      }
      this.torso = this.byName.torso || this.sortedParts[0];
    }

    drawFaceOverlays(ctx, headPart, pose) {
      const rig = this.rig;
      const blink = clamp(pose.blink || 0, 0, 1);
      const mouth = clamp(pose.mouth || 0, 0, 1);
      // Draw in head image-origin space
      const ox = -headPart.pivotLocal[0];
      const oy = -headPart.pivotLocal[1];

      if (blink > 0.03 && Array.isArray(rig.eyes) && rig.eyes.length) {
        const skin = rig.skin || [247, 214, 189];
        const skinFill = `rgb(${skin[0]},${skin[1]},${skin[2]})`;
        const lidShade = `rgba(${Math.max(0, skin[0] - 42)},${Math.max(0, skin[1] - 46)},${Math.max(0, skin[2] - 42)},0.75)`;
        for (const eye of rig.eyes) {
          ctx.save();
          ctx.translate(ox + eye.cx, oy + eye.cy);
          if (eye.angle) ctx.rotate(eye.angle * DEG);
          ctx.beginPath();
          ctx.ellipse(0, 0, eye.rx + 1.5, eye.ry + 1.5, 0, 0, Math.PI * 2);
          ctx.clip();
          const coverH = blink * (eye.ry * 2 + 4);
          ctx.fillStyle = skinFill;
          ctx.fillRect(-eye.rx - 3, -eye.ry - 2, (eye.rx + 3) * 2, coverH);
          if (blink > 0.65) {
            ctx.beginPath();
            ctx.strokeStyle = "rgba(62,40,36,0.82)";
            ctx.lineWidth = Math.max(2.2, eye.rx * 0.14);
            ctx.lineCap = "round";
            ctx.arc(0, -eye.ry * 0.05, eye.rx * 0.72, 0.2 * Math.PI, 0.8 * Math.PI);
            ctx.stroke();
          } else {
            ctx.strokeStyle = lidShade;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-eye.rx - 2, -eye.ry - 2 + coverH);
            ctx.lineTo(eye.rx + 2, -eye.ry - 2 + coverH);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      if (mouth > 0.04 && rig.mouth) {
        const m = rig.mouth;
        const rx = Math.max(2, (m.w * 0.5) * (0.68 + 0.34 * mouth));
        const ry = Math.max(1.5, (m.h * 0.55) * mouth);
        ctx.save();
        ctx.translate(ox + m.cx, oy + m.cy);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = m.color || "rgba(110,45,40,0.92)";
        ctx.fill();
        if (mouth > 0.42) {
          ctx.save();
          ctx.clip();
          ctx.beginPath();
          ctx.ellipse(0, ry * 0.68, rx * 0.68, ry * 0.62, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(232,126,118,0.88)";
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      if (pose.thinkBubble) {
        const bx = ox + headPart.w * 0.86;
        const by = oy + headPart.h * 0.18;
        const bob = Math.sin((performance.now ? performance.now() : 0) / 380) * 3;
        const bubbles = [
          { x: bx - 10, y: by + 26 + bob * 0.35, r: 9 },
          { x: bx + 8, y: by + 2 + bob * 0.65, r: 14 },
          { x: bx + 28, y: by - 32 + bob, r: 22 }
        ];
        ctx.save();
        for (const b of bubbles) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,253,247,0.95)";
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(60,80,120,0.35)";
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    draw(ctx, footX, footY, heightPx, pose, flip) {
      const rig = this.rig;
      pose = pose || {};
      const scale = heightPx / (rig.charHeight || 800);
      const [fx, fy] = rig.foot || [rig.canvasW / 2, rig.canvasH];
      const torso = this.torso;
      if (!torso) return;

      const tRot = clampPartAngle(torso, pose.torso || pose.bodyRot || 0) * DEG;
      const sx = pose.scaleX || 1;
      const sy = pose.scaleY || 1;
      const dx = (pose.dx || 0) * heightPx;
      const dy = (pose.dy || 0) * heightPx;

      ctx.save();
      ctx.translate(footX + dx, footY + dy);
      if (flip) ctx.scale(-1, 1);
      ctx.scale(scale * sx, scale * sy);
      // Local rig coords with origin at foot center
      ctx.translate(-fx, -fy);

      // Torso pivot transform (children inherit torso transform cleanly)
      ctx.translate(torso.pivot[0], torso.pivot[1]);
      ctx.rotate(tRot);

      for (const p of this.sortedParts) {
        const img = this.images[p.img];
        if (!img || !img.complete || !img.naturalWidth) continue;

        ctx.save();
        if (p !== torso) {
          // Translate from torso pivot to child pivot
          ctx.translate(p.pivot[0] - torso.pivot[0], p.pivot[1] - torso.pivot[1]);
          let rawDeg = pose[p.name] || 0;
          if ((p.kind === "leg" || p.name.startsWith("leg")) && typeof rig.legSwing === "number") {
            rawDeg *= rig.legSwing;
          } else if ((p.kind === "arm" || p.name.startsWith("arm")) && typeof rig.armSwing === "number") {
            rawDeg *= rig.armSwing;
          }
          const deg = clampPartAngle(p, rawDeg);
          ctx.rotate(deg * DEG);
        }
        ctx.drawImage(img, -p.pivotLocal[0], -p.pivotLocal[1], p.w, p.h);
        if (p.kind === "head" || p.name === "head") {
          this.drawFaceOverlays(ctx, p, pose);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    drawUpper(ctx, canvasW, canvasH, pose, flip) {
      const rig = this.rig;
      const topY = rig.foot[1] - rig.charHeight;
      const cropBottom = rig.upperCropY || (topY + rig.charHeight * 0.62);
      const visibleH = Math.max(100, cropBottom - topY);
      const fullDrawH = (rig.charHeight / visibleH) * canvasH * 0.94;
      const footY = canvasH * 0.98 + ((rig.foot[1] - cropBottom) / visibleH) * canvasH * 0.94;
      this.draw(ctx, canvasW * 0.5, footY, fullDrawH, pose, flip);
    }
  }

  class PuppetPool {
    constructor() {
      this.puppets = {};
      this.loading = false;
    }

    init() {
      const rigs = window.XXQY_RIGS || {};
      for (const key of Object.keys(rigs)) {
        if (this.puppets[key]) continue;
        const entry = rigs[key];
        const imgs = {};
        for (const imgName of Object.keys(entry.images || {})) {
          const im = new Image();
          im.src = entry.images[imgName];
          imgs[imgName] = im;
        }
        this.puppets[key] = new XXQY_Puppet(entry.rig, imgs);
      }
    }

    get(name) {
      if (!name) return null;
      const key = String(name).toLowerCase();
      if (!this.puppets[key]) this.init();
      return this.puppets[key] || null;
    }

    has(name) {
      const key = String(name || "").toLowerCase();
      return !!(window.XXQY_RIGS && window.XXQY_RIGS[key]);
    }
  }

  window.XXQY_Puppet = XXQY_Puppet;
  window.XXQY_MOTIONS = XXQY_MOTIONS;
  window.XXQY_resolveMotion = resolveMotion;
  window.XXQY_PUPPET_POOL = new PuppetPool();
})();
