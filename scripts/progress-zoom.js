(function () {
  var sec = document.getElementById("timeline");
  var tl = sec && sec.querySelector(".tl");
  var axis = tl && tl.querySelector(".tl-axis .track");
  if (!axis) { return; }
  var grid = tl.querySelector(".grid");
  var from = Date.parse(sec.getAttribute("data-from")) / 1000;
  var span = Date.parse(sec.getAttribute("data-to")) / 1000 - from;
  // The window is one minute at the most zoom.
  var zmax = Math.min(200, span / 60);
  if (!(zmax >= 2)) { return; }
  var days = new Date(from * 1000).toDateString() !== new Date((from + span) * 1000).toDateString();
  var z = 1, x = 0, queued = false;
  var copy = function (n) { return n.cloneNode(true); };
  var axis0 = [].slice.call(axis.childNodes).map(copy);
  var grid0 = grid ? [].slice.call(grid.childNodes).map(copy) : [];
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  };
  var dur = function (s) {
    s = Math.round(s);
    if (s >= 3600) { return Math.floor(s / 3600) + "h " + Math.floor(s % 3600 / 60) + "m " + s % 60 + "s"; }
    return s >= 60 ? Math.floor(s / 60) + "m " + s % 60 + "s" : s + "s";
  };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var capture = function (node, id) { try { node.setPointerCapture(id); } catch (e) { /* not a live pointer */ } };

  // One pair of CSS variables moves the bars of every row.
  tl.querySelectorAll(".tl-row .track").forEach(function (t) {
    var w = el("div", "zw");
    while (t.firstChild) { w.appendChild(t.firstChild); }
    t.appendChild(w);
  });

  var row = el("div", "ovrow");
  var lbl = el("div", "lbl ovlbl");
  lbl.appendChild(el("span", null, "Overview"));
  var btns = el("div", "zbtns");
  var button = function (text, label, fn) {
    var b = el("button", null, text);
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    b.addEventListener("click", fn);
    btns.appendChild(b);
    return b;
  };
  var bOut = button("\u2212", "Zoom out", function () { zoomAt(0.5, 0.5); });
  var bIn = button("+", "Zoom in", function () { zoomAt(2, 0.5); });
  var bFit = button("Fit", "Show the whole run", function () { set(1, 0); });
  lbl.appendChild(btns);

  var ov = el("div", "ov");
  var strips = el("div", "ov-rows");
  var lanes = el("div", "ov-lanes");
  lanes.setAttribute("aria-hidden", "true");
  var kinds = ["seg", "write", "review", "work", "wait"];
  tl.querySelectorAll(".tl-row, .tl-grp").forEach(function (r) {
    if (r.classList.contains("tl-grp")) {
      if (r.classList.contains("ph-major")) { lanes.appendChild(el("div", "ov-gap")); }
      return;
    }
    var s = el("div", "ov-r");
    r.querySelectorAll(".bar").forEach(function (b) {
      var k = kinds.filter(function (c) { return b.classList.contains(c); })[0];
      if (!k) { return; }
      var m = el("i", "ob " + k);
      m.style.left = b.style.left;
      m.style.width = b.style.width;
      s.appendChild(m);
    });
    lanes.appendChild(s);
  });
  // Rows of 1 to 3 px, so the strip stays near 56 px high.
  lanes.style.setProperty("--oh", clamp(Math.floor(56 / Math.max(1, lanes.childNodes.length)), 1, 3) + "px");
  var shL = el("div", "ov-shade l"), shR = el("div", "ov-shade r");
  var win = el("div", "ov-win");
  var hL = el("i", "ov-h l"), hR = el("i", "ov-h r");
  win.tabIndex = 0;
  win.setAttribute("role", "slider");
  win.setAttribute("aria-label", "Part of the run in view");
  win.setAttribute("aria-valuemin", "0");
  win.setAttribute("aria-valuemax", "100");
  win.appendChild(hL);
  win.appendChild(hR);
  [lanes, shL, shR, win].forEach(function (n) { strips.appendChild(n); });
  var oax = el("div", "ov-axis");
  oax.setAttribute("aria-hidden", "true");
  axis0.forEach(function (n) { oax.appendChild(copy(n)); });
  ov.appendChild(strips);
  ov.appendChild(oax);
  var read = el("div", "tnote ovread");
  [lbl, ov, read].forEach(function (n) { row.appendChild(n); });
  tl.parentNode.insertBefore(row, tl.nextSibling);
  var hint = sec.querySelector(".hint");
  if (hint) {
    hint.textContent += " To zoom in on a time, pinch, turn the wheel with Ctrl held, or double-click. Drag the chart, or the frame in the overview, to move.";
  }

  var steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800, 604800];
  var label = function (v, st) {
    var o = {hour: "2-digit", minute: "2-digit"};
    if (st < 60) { o.second = "2-digit"; }
    if (days) { o.month = "short"; o.day = "numeric"; }
    return new Date(v * 1000).toLocaleString([], o);
  };
  var ticks = function () {
    if (z === 1) {
      axis.replaceChildren.apply(axis, axis0.map(copy));
      if (grid) { grid.replaceChildren.apply(grid, grid0.map(copy)); }
      return;
    }
    var s = from + x * span, w = span / z;
    var n = clamp(Math.floor(axis.clientWidth / 90), 2, 10);
    var off = -new Date(s * 1000).getTimezoneOffset() * 60;
    var st = steps.filter(function (q) { return Math.floor((s + w + off) / q) - Math.ceil((s + off) / q) + 1 <= n; })[0] || steps[steps.length - 1];
    var a = [], g = [];
    for (var v = Math.ceil((s + off) / st) * st - off; v <= s + w; v += st) {
      var p = (v - s) / w * 100;
      var t = el("time", "tick" + (p < 6 ? " first" : p > 94 ? " last" : ""), label(v, st));
      t.style.left = p + "%";
      a.push(t);
      var i = el("i");
      i.style.left = p + "%";
      g.push(i);
    }
    axis.replaceChildren.apply(axis, a);
    if (grid) { grid.replaceChildren.apply(grid, g); }
  };
  var render = function () {
    queued = false;
    tl.style.setProperty("--z", z);
    tl.style.setProperty("--x", x);
    tl.classList.toggle("zoomed", z > 1);
    ticks();
    var l = x * 100, w = 100 / z;
    win.style.left = l + "%";
    win.style.width = w + "%";
    shL.style.width = l + "%";
    shR.style.left = l + w + "%";
    var text = z === 1 ? "Whole run, " + dur(span) : dur(span / z) + " in view, " + Math.round(z * 10) / 10 + "\u00d7";
    read.textContent = text;
    win.setAttribute("aria-valuetext", text);
    win.setAttribute("aria-valuenow", String(Math.round(l)));
    bOut.disabled = bFit.disabled = z === 1;
    bIn.disabled = z >= zmax;
  };
  var later = function () {
    if (!queued) { queued = true; requestAnimationFrame(render); }
  };
  // `nx`: the start of the window, as a fraction of the run.
  var set = function (nz, nx) {
    nz = clamp(nz, 1, zmax);
    if (nz < 1.001) { nz = 1; }
    z = nz;
    x = z === 1 ? 0 : clamp(nx, 0, 1 - 1 / z);
    later();
  };
  // `at`: the fixed point, as a fraction of the visible track.
  var zoomAt = function (f, at) {
    var t = x + at / z, nz = clamp(z * f, 1, zmax);
    set(nz, t - at / nz);
  };
  var frac = function (cx) {
    var r = axis.getBoundingClientRect();
    return r.width > 0 ? clamp((cx - r.left) / r.width, 0, 1) : 0.5;
  };
  var ofrac = function (cx) {
    var r = strips.getBoundingClientRect();
    return r.width > 0 ? clamp((cx - r.left) / r.width, 0, 1) : 0.5;
  };

  tl.addEventListener("wheel", function (e) {
    var k = e.deltaMode === 1 ? 16 : 1;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      zoomAt(clamp(Math.exp(-e.deltaY * k * 0.006), 0.5, 2), frac(e.clientX));
    } else if (z > 1 && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) {
      e.preventDefault();
      var d = e.deltaX || e.deltaY;
      set(z, x + d * k / axis.clientWidth / z);
    }
  }, {passive: false});
  var g0 = 1;
  tl.addEventListener("gesturestart", function (e) { e.preventDefault(); g0 = z; });
  tl.addEventListener("gesturechange", function (e) {
    e.preventDefault();
    zoomAt(g0 * e.scale / z, frac(e.clientX));
  });
  tl.addEventListener("dblclick", function (e) {
    if (!e.target.closest(".track")) { return; }
    e.preventDefault();
    zoomAt(e.shiftKey ? 0.5 : 2, frac(e.clientX));
  });
  var pan = null;
  tl.addEventListener("pointerdown", function (e) {
    if (z === 1 || e.button !== 0 || !e.target.closest(".track")) { return; }
    pan = {id: e.pointerId, cx: e.clientX, x: x, w: axis.clientWidth, moved: false};
  });
  var endPan = function (e) {
    if (pan && e.pointerId === pan.id) { pan = null; tl.classList.remove("panning"); }
  };
  tl.addEventListener("pointermove", function (e) {
    if (!pan || e.pointerId !== pan.id) { return; }
    if (e.buttons === 0) { endPan(e); return; }
    if (!pan.moved) {
      if (Math.abs(e.clientX - pan.cx) <= 3) { return; }
      // Capture only on a drag, so a click or double-click still reaches its target.
      pan.moved = true;
      capture(tl, e.pointerId);
      tl.classList.add("panning");
    }
    set(z, pan.x - (e.clientX - pan.cx) / pan.w / z);
  });
  tl.addEventListener("pointerup", endPan);
  tl.addEventListener("pointercancel", endPan);

  var od = null;
  var range = function (a, b) {
    var w = Math.max(b - a, 1 / zmax);
    set(1 / w, a);
  };
  strips.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) { return; }
    e.preventDefault();
    var mode = e.target === hL ? "l" : e.target === hR ? "r" : e.target === win && z > 1 ? "pan" : "new";
    od = {id: e.pointerId, mode: mode, f: ofrac(e.clientX), cx: e.clientX, a: x, b: x + 1 / z, moved: false};
    capture(strips, e.pointerId);
    win.focus({preventScroll: true});
  });
  strips.addEventListener("pointermove", function (e) {
    if (!od || e.pointerId !== od.id) { return; }
    if (Math.abs(e.clientX - od.cx) > 3) { od.moved = true; }
    var f = ofrac(e.clientX), min = 1 / zmax;
    if (od.mode === "pan") { set(z, od.a + f - od.f); }
    else if (od.mode === "l") { range(Math.min(f, od.b - min), od.b); }
    else if (od.mode === "r") { range(od.a, Math.max(f, od.a + min)); }
    else if (od.moved) { range(Math.min(od.f, f), Math.max(od.f, f)); }
  });
  var endOd = function (e) {
    if (!od || e.pointerId !== od.id) { return; }
    if (od.mode === "new" && !od.moved) { set(z, od.f - 0.5 / z); }
    od = null;
  };
  strips.addEventListener("pointerup", endOd);
  strips.addEventListener("pointercancel", endOd);
  strips.addEventListener("dblclick", function () { set(1, 0); });
  win.addEventListener("keydown", function (e) {
    var w = 1 / z, step = e.shiftKey ? w : w / 10;
    switch (e.key) {
      case "ArrowLeft": set(z, x - step); break;
      case "ArrowRight": set(z, x + step); break;
      case "Home": set(z, 0); break;
      case "End": set(z, 1); break;
      case "+": case "=": zoomAt(2, 0.5); break;
      case "-": case "_": zoomAt(0.5, 0.5); break;
      case "0": set(1, 0); break;
      default: return;
    }
    e.preventDefault();
  });
  window.addEventListener("resize", later);
  render();
})();
