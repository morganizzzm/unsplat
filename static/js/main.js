// Unsplat project page: lazy autoplay, tabs, synchronized comparison, BibTeX copy.
(function () {
  'use strict';
  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  function ensureSrc(v) {
    if (v.dataset.src && v.getAttribute('src') !== v.dataset.src) { v.src = v.dataset.src; v.load(); }
  }
  // Videos marked .lazy load and play only while on screen.
  var observer = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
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

  // Side-by-side comparison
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
    var visible = false;
    if (observer) new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      vids.forEach(function (v) { if (visible) { ensureSrc(v); play(v); } else v.pause(); });
    }, { threshold: 0.2 }).observe(grid); else visible = true;
    vids[0].addEventListener('timeupdate', function () {
      vids.slice(1).forEach(function (v) { if (!v.paused && Math.abs(v.currentTime - vids[0].currentTime) > 0.15) v.currentTime = vids[0].currentTime; });
    });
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
        if (visible) { ensureSrc(v); v.currentTime = 0; play(v); } else { v.removeAttribute('src'); v.load(); }
      });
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
