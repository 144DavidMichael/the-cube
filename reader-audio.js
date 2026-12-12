/*!
 * Underscore — the reader's vocal-free score engine.
 * Shared by the novel reader (reader.html) and the coming graphic novel (comic.html).
 * Web Audio with gapless looping buffers and equal-power crossfades; plain <audio> fallback.
 * (c) 2026 DavidMichael Music / A Dark Matter Productions
 */
(function (global) {
  'use strict';
  var AC = global.AudioContext || global.webkitAudioContext;

  function Underscore(opts) {
    opts = opts || {};
    this.base = opts.base || 'assets/underscore/';
    this.cues = opts.cues || {};
    this.level = opts.level != null ? opts.level : 0.85;
    this.fade = opts.fade != null ? opts.fade : 2.5;
    this.volume = opts.volume != null ? opts.volume : 0.7;
    this.muted = !!opts.muted;
    this.wantPlay = false;
    this.userPaused = false;
    this.mood = null;
    this.current = null;
    this.buffers = {};
    this.pending = {};
    this.recent = [];
    this.tok = 0;
    this.listeners = [];
    this.web = !!AC;
    var self = this;
    if (this.web) {
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
        this.ctx.onstatechange = function () { self.emit(); };
      } catch (e) { this.web = false; }
    }
    if (!this.web) this.els = {};
  }
  var P = Underscore.prototype;

  P.on = function (cb) { this.listeners.push(cb); cb(this.state()); };
  P.state = function () {
    var cue = this.cues[this.mood] || {};
    return { playing: this.isAudible(), wanted: this.wantPlay, blocked: this.wantPlay && !this.isAudible(), mood: this.mood, label: cue.label || '', muted: this.muted, volume: this.volume };
  };
  P.emit = function () { var s = this.state(); this.listeners.forEach(function (cb) { cb(s); }); };
  P.isAudible = function () {
    if (!this.wantPlay) return false;
    if (this.web) return this.ctx.state === 'running';
    var el = this.current && this.current.el; return !!(el && !el.paused);
  };
  P.target = function () { return this.muted ? 0 : this.level * this.volume * this.volume; };

  /* ---------- loading ---------- */
  function decode(ctx, ab) {
    return new Promise(function (res, rej) {
      var p = ctx.decodeAudioData(ab, res, rej);
      if (p && p.then) p.then(res, rej);
    });
  }
  // Trim encoder padding (exact digital silence) so the loop point is seamless.
  function trim(ctx, buf) {
    var n = buf.length, ch = buf.numberOfChannels, th = 3e-4, a = 0, b = n - 1, c, d = [];
    for (c = 0; c < ch; c++) d.push(buf.getChannelData(c));
    function loud(i) { for (var k = 0; k < ch; k++) if (Math.abs(d[k][i]) > th) return true; return false; }
    while (a < n - 1 && a < 8192 && !loud(a)) a++;
    while (b > a && n - b < 8192 && !loud(b)) b--;
    if (a === 0 && b === n - 1) return buf;
    var out = ctx.createBuffer(ch, b - a + 1, buf.sampleRate);
    for (c = 0; c < ch; c++) out.getChannelData(c).set(d[c].subarray(a, b + 1));
    return out;
  }
  P.load = function (id) {
    var self = this;
    if (this.buffers[id]) return Promise.resolve(this.buffers[id]);
    if (this.pending[id]) return this.pending[id];
    var cue = this.cues[id]; if (!cue) return Promise.reject(new Error('unknown cue ' + id));
    this.pending[id] = fetch(this.base + cue.file).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer();
    }).then(function (ab) { return decode(self.ctx, ab); }).then(function (buf) {
      buf = trim(self.ctx, buf);
      self.buffers[id] = buf; delete self.pending[id]; self.touch(id); return buf;
    }, function (e) { delete self.pending[id]; throw e; });
    return this.pending[id];
  };
  // Keep memory small on phones: hold at most three decoded cues.
  P.touch = function (id) {
    this.recent = this.recent.filter(function (x) { return x !== id; }); this.recent.push(id);
    while (this.recent.length > 3) {
      var old = this.recent.shift();
      if (old === this.mood || (this.current && this.current.id === old)) { this.recent.push(old); break; }
      delete this.buffers[old];
    }
  };
  P.prefetch = function (id) { if (this.web && id && this.cues[id]) this.load(id).catch(function () {}); };

  /* ---------- crossfades ---------- */
  // Equal-power fade drawn as short linear segments (safe on every browser).
  function fadeParam(param, from, to, now, secs) {
    param.cancelScheduledValues(now);
    param.setValueAtTime(from, now);
    for (var k = 1; k <= 6; k++) {
      var t = k / 6, w = to > from ? Math.sin(t * Math.PI / 2) : 1 - Math.cos(t * Math.PI / 2);
      param.linearRampToValueAtTime(from + (to - from) * w, now + secs * t);
    }
  }
  P.crossTo = function (id) {
    var self = this, tok = ++this.tok;
    if (!this.web) return this.crossToEl(id);
    if (this.current && this.current.id === id) return;
    this.load(id).then(function (buf) {
      if (tok !== self.tok || self.mood !== id || !self.wantPlay) return;
      var ctx = self.ctx, now = ctx.currentTime, f = self.current ? self.fade : 1.2;
      var g = ctx.createGain(), s = ctx.createBufferSource();
      s.buffer = buf; s.loop = true; s.connect(g); g.connect(self.master);
      fadeParam(g.gain, 0, 1, now, f);
      s.start(now);
      var old = self.current;
      if (old) {
        var v = old.gain.gain.value;
        fadeParam(old.gain.gain, v, 0, now, f);
        try { old.src.stop(now + f + 0.05); } catch (e) {}
      }
      self.current = { id: id, src: s, gain: g };
      self.touch(id);
    }).catch(function () {});
  };
  P.crossToEl = function (id) {
    var self = this, cue = this.cues[id]; if (!cue) return;
    if (this.current && this.current.id === id) return;
    var el = this.els[id];
    if (!el) { el = new Audio(this.base + cue.file); el.loop = true; el.preload = 'auto'; this.els[id] = el; }
    el.volume = 0;
    var old = this.current; this.current = { id: id, el: el };
    var p = el.play(); if (p && p.catch) p.catch(function () { self.emit(); });
    el.onplaying = function () { self.emit(); };
    var steps = Math.round(this.fade * 20), k = 0;
    clearInterval(this.fadeTimer);
    this.fadeTimer = setInterval(function () {
      k++; var t = Math.min(1, k / steps), tv = self.target();
      el.volume = Math.min(1, tv * Math.sin(t * Math.PI / 2));
      if (old && old.el) old.el.volume = Math.max(0, tv * Math.cos(t * Math.PI / 2));
      if (t >= 1) { clearInterval(self.fadeTimer); if (old && old.el) old.el.pause(); }
    }, 50);
  };

  /* ---------- transport ---------- */
  P.applyMaster = function (secs) {
    var tv = this.wantPlay ? this.target() : 0;
    if (!this.web) { if (this.current && this.current.el) this.current.el.volume = Math.min(1, tv); return; }
    var g = this.master.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(tv, now + (secs || 0.08));
  };
  P.setMood = function (id) {
    if (!id || id === this.mood) return;
    this.mood = id; this.emit();
    if (this.wantPlay) this.crossTo(id); else this.prefetch(id);
  };
  P.play = function () {
    var self = this;
    this.userPaused = false; this.wantPlay = true;
    if (this.web) {
      var r = this.ctx.state !== 'running' ? this.ctx.resume() : null;
      if (r && r.then) r.then(function () { self.emit(); }, function () { self.emit(); });
      this.crossTo(this.mood);
      this.applyMaster(0.8);
    } else {
      if (this.current && this.current.el && this.current.id === this.mood) {
        var p = this.current.el.play(); if (p && p.catch) p.catch(function () {});
        this.applyMaster();
      } else this.crossTo(this.mood);
    }
    this.emit();
  };
  // Try to start without a gesture. If the browser holds audio until the first
  // tap or key press, unlock() picks it up the moment that happens.
  P.autoplay = function () { if (!this.userPaused) this.play(); };
  P.unlock = function () {
    if (this.userPaused || !this.wantPlay) return;
    if (this.web) { if (this.ctx.state !== 'running') this.play(); }
    else if (!this.isAudible()) this.play();
  };
  P.pause = function () {
    var self = this;
    this.userPaused = true; this.wantPlay = false;
    if (this.web) {
      this.applyMaster(0.35);
      setTimeout(function () { if (!self.wantPlay && self.ctx.state === 'running') self.ctx.suspend().then(function () { self.emit(); }); }, 420);
    } else if (this.current && this.current.el) { clearInterval(this.fadeTimer); this.current.el.pause(); }
    this.emit();
  };
  P.toggle = function () { if (this.isAudible()) this.pause(); else this.play(); };
  P.setVolume = function (v) { this.volume = Math.max(0, Math.min(1, v)); if (this.volume > 0) this.muted = false; this.applyMaster(); this.emit(); };
  P.setMuted = function (m) { this.muted = !!m; this.applyMaster(0.2); this.emit(); };

  global.Underscore = Underscore;
})(window);
