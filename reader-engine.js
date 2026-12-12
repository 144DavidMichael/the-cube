/*!
 * PageReader — the page-turning engine for The Cube.
 * Book format: { chapters:[{n,title,part,mood,start,pages}], pages:[{c, h} | {c, img, alt}] }
 * Text pages carry HTML in "h"; graphic novel pages carry an image in "img" and drop in unchanged.
 * (c) 2026 DavidMichael Music / A Dark Matter Productions
 */
(function (global) {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty', 'Twenty-One', 'Twenty-Two', 'Twenty-Three', 'Twenty-Four', 'Twenty-Five', 'Twenty-Six', 'Twenty-Seven', 'Twenty-Eight', 'Twenty-Nine', 'Thirty'];

  function PageReader(o) {
    this.book = o.book; this.audio = o.audio; this.key = o.storageKey || 'reader';
    this.unit = o.unit || 'Chapter';
    this.i = 0; this.open = false;
    this.saved = this.load();
    this.byPage = [];
    var self = this;
    this.book.chapters.forEach(function (c, k) { for (var j = 0; j < c.pages; j++) self.byPage[c.start + j] = k; });
    this.n = this.book.pages.length;
  }
  var P = PageReader.prototype;

  P.load = function () { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return {}; } };
  P.save = function (extra) {
    var s = this.load(); s.page = this.i; s.at = Date.now();
    if (extra) for (var k in extra) s[k] = extra[k];
    try { localStorage.setItem(this.key, JSON.stringify(s)); } catch (e) {}
  };
  P.chapterOf = function (i) { return this.book.chapters[this.byPage[i]]; };

  P.init = function () {
    var self = this, b = this.book;
    // contents drawer
    var html = '', lastPart = null;
    b.chapters.forEach(function (c, k) {
      if (c.part && c.part !== lastPart) { html += '<li class="part">' + esc(c.part) + '</li>'; lastPart = c.part; }
      html += '<li><button type="button" data-ch="' + k + '"><span class="no">' + c.n + '</span><span class="tt">' + esc(c.title) + '</span></button></li>';
    });
    $('tocList').innerHTML = html;
    $('tocList').addEventListener('click', function (e) {
      var t = e.target.closest('[data-ch]'); if (!t) return;
      self.closeToc(); self.go(b.chapters[+t.getAttribute('data-ch')].start, 1);
    });
    $('tocBtn').addEventListener('click', function () { self.toggleToc(); });
    $('tocClose').addEventListener('click', function () { self.closeToc(); });
    $('scrim').addEventListener('click', function () { self.closeToc(); });
    $('prevBtn').addEventListener('click', function () { self.prev(); });
    $('nextBtn').addEventListener('click', function () { self.next(); });
    $('zonePrev').addEventListener('click', function () { self.prev(); });
    $('zoneNext').addEventListener('click', function () { self.next(); });
    $('page').addEventListener('click', function (e) {
      if (e.target.closest('[data-restart]')) { self.go(0, -1); }
      if (e.target.closest('[data-toc]')) { self.toggleToc(); }
    });
    // keyboard
    document.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'Escape') { self.closeToc(); return; }
      if (!self.open) { if (e.key === 'Enter' && e.target === document.body) self.start(); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); self.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); self.prev(); }
    });
    // swipe
    var sx = 0, sy = 0, st = 0;
    $('book').addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    $('book').addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Date.now() - st < 800 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) { if (dx < 0) self.next(); else self.prev(); }
    }, { passive: true });
    // text size
    var fs = this.saved.fs || 'm'; this.setFs(fs);
    document.querySelectorAll('[data-fs]').forEach(function (btn) {
      btn.addEventListener('click', function () { self.setFs(btn.getAttribute('data-fs')); self.save({ fs: self.fs }); });
    });
    // cover
    $('startBtn').addEventListener('click', function () { self.start(0); });
    var sp = this.saved.page | 0;
    if (sp > 0 && sp < this.n) {
      var c = this.chapterOf(sp);
      $('contBtn').hidden = false;
      $('contInfo').textContent = this.unit + ' ' + c.n + ' \u00b7 page ' + (sp + 1) + ' of ' + this.n;
      $('contBtn').addEventListener('click', function () { self.start(sp); });
    }
    $('coverToc').addEventListener('click', function () { self.toggleToc(); });
    $('homeTitle').addEventListener('click', function (e) { if (self.open) { e.preventDefault(); self.showCover(); } });
    // deep link: #page-12
    var m = /^#page-(\d+)$/.exec(location.hash);
    this.i = m ? Math.max(0, Math.min(this.n - 1, (+m[1]) - 1)) : (sp > 0 && sp < this.n ? sp : 0);
    if (this.audio) this.audio.setMood(this.chapterOf(this.i).mood);
    if (m) this.start(this.i);
    window.addEventListener('hashchange', function () {
      var h = /^#page-(\d+)$/.exec(location.hash); if (!h) return;
      var t = Math.max(0, Math.min(self.n - 1, (+h[1]) - 1));
      if (!self.open) self.start(t); else if (t !== self.i) self.go(t, t > self.i ? 1 : -1);
    });
  };

  P.setFs = function (fs) {
    this.fs = fs; document.documentElement.setAttribute('data-fs', fs);
    document.querySelectorAll('[data-fs]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-fs') === fs ? 'true' : 'false'); });
  };
  P.start = function (i) {
    if (this.audio) this.audio.play();
    this.open = true;
    document.body.classList.remove('on-cover'); document.body.classList.add('reading');
    $('cover').hidden = true; $('book').hidden = false;
    this.go(i == null ? this.i : i, 0);
  };
  P.showCover = function () {
    this.open = false; this.closeToc();
    document.body.classList.add('on-cover'); document.body.classList.remove('reading');
    $('cover').hidden = false; $('book').hidden = true;
    var c = this.chapterOf(this.i);
    if (this.i > 0) { $('contBtn').hidden = false; $('contInfo').textContent = this.unit + ' ' + c.n + ' \u00b7 page ' + (this.i + 1) + ' of ' + this.n; }
    window.scrollTo(0, 0);
  };
  P.toggleToc = function () { if (document.body.classList.contains('toc-open')) this.closeToc(); else this.openToc(); };
  P.openToc = function () {
    document.body.classList.add('toc-open'); $('toc').setAttribute('aria-hidden', 'false'); $('tocBtn').setAttribute('aria-expanded', 'true');
    var k = this.byPage[this.i];
    document.querySelectorAll('#tocList [data-ch]').forEach(function (b) { b.classList.toggle('cur', +b.getAttribute('data-ch') === k); });
    var cur = document.querySelector('#tocList .cur'); if (cur) { cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: 'center' }); }
  };
  P.closeToc = function () { document.body.classList.remove('toc-open'); $('toc').setAttribute('aria-hidden', 'true'); $('tocBtn').setAttribute('aria-expanded', 'false'); };
  P.next = function () { if (this.i < this.n - 1) this.go(this.i + 1, 1); };
  P.prev = function () { if (this.i > 0) this.go(this.i - 1, -1); };

  P.renderPage = function (i) {
    var p = this.book.pages[i], c = this.chapterOf(i), out = '';
    if (i === c.start) {
      out += '<header class="opener">' + (c.part ? '<p class="part">' + esc(c.part) + '</p>' : '') +
        '<p class="chno">' + this.unit + ' ' + (WORDS[c.n] || c.n) + '</p><h2>' + esc(c.title) + '</h2><div class="orn" aria-hidden="true"></div></header>';
    }
    if (p.img) out += '<figure class="panel"><img src="' + esc(p.img) + '" alt="' + esc(p.alt || '') + '"></figure>';
    else out += '<div class="prose' + (i === c.start ? ' first' : '') + '">' + p.h + '</div>';
    if (i === this.n - 1) {
      out += '<div class="fin"><p class="end">The End</p><div class="orn" aria-hidden="true"></div>' +
        '<p class="fin-actions"><a class="btn solid" href="index.html">Back to Home</a> <button type="button" class="btn" data-restart>Read again</button></p></div>';
    } else if (i === c.start + c.pages - 1) {
      out += '<p class="chend" aria-hidden="true">&#9671;</p>';
    }
    return out;
  };

  P.go = function (i, dir) {
    var self = this;
    i = Math.max(0, Math.min(this.n - 1, i));
    this.i = i;
    var c = this.chapterOf(i), pg = $('page');
    pg.className = 'page' + (dir > 0 ? ' in-next' : dir < 0 ? ' in-prev' : ' in-fade');
    pg.innerHTML = this.renderPage(i);
    void pg.offsetWidth;
    pg.className = 'page shown';
    $('whereCh').textContent = this.unit + ' ' + c.n;
    $('whereTitle').textContent = c.title;
    $('pageNum').textContent = 'Page ' + (i + 1) + ' of ' + this.n;
    $('pageNumS').textContent = (i + 1) + ' / ' + this.n;
    $('prog').style.width = ((i + 1) / this.n * 100).toFixed(2) + '%';
    $('progress').setAttribute('aria-valuenow', String(i + 1));
    $('prevBtn').disabled = i === 0; $('nextBtn').disabled = i === this.n - 1;
    $('zonePrev').hidden = i === 0; $('zoneNext').hidden = i === this.n - 1;
    document.title = c.title + ' \u2014 ' + this.book.title;
    if (history.replaceState) history.replaceState(null, '', '#page-' + (i + 1));
    window.scrollTo(0, 0);
    if (this.audio) {
      this.audio.setMood(c.mood);
      var nc = this.book.chapters[this.byPage[i] + 1];
      if (nc && i >= c.start + c.pages - 2) this.audio.prefetch(nc.mood);
    }
    this.save();
  };

  global.PageReader = PageReader;
})(window);
