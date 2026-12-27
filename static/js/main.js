// Unsplat project page: lazy autoplay, tabs, method-diagram stepper, synchronized comparison, BibTeX copy.
(function () {
  'use strict';
  var hasIO = 'IntersectionObserver' in window;
  // With reduced motion, nothing plays by itself; every video gets controls instead.
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function play(v) { if (calm) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function ensureSrc(v) {
    if (v.dataset.src && v.getAttribute('src') !== v.dataset.src) { v.src = v.dataset.src; v.load(); }
  }
  if (calm) document.querySelectorAll('video').forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; });

  // Videos marked .lazy load and play only while on screen.
  var observer = hasIO ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { ensureSrc(v); if (!v.closest('[hidden]')) play(v); }
      else if (!v.paused) v.pause();
    });
  }, { threshold: 0.25 }) : null;
  function watch(v) { if (observer) observer.observe(v); else { ensureSrc(v); play(v); } }
  document.querySelectorAll('video.lazy').forEach(watch);

  // Tabs
  document.querySelectorAll('[data-tabs]').forEach(function (tabs) {
    tabs.querySelectorAll('.seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        tabs.querySelectorAll('.seg button').forEach(function (x) { x.classList.toggle('active', x === b); });
        tabs.querySelectorAll('.pane').forEach(function (p) {
          var show = p.id === b.dataset.pane; p.hidden = !show;
          p.querySelectorAll('video').forEach(function (v) { if (show) { ensureSrc(v); play(v); } else v.pause(); });
        });
      });
    });
  });

  // Method diagram: buttons a-c spotlight their panel and show its text.
  // Boxes are percentages of method.png (2201 x 752): left, top, width, height.
  var BOX = { a: [1.2, 8.1, 98.8, 33.5], b: [1.1, 42.7, 78.3, 54.4], c: [80.6, 42.8, 19.4, 54.2] };
  document.querySelectorAll('[data-spot]').forEach(function (root) {
    var scope = root.closest('section') || document;
    var stage = root.querySelector('.spot-stage'), spot = stage.querySelector('.spot-box');
    var steps = Array.prototype.slice.call(scope.querySelectorAll('[data-spot-target]'));
    function select(k) {
      var r = BOX[k];
      spot.style.setProperty('--x', r[0] + '%'); spot.style.setProperty('--y', r[1] + '%');
      spot.style.setProperty('--w', r[2] + '%'); spot.style.setProperty('--h', r[3] + '%');
      stage.classList.add('on');
      steps.forEach(function (s) { s.setAttribute('aria-selected', s.dataset.spotTarget === k ? 'true' : 'false'); });
      scope.querySelectorAll('[data-step]').forEach(function (p) { p.classList.toggle('is-on', p.dataset.step === k); });
    }
    steps.forEach(function (s, i) {
      s.addEventListener('click', function () { select(s.dataset.spotTarget); });
      s.addEventListener('keydown', function (e) {
        var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = steps[(i + d + steps.length) % steps.length]; n.focus(); select(n.dataset.spotTarget);
      });
    });
    // first panel without the slide-in animation
    if (steps.length) { stage.classList.add('instant'); select(steps[0].dataset.spotTarget); void stage.offsetWidth; stage.classList.remove('instant'); }
  });

  // Side-by-side comparison. All videos follow the same camera path, so the other three
  // are locked to the first: seek on large drift, nudge the playback rate on small drift.
  var root = document.getElementById('cmp');
  var data = JSON.parse(document.getElementById('cmp-data').textContent);
  if (root && data) {
    var state = { s: 0, scene: 0, b: 0 };
    root.innerHTML = '<div class="controls">' +
      '<span class="label">Setting</span><div class="seg" data-k="s"></div>' +
      '<span class="label">Scene</span><div class="seg" data-k="scene"></div>' +
      '<span class="label">Budget</span><div class="seg" data-k="b"></div></div>' +
      '<div class="grid2 cmp-grid"></div>';
    var grid = root.querySelector('.cmp-grid'), slots = [];
    for (var i = 0; i < 4; i++) {
      var d = document.createElement('div'); d.className = 'slot' + (i === 0 ? ' ours' : '');
      d.innerHTML = '<div class="head"><span class="name"></span><span class="sub"></span></div>' +
        '<video muted loop playsinline preload="none"></video><div class="metrics"></div>';
      grid.appendChild(d); slots.push(d);
    }
    var vids = slots.map(function (d) { return d.querySelector('video'); });
    vids.forEach(function (v) { v.controls = calm; });
    var lead = vids[0], rest = vids.slice(1), visible = !hasIO, token = 0;
    function ready(v) {
      return new Promise(function (res) {
        if (v.readyState >= 3) return res();
        var done = function () { v.removeEventListener('canplay', done); res(); };
        v.addEventListener('canplay', done);
      });
    }
    function lock() {
      if (lead.paused) { rest.forEach(function (v) { v.playbackRate = 1; }); return; }
      rest.forEach(function (v) {
        if (v.paused) play(v);
        var drift = v.currentTime - lead.currentTime;
        if (Math.abs(drift) > 0.2) { v.currentTime = lead.currentTime; v.playbackRate = 1; }
        else if (Math.abs(drift) > 0.015) v.playbackRate = Math.max(0.9, Math.min(1.1, 1 - 2 * drift));
        else if (v.playbackRate !== 1) v.playbackRate = 1;
      });
      requestAnimationFrame(lock);
    }
    function start() {
      var my = ++token;
      vids.forEach(function (v) { v.pause(); ensureSrc(v); v.currentTime = 0; });
      if (calm) return;
      Promise.all(vids.map(ready)).then(function () {
        if (my !== token || !visible) return;
        vids.forEach(play); requestAnimationFrame(lock);
      });
    }
    lead.addEventListener('pause', function () { rest.forEach(function (v) { v.pause(); }); });
    if (hasIO) new IntersectionObserver(function (es) {
      var was = visible; visible = es[0].isIntersecting;
      if (visible && !was) start(); else if (!visible) { token++; vids.forEach(function (v) { v.pause(); }); }
    }, { threshold: 0.2 }).observe(grid);
    function buttons(k, labels, active) {
      var box = root.querySelector('.seg[data-k="' + k + '"]'); box.innerHTML = '';
      labels.forEach(function (t, j) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = t;
        if (j === active) b.className = 'active';
        b.addEventListener('click', function () { state[k] = j; if (k === 's') { state.scene = 0; state.b = Math.min(state.b, data.settings[j].budgets.length - 1); } render(); });
        box.appendChild(b);
      });
    }
    function render() {
      var S = data.settings[state.s], B = S.budgets[state.b], row = B.rows[state.scene];
      buttons('s', data.settings.map(function (x) { return x.name; }), state.s);
      buttons('scene', B.rows.map(function (r) { return 'Scene ' + r.scene; }), state.scene);
      buttons('b', S.budgets.map(function (x) { return (x.kind === 'flops' ? 'Matched FLOPs: ' : '') + x.label; }), state.b);
      row.cells.forEach(function (c, j) {
        var d = slots[j], v = vids[j];
        d.querySelector('.name').textContent = c.method;
        d.querySelector('.sub').textContent = c.sub;
        d.querySelector('.metrics').textContent = c.metrics;
        v.pause(); v.poster = c.poster; v.dataset.src = c.src;
        if (!visible) { v.removeAttribute('src'); v.load(); }
      });
      if (visible) start();
    }
    render();
  }

  // BibTeX copy
  document.querySelectorAll('.bib .copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.parentNode.querySelector('pre').textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () {
        b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500);
      }, function () { b.textContent = 'Select and copy'; });
    });
  });
})();
