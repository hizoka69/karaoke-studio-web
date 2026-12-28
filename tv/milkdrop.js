/* ============================================================================
 * Kantora TV — Retro MilkDrop Reactive Visualizer Engine (Pure ES5)
 * Feedback-buffer warp + Web Audio FFT (bass/mid/high/waveform) + 4 presets:
 *   0: Neon Tunnel (Classic Winamp MilkDrop)
 *   1: Kaleidoscope (6-Fold Psychedelic Mandala)
 *   2: Retro Horizon (80s/90s Karaoke Synthwave)
 *   3: Aurora Liquid (Flowing Plasma Ribbons)
 * Optimized at 512x288 internal buffer for silky 30-60 FPS on Smart TVs.
 * ============================================================================ */
(function (global) {
  var PRESET_NAMES = ["Neon Tunnel", "Kaleidoscope", "Retro Horizon", "Aurora Liquid"];

  function KantoraMilkdrop(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl ? canvasEl.getContext("2d") : null;
    this.w = 512;
    this.h = 288;
    if (this.canvas) {
      this.canvas.width = this.w;
      this.canvas.height = this.h;
    }

    // Offscreen feedback buffer (the secret behind Winamp MilkDrop liquid trails!)
    this.fb = document.createElement("canvas");
    this.fb.width = this.w;
    this.fb.height = this.h;
    this.fbCtx = this.fb.getContext("2d");

    this.running = false;
    this.rafId = null;
    this.timerId = null;
    this.presetIndex = 0;
    this.autoCycle = true;
    this.presetStartMs = 0;
    this.t = 0;
    this.hueBase = 190; // Kantora cyan base, drifts gently over time
    this.bassSmooth = 0;
    this.midSmooth = 0;
    this.highSmooth = 0;
    this.beatPulse = 0;

    // Web Audio API FFT nodes
    this.audioCtx = null;
    this.analyser = null;
    this.sourceNode = null;
    this.attachedAudioEl = null;
    this.freqData = null;
    this.waveData = null;
    this.audioReactive = false;

    // Subtle retro particles
    this.sparks = [];
    for (var i = 0; i < 28; i++) {
      this.sparks.push({
        a: (i / 28) * Math.PI * 2,
        r: 18 + (i % 7) * 14,
        s: 0.4 + (i % 5) * 0.22,
        sz: 1.5 + (i % 3),
      });
    }
  }

  KantoraMilkdrop.prototype.getPresetName = function () {
    return PRESET_NAMES[this.presetIndex] || "MilkDrop";
  };

  KantoraMilkdrop.prototype.nextPreset = function () {
    this.presetIndex = (this.presetIndex + 1) % PRESET_NAMES.length;
    this.presetStartMs = new Date().getTime();
    return this.getPresetName();
  };

  KantoraMilkdrop.prototype.setPreset = function (idx) {
    this.presetIndex = ((idx % PRESET_NAMES.length) + PRESET_NAMES.length) % PRESET_NAMES.length;
    this.presetStartMs = new Date().getTime();
  };

  KantoraMilkdrop.prototype.attachAudio = function (audioEl) {
    if (!audioEl) return;
    try {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === "suspended" && typeof this.audioCtx.resume === "function") {
        this.audioCtx.resume();
      }
      if (this.attachedAudioEl === audioEl && this.analyser) {
        this.audioReactive = true;
        return;
      }
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      this.sourceNode = this.audioCtx.createMediaElementSource(audioEl);
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.waveData = new Uint8Array(this.analyser.fftSize);
      this.attachedAudioEl = audioEl;
      this.audioReactive = true;
    } catch (e) {
      this.audioReactive = false;
    }
  };

  KantoraMilkdrop.prototype.resumeAudioContext = function () {
    try {
      if (this.audioCtx && this.audioCtx.state === "suspended" && typeof this.audioCtx.resume === "function") {
        this.audioCtx.resume();
      }
    } catch (e) {}
  };

  KantoraMilkdrop.prototype.sampleAudio = function () {
    var bass = 0;
    var mid = 0;
    var high = 0;
    var hasLiveSignal = false;

    if (this.audioReactive && this.analyser && this.freqData && this.waveData) {
      try {
        this.analyser.getByteFrequencyData(this.freqData);
        this.analyser.getByteTimeDomainData(this.waveData);
        var i;
        for (i = 0; i < 10; i++) bass += this.freqData[i];
        bass = bass / (10 * 255);
        for (i = 10; i < 42; i++) mid += this.freqData[i];
        mid = mid / (32 * 255);
        for (i = 42; i < 96; i++) high += this.freqData[i];
        high = high / (54 * 255);
        if (bass + mid + high > 0.02) hasLiveSignal = true;
      } catch (e) {}
    }

    if (!hasLiveSignal) {
      // Smooth musical harmonic fallback when paused/intro/iframe mode
      var beatPhase = Math.sin(this.t * 3.14);
      bass = 0.24 + 0.24 * Math.pow(Math.max(0, beatPhase), 3);
      mid = 0.26 + 0.16 * Math.sin(this.t * 1.7 + 0.8);
      high = 0.18 + 0.14 * Math.cos(this.t * 2.5);
    }

    var prevBass = this.bassSmooth;
    this.bassSmooth = this.bassSmooth * 0.72 + bass * 0.28;
    this.midSmooth = this.midSmooth * 0.78 + mid * 0.22;
    this.highSmooth = this.highSmooth * 0.8 + high * 0.2;

    if (bass - prevBass > 0.08 && bass > 0.35) {
      this.beatPulse = Math.min(1.0, this.beatPulse + 0.65);
    } else {
      this.beatPulse *= 0.88;
    }

    return {
      bass: this.bassSmooth,
      mid: this.midSmooth,
      high: this.highSmooth,
      beat: this.beatPulse,
      live: hasLiveSignal,
    };
  };

  KantoraMilkdrop.prototype.applyFeedbackWarp = function (zoom, rot, dx, dy, decay) {
    var ctx = this.ctx;
    var fbCtx = this.fbCtx;
    var w = this.w;
    var h = this.h;

    // Copy current frame into feedback buffer
    fbCtx.globalCompositeOperation = "copy";
    fbCtx.drawImage(this.canvas, 0, 0);

    // Subtle dark wash for silky trail decay
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(6, 7, 13, " + (1 - decay).toFixed(3) + ")";
    ctx.fillRect(0, 0, w, h);

    // Redraw previous frame zoomed & slightly rotated (authentic MilkDrop liquid tunnel!)
    ctx.save();
    ctx.globalAlpha = decay;
    ctx.translate(w * 0.5 + dx, h * 0.5 + dy);
    ctx.rotate(rot);
    ctx.scale(zoom, zoom);
    ctx.drawImage(this.fb, -w * 0.5, -h * 0.5);
    ctx.restore();
    ctx.globalAlpha = 1.0;
  };

  KantoraMilkdrop.prototype.drawPresetNeonTunnel = function (a) {
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;
    var cx = w * 0.5;
    var cy = h * 0.5;

    var zoom = 1.018 + a.bass * 0.042 + a.beat * 0.025;
    var rot = Math.sin(this.t * 0.37) * 0.018 + (a.mid - 0.25) * 0.012;
    this.applyFeedbackWarp(zoom, rot, Math.cos(this.t * 0.6) * 1.4, Math.sin(this.t * 0.5) * 1.1, 0.91);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    var hue1 = (this.hueBase + Math.sin(this.t * 0.22) * 35) % 360;
    var hue2 = (hue1 + 125) % 360;

    // Classic MilkDrop glowing oscilloscope ribbon across stage
    ctx.lineWidth = 2.4 + a.bass * 2.5;
    ctx.strokeStyle = "hsla(" + Math.round(hue1) + ", 96%, 62%, 0.85)";
    ctx.beginPath();
    var steps = 64;
    for (var i = 0; i <= steps; i++) {
      var u = i / steps;
      var x = u * w;
      var sample = 0;
      if (a.live && this.waveData) {
        var idx = Math.floor(u * (this.waveData.length - 1));
        sample = (this.waveData[idx] - 128) / 128;
      } else {
        sample =
          Math.sin(u * 12 + this.t * 3.8) * 0.32 * a.mid +
          Math.sin(u * 27 - this.t * 5.2) * 0.18 * a.high;
      }
      var env = Math.sin(u * Math.PI);
      var y = cy + sample * (92 + a.bass * 70) * env + Math.sin(u * 6 + this.t * 1.5) * 16 * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Secondary counter-phase magenta/violet ribbon
    ctx.lineWidth = 1.8 + a.mid * 2.0;
    ctx.strokeStyle = "hsla(" + Math.round(hue2) + ", 92%, 60%, 0.65)";
    ctx.beginPath();
    for (var j = 0; j <= steps; j++) {
      var u2 = j / steps;
      var x2 = u2 * w;
      var env2 = Math.sin(u2 * Math.PI);
      var wave2 = Math.cos(u2 * 10 - this.t * 2.9) * (24 + a.bass * 48) * env2;
      var y2 = cy + wave2;
      if (j === 0) ctx.moveTo(x2, y2);
      else ctx.lineTo(x2, y2);
    }
    ctx.stroke();

    // Bass-reactive central geometric MilkDrop polygon ring
    var sides = 6;
    var rad = 36 + a.bass * 62 + a.beat * 26;
    ctx.lineWidth = 2.0 + a.beat * 2.4;
    ctx.strokeStyle = "hsla(" + Math.round((hue1 + 40) % 360) + ", 95%, 68%, " + (0.38 + a.beat * 0.45).toFixed(2) + ")";
    ctx.beginPath();
    for (var s = 0; s <= sides; s++) {
      var ang = (s / sides) * Math.PI * 2 + this.t * 0.7;
      var px = cx + Math.cos(ang) * rad;
      var py = cy + Math.sin(ang) * rad * 0.82;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // High-frequency neon sparks
    for (var k = 0; k < this.sparks.length; k++) {
      var sp = this.sparks[k];
      sp.a += 0.012 * sp.s + a.high * 0.025;
      var sr = sp.r + a.bass * 78 + Math.sin(this.t * 2 + k) * 14;
      var sx = cx + Math.cos(sp.a) * sr * 1.45;
      var sy = cy + Math.sin(sp.a) * sr * 0.85;
      ctx.fillStyle = "hsla(" + Math.round((hue1 + k * 9) % 360) + ", 95%, 72%, 0.72)";
      ctx.fillRect(sx, sy, sp.sz, sp.sz);
    }

    ctx.restore();
  };

  KantoraMilkdrop.prototype.drawPresetKaleidoscope = function (a) {
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;
    var cx = w * 0.5;
    var cy = h * 0.5;

    var zoom = 1.022 + a.bass * 0.036;
    var rot = 0.016 + a.mid * 0.022;
    this.applyFeedbackWarp(zoom, rot, 0, 0, 0.9);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(cx, cy);

    var folds = 6;
    var hue = (this.hueBase + this.t * 14) % 360;
    for (var f = 0; f < folds; f++) {
      ctx.save();
      ctx.rotate((f / folds) * Math.PI * 2 + this.t * 0.35);

      ctx.lineWidth = 2.0 + a.bass * 2.2;
      ctx.strokeStyle = "hsla(" + Math.round((hue + f * 24) % 360) + ", 95%, 64%, 0.72)";
      ctx.beginPath();
      var pts = 18;
      for (var p = 0; p < pts; p++) {
        var frac = p / (pts - 1);
        var binVal = a.live && this.freqData ? this.freqData[Math.min(60, p * 2 + 2)] / 255 : (0.3 + 0.3 * Math.sin(this.t * 3 + p * 0.6));
        var r = 18 + frac * (115 + a.bass * 55);
        var bend = Math.sin(frac * Math.PI * 2 + this.t * 2.1) * (16 + binVal * 42);
        var x = r;
        var y = bend;
        if (p === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Mirror petal
      ctx.strokeStyle = "hsla(" + Math.round((hue + 150 + f * 18) % 360) + ", 90%, 62%, 0.45)";
      ctx.beginPath();
      ctx.arc(46 + a.bass * 44, 0, 8 + a.mid * 22 + a.beat * 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  };

  KantoraMilkdrop.prototype.drawPresetRetroHorizon = function (a) {
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;
    var horizonY = h * 0.56;

    // Deep retro synthwave dusk sky with soft trail
    ctx.globalCompositeOperation = "source-over";
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "rgba(8, 5, 22, 0.34)");
    sky.addColorStop(0.55, "rgba(32, 10, 48, 0.32)");
    sky.addColorStop(1, "rgba(5, 8, 18, 0.44)");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Retro striped synthwave sun pulsing to bass
    var sunR = 46 + a.bass * 24 + a.beat * 12;
    var sunGrad = ctx.createLinearGradient(0, horizonY - sunR * 1.4, 0, horizonY);
    sunGrad.addColorStop(0, "rgba(255, 212, 71, 0.72)");
    sunGrad.addColorStop(0.55, "rgba(255, 64, 129, 0.65)");
    sunGrad.addColorStop(1, "rgba(139, 92, 246, 0.35)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, horizonY - sunR * 0.25, sunR, Math.PI, Math.PI * 2);
    ctx.fill();

    // Retro scanline slices through the sun
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(16, 7, 28, 0.75)";
    for (var sl = 0; sl < 5; sl++) {
      var sly = horizonY - 8 - sl * 9;
      ctx.fillRect(w * 0.5 - sunR, sly, sunR * 2, 2 + (4 - sl) * 0.6);
    }

    ctx.globalCompositeOperation = "lighter";

    // Perspective scrolling neon grid floor
    var gridHue = Math.round((190 + Math.sin(this.t * 0.25) * 28) % 360);
    ctx.strokeStyle = "hsla(" + gridHue + ", 96%, 58%, 0.45)";
    ctx.lineWidth = 1.2;

    // Perspective vanishing rays
    for (var gx = -8; gx <= 8; gx++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + gx * 14, horizonY);
      ctx.lineTo(w * 0.5 + gx * 88, h);
      ctx.stroke();
    }

    // Horizontal depth bars scrolling toward viewer
    var scroll = (this.t * (1.2 + a.bass * 1.6)) % 1;
    for (var gz = 0; gz < 9; gz++) {
      var depth = (gz + scroll) / 9;
      var py = horizonY + Math.pow(depth, 2.1) * (h - horizonY);
      ctx.strokeStyle = "hsla(318, 92%, 62%, " + (0.18 + depth * 0.48).toFixed(2) + ")";
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // Horizon glowing audio spectrum peaks
    var bars = 36;
    var barW = w / bars;
    for (var b = 0; b < bars; b++) {
      var distCenter = Math.abs(b - bars * 0.5) / (bars * 0.5);
      var amp = a.live && this.freqData
        ? this.freqData[Math.floor((1 - distCenter) * 44) + 2] / 255
        : (0.25 + 0.35 * Math.abs(Math.sin(this.t * 3.2 + b * 0.4))) * (1 - distCenter * 0.5);
      var bh = amp * (56 + a.bass * 48);
      ctx.fillStyle = "hsla(" + Math.round(188 + distCenter * 125) + ", 96%, 62%, 0.55)";
      ctx.fillRect(b * barW + 2, horizonY - bh, barW - 4, bh);
    }

    ctx.restore();
  };

  KantoraMilkdrop.prototype.drawPresetAuroraLiquid = function (a) {
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;

    var zoom = 1.011 + a.bass * 0.022;
    var rot = Math.sin(this.t * 0.22) * 0.012;
    this.applyFeedbackWarp(zoom, rot, 0, -0.7, 0.93);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    var baseHue = (this.hueBase + Math.sin(this.t * 0.16) * 55) % 360;
    for (var band = 0; band < 3; band++) {
      var hue = Math.round((baseHue + band * 48) % 360);
      ctx.strokeStyle = "hsla(" + hue + ", 90%, 60%, 0.42)";
      ctx.lineWidth = 10 + a.bass * 18 - band * 2;
      ctx.beginPath();
      for (var x = 0; x <= w; x += 16) {
        var u = x / w;
        var y =
          h * (0.34 + band * 0.16) +
          Math.sin(u * 5.5 + this.t * (0.9 + band * 0.35) + band * 1.4) * (28 + a.mid * 46) +
          Math.cos(u * 11 - this.t * 1.6) * (12 + a.high * 24);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  KantoraMilkdrop.prototype.renderFrame = function () {
    if (!this.running || !this.ctx) return;

    this.t += 0.032;
    this.hueBase = (this.hueBase + 0.22) % 360;

    if (this.autoCycle) {
      var now = new Date().getTime();
      if (now - this.presetStartMs > 38000) {
        this.presetIndex = (this.presetIndex + 1) % PRESET_NAMES.length;
        this.presetStartMs = now;
      }
    }

    var audio = this.sampleAudio();

    if (this.presetIndex === 0) {
      this.drawPresetNeonTunnel(audio);
    } else if (this.presetIndex === 1) {
      this.drawPresetKaleidoscope(audio);
    } else if (this.presetIndex === 2) {
      this.drawPresetRetroHorizon(audio);
    } else {
      this.drawPresetAuroraLiquid(audio);
    }
  };

  KantoraMilkdrop.prototype.start = function () {
    if (this.running || !this.ctx) return;
    this.running = true;
    this.presetStartMs = new Date().getTime();
    this.ctx.fillStyle = "#06070d";
    this.ctx.fillRect(0, 0, this.w, this.h);

    var self = this;
    // Cap around ~30 FPS on Smart TVs (WebOS/Tizen/Android TV) for butter-smooth low-CPU visuals
    var isTv = /Web0S|webOS|Tizen|SmartTV|SMART-TV/i.test(navigator.userAgent || "");
    if (isTv || !global.requestAnimationFrame) {
      this.timerId = setInterval(function () {
        self.renderFrame();
      }, 33);
    } else {
      var lastMs = 0;
      var loop = function (ts) {
        if (!self.running) return;
        if (ts - lastMs >= 28) {
          lastMs = ts;
          self.renderFrame();
        }
        self.rafId = global.requestAnimationFrame(loop);
      };
      this.rafId = global.requestAnimationFrame(loop);
    }
  };

  KantoraMilkdrop.prototype.stop = function () {
    this.running = false;
    if (this.rafId && global.cancelAnimationFrame) {
      global.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  };

  global.KantoraMilkdrop = KantoraMilkdrop;
})(window);
