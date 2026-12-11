/* eduEnroll – small SVG charts for the admin dashboard (js/charts.js). No library.
   Each function returns HTML for a width in pixels; the page draws them again when the space changes.
   Rules followed (from the data-viz guidance):
   - colours come from the --viz-1 … --viz-5 tokens, in order; text always uses text colours
   - thin marks: 2px lines, bars at most 24px wide with a 4px rounded end, 2px surface gaps and rings
   - one y-axis per chart; light 1px gridlines; a legend for two or more series
   - every chart has a hover/focus tooltip, and a table of its numbers for people who can't see it
   Labels come from teachers' course names, so they're escaped, and tooltips are filled with textContent. */
"use strict";

const Charts = {
  /* 0, 5, 10 … a clean top for the y-axis, and the step between ticks */
  scale: function (max, ticks) {
    ticks = ticks || 4;
    if (!max || max <= 0) return { top: ticks, step: 1 };
    const raw = max / ticks, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag; }).find(function (s) { return s >= raw; });
    const s = step < 1 ? 1 : step;
    return { top: s * ticks, step: s };
  },
  compact: function (n) { return n >= 1e6 ? +(n / 1e6).toFixed(1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : n.toLocaleString("en-AU"); },
  esc: function (t) { return escapeHTML(String(t)); },
  /* A tooltip's lines: [[value, label, colour slot or ""], …], kept as JSON in data-tip */
  tip: function (title, rows) { return " data-tip='" + this.esc(JSON.stringify({ t: title, r: rows })).replace(/'/g, "&#39;") + "'"; },
  table: function (caption, heads, rows) {
    return '<details class="viz-table"><summary>Show the numbers</summary><div class="table-wrap"><table><caption class="visually-hidden">' + this.esc(caption) + "</caption><thead><tr>" + heads.map(function (h, i) { return '<th scope="col"' + (i ? ' class="num"' : "") + ">" + Charts.esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? '<td class="num">' + Charts.esc(c) + "</td>" : '<th scope="row">' + Charts.esc(c) + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div></details>";
  },
  legend: function (items, kind) {
    return '<ul class="viz-legend">' + items.map(function (s) { return '<li><i class="viz-key viz-key--' + (kind || "line") + " viz-s" + s.slot + '" aria-hidden="true"></i>' + Charts.esc(s.name) + "</li>"; }).join("") + "</ul>";
  },
  /* A rounded-top column/bar path, square at the baseline */
  col: function (x, y, w, h) {
    if (h <= 0) return "";
    const r = Math.min(4, w / 2, h);
    return "M" + x + "," + (y + h) + "V" + (y + r) + "Q" + x + "," + y + " " + (x + r) + "," + y + "H" + (x + w - r) + "Q" + (x + w) + "," + y + " " + (x + w) + "," + (y + r) + "V" + (y + h) + "Z";
  },

  /* ---------- Line chart: trend over time, one or more series ----------
     o: { labels: [..], series: [{ name, slot, values: [..] }], format(v), height, caption } */
  line: function (o, width) {
    const H = o.height || 240, m = { l: 44, r: 16, t: 14, b: 28 }, W = Math.max(260, width), iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.labels.length;
    const max = Math.max.apply(null, o.series.reduce(function (a, s) { return a.concat(s.values); }, [0])), sc = this.scale(max), f = o.format || this.compact;
    const x = function (i) { return m.l + (n === 1 ? iw / 2 : i * iw / (n - 1)); }, y = function (v) { return m.t + ih - v / sc.top * ih; };
    let svg = '<svg class="viz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + this.esc(o.caption) + '">';
    for (let v = 0; v <= sc.top + 1e-9; v += sc.step) svg += '<line class="viz-gridline" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="viz-tick" x="' + (m.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + this.esc(f(v)) + "</text>";
    const every = Math.ceil(n / Math.max(2, Math.floor(iw / 70)));
    o.labels.forEach(function (l, i) { if (i === n - 1 || (i % every === 0 && n - 1 - i >= every * 0.75)) svg += '<text class="viz-tick" x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? "start" : i === n - 1 ? "end" : "middle") + '">' + Charts.esc(l) + "</text>"; });
    const one = o.series.length === 1;
    o.series.forEach(function (s) {
      const pts = s.values.map(function (v, i) { return x(i) + "," + y(v); });
      if (one) svg += '<path class="viz-area viz-s' + s.slot + '" d="M' + x(0) + "," + y(0) + "L" + pts.join("L") + "L" + x(n - 1) + "," + y(0) + 'Z"/>';
      svg += '<polyline class="viz-line viz-s' + s.slot + '" points="' + pts.join(" ") + '"/>';
    });
    /* End dots, and end labels only while they don't collide */
    const ends = o.series.map(function (s) { return { s: s, y: y(s.values[n - 1]) }; });
    const clash = ends.some(function (a, i) { return ends.some(function (b, j) { return i !== j && Math.abs(a.y - b.y) < 16; }); });
    ends.forEach(function (e) { svg += '<circle class="viz-dot viz-s' + e.s.slot + '" cx="' + x(n - 1) + '" cy="' + e.y + '" r="4"/>'; });
    if (!clash && o.series.length <= 4 && W > 420) ends.forEach(function (e) { svg += '<text class="viz-end" x="' + (x(n - 1) - 8) + '" y="' + (e.y - 9) + '" text-anchor="end">' + Charts.esc(f(e.s.values[n - 1])) + "</text>"; });
    svg += '<line class="viz-cross" x1="0" x2="0" y1="' + m.t + '" y2="' + (m.t + ih) + '" hidden/>';
    o.series.forEach(function (s) { svg += '<circle class="viz-hover-dot viz-s' + s.slot + '" r="4" cx="0" cy="0" hidden/>'; });
    svg += '<rect class="viz-hit" role="img" x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '" tabindex="0" aria-label="' + this.esc(o.caption) + ': use the left and right arrow keys to read each point"/></svg>';
    const data = { x: o.labels.map(function (l, i) { return x(i); }), labels: o.labels, series: o.series.map(function (s) { return { name: s.name, slot: s.slot, values: s.values, y: s.values.map(y), shown: s.values.map(f) }; }) };
    return '<div class="viz-plot viz-plot--line" data-line=\'' + this.esc(JSON.stringify(data)).replace(/'/g, "&#39;") + "'>" + svg + "</div>" +
      (one ? "" : this.legend(o.series, "line")) +
      this.table(o.caption, [o.labelHead || "Date"].concat(o.series.map(function (s) { return s.name; })), o.labels.map(function (l, i) { return [l].concat(o.series.map(function (s) { return f(s.values[i]); })); }));
  },

  /* ---------- Columns: one series over time ---------- */
  columns: function (o, width) {
    const H = o.height || 220, m = { l: 64, r: 12, t: 22, b: 28 }, W = Math.max(260, width), iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.labels.length;
    const max = Math.max.apply(null, o.values.concat(0)), sc = this.scale(max), f = o.format || this.compact, band = iw / n, bw = Math.min(24, band * 0.6);
    const y = function (v) { return m.t + ih - v / sc.top * ih; };
    let svg = '<svg class="viz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + this.esc(o.caption) + '">';
    for (let v = 0; v <= sc.top + 1e-9; v += sc.step) svg += '<line class="viz-gridline" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="viz-tick" x="' + (m.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + this.esc(f(v)) + "</text>";
    const top = o.values.indexOf(max), every = Math.ceil(n / Math.max(2, Math.floor(iw / 60)));
    o.values.forEach(function (v, i) {
      const cx = m.l + band * i + band / 2;
      svg += '<g class="viz-mark" tabindex="0"' + Charts.tip(o.labels[i], [[f(v), o.name, 1]]) + '><rect class="viz-hit-bar" x="' + (m.l + band * i) + '" y="' + m.t + '" width="' + band + '" height="' + ih + '"/><path class="viz-bar viz-s1" d="' + Charts.col(cx - bw / 2, y(v), bw, y(0) - y(v)) + '"/></g>';
      if (i === top && v > 0) svg += '<text class="viz-end" x="' + cx + '" y="' + (y(v) - 6) + '" text-anchor="middle">' + Charts.esc(f(v)) + "</text>";
      if (i === n - 1 || (i % every === 0 && n - 1 - i >= every * 0.75)) svg += '<text class="viz-tick" x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' + Charts.esc(o.labels[i]) + "</text>";
    });
    svg += "</svg>";
    return '<div class="viz-plot">' + svg + "</div>" + this.table(o.caption, [o.labelHead || "Week", o.name], o.labels.map(function (l, i) { return [l, f(o.values[i])]; }));
  },

  /* ---------- Meter list: each row against its own limit (seats filled) ----------
     rows: [{ name, value, max, note }] */
  meters: function (o) {
    return '<ul class="viz-meters">' + o.rows.map(function (r) {
      const pct = r.max ? Math.min(100, Math.round(r.value / r.max * 100)) : 0, tone = pct >= 100 ? " is-full" : pct >= 85 ? " is-high" : "";
      return '<li class="viz-mark" tabindex="0"' + Charts.tip(r.name, [[r.value + " of " + r.max, "seats taken", ""], [pct + "%", "full", ""]]) + '><span class="viz-meter-name">' + Charts.esc(r.name) + '</span><span class="viz-meter' + tone + '" aria-hidden="true"><i style="width:' + pct + '%"></i></span><span class="viz-meter-num">' + pct + "%</span></li>";
    }).join("") + "</ul>" + this.table(o.caption, ["Course", "Seats taken", "Seats", "Full"], o.rows.map(function (r) { return [r.name, r.value, r.max, (r.max ? Math.round(r.value / r.max * 100) : 0) + "%"]; }));
  },

  /* ---------- Tall segmented bar: one whole split into parts (money by status) ----------
     parts: [{ name, value, slot }] */
  split: function (o) {
    const total = o.parts.reduce(function (s, p) { return s + p.value; }, 0), f = o.format || this.compact;
    if (!total) return '<p class="text-muted">' + this.esc(o.empty || "Nothing yet.") + "</p>";
    return '<div class="viz-split" role="img" aria-label="' + this.esc(o.caption + ": " + o.parts.filter(function (p) { return p.value; }).map(function (p) { return p.name + " " + f(p.value); }).join(", ")) + '">' + o.parts.filter(function (p) { return p.value; }).map(function (p) {
      const pct = Math.round(p.value / total * 100);
      return '<span class="viz-part viz-s' + p.slot + ' viz-mark" tabindex="0" style="flex-grow:' + p.value + '"' + Charts.tip(p.name, [[f(p.value), "", ""], [pct + "%", "of all fees", ""]]) + ">" + (pct >= 12 ? '<b class="viz-part-label viz-on-' + p.slot + '">' + pct + "%</b>" : "") + "</span>";
    }).join("") + "</div>" + this.legend(o.parts.filter(function (p) { return p.value; }), "box") +
      this.table(o.caption, ["Status", "Amount", "Share"], o.parts.map(function (p) { return [p.name, f(p.value), Math.round(p.value / total * 100) + "%"]; }));
  },

  /* ---------- Ranked bars: compare parts, largest first, one hue ---------- */
  ranked: function (o) {
    const max = Math.max.apply(null, o.rows.map(function (r) { return r.value; }).concat(1)), f = o.format || this.compact;
    return '<ul class="viz-ranked">' + o.rows.map(function (r) {
      return '<li class="viz-mark" tabindex="0"' + Charts.tip(r.name, [[f(r.value), o.unit, 1]]) + '><span class="viz-rank-name">' + Charts.esc(r.name) + '</span><span class="viz-rank-track" aria-hidden="true"><i class="viz-s1" style="width:' + Math.max(r.value ? 2 : 0, r.value / max * 100) + '%"></i></span><span class="viz-rank-num">' + Charts.esc(f(r.value)) + "</span></li>";
    }).join("") + "</ul>" + this.table(o.caption, [o.head || "Name", o.unit], o.rows.map(function (r) { return [r.name, f(r.value)]; }));
  },

  /* ---------- Sparkline for a stat tile: de-emphasis grey, the latest point in the accent ---------- */
  spark: function (values) {
    if (!values || values.length < 2) return "";
    const W = 96, H = 28, max = Math.max.apply(null, values.concat(1)), n = values.length;
    const pts = values.map(function (v, i) { return (2 + i * (W - 4) / (n - 1)).toFixed(1) + "," + (H - 3 - v / max * (H - 6)).toFixed(1); });
    const last = pts[n - 1].split(",");
    return '<svg class="viz-spark" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><polyline points="' + pts.join(" ") + '"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="3"/></svg>';
  },

  /* ---------- Hover and keyboard: one tooltip per chart card ---------- */
  bind: function (root) {
    if (root.dataset.vizBound) return;
    root.dataset.vizBound = "1";
    function tipFor(el) {
      const card = el.closest(".viz-card") || root;
      let t = card.querySelector(".viz-tip");
      if (!t) { t = document.createElement("div"); t.className = "viz-tip"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); card.appendChild(t); }
      return t;
    }
    function fill(t, d) {
      t.textContent = "";
      const h = document.createElement("p"); h.className = "viz-tip-title"; h.textContent = d.t; t.appendChild(h);
      d.r.forEach(function (r) {
        const row = document.createElement("p"), b = document.createElement("b"), s = document.createElement("span");
        if (r[2]) { const k = document.createElement("i"); k.className = "viz-key viz-key--line viz-s" + r[2]; row.appendChild(k); }
        b.textContent = r[0]; s.textContent = r[1]; row.appendChild(b); if (r[1]) row.appendChild(s); t.appendChild(row);
      });
    }
    function place(t, el, px, py) {
      const card = el.closest(".viz-card") || root, c = card.getBoundingClientRect(), r = el.getBoundingClientRect();
      const x = px !== undefined ? px : r.left + r.width / 2, y = py !== undefined ? py : r.top;
      t.hidden = false;
      t.style.left = Math.max(4, Math.min(c.width - t.offsetWidth - 4, x - c.left - t.offsetWidth / 2)) + "px";
      t.style.top = Math.max(4, y - c.top - t.offsetHeight - 10) + "px";
    }
    function hide(card) { const t = card && card.querySelector(".viz-tip"); if (t) t.hidden = true; root.querySelectorAll(".viz-mark.is-on").forEach(function (m) { m.classList.remove("is-on"); }); }
    function showMark(el, e) {
      const d = JSON.parse(el.getAttribute("data-tip")), t = tipFor(el);
      root.querySelectorAll(".viz-mark.is-on").forEach(function (m) { if (m !== el) m.classList.remove("is-on"); });
      el.classList.add("is-on"); fill(t, d); place(t, el, e && e.clientX, e && e.clientY);
    }
    /* Line charts: a crosshair snaps to the nearest date and lists every series */
    function showLine(plot, i) {
      const d = JSON.parse(plot.getAttribute("data-line")), svg = plot.querySelector("svg"), cross = svg.querySelector(".viz-cross"), dots = svg.querySelectorAll(".viz-hover-dot");
      i = Math.max(0, Math.min(d.x.length - 1, i)); plot.dataset.at = i;
      cross.setAttribute("x1", d.x[i]); cross.setAttribute("x2", d.x[i]); cross.hidden = false;
      d.series.forEach(function (s, k) { dots[k].setAttribute("cx", d.x[i]); dots[k].setAttribute("cy", s.y[i]); dots[k].hidden = false; });
      const t = tipFor(plot); fill(t, { t: d.labels[i], r: d.series.map(function (s) { return [s.shown[i], s.name, s.slot]; }) });
      const r = svg.getBoundingClientRect(); place(t, plot, r.left + d.x[i], r.top + Math.min.apply(null, d.series.map(function (s) { return s.y[i]; })));
    }
    function lineIndex(plot, e) { const d = JSON.parse(plot.getAttribute("data-line")), r = plot.querySelector("svg").getBoundingClientRect(), px = e.clientX - r.left; let best = 0; d.x.forEach(function (x, i) { if (Math.abs(x - px) < Math.abs(d.x[best] - px)) best = i; }); return best; }
    function hideLine(plot) { const svg = plot.querySelector("svg"); svg.querySelector(".viz-cross").hidden = true; svg.querySelectorAll(".viz-hover-dot").forEach(function (x) { x.hidden = true; }); hide(plot.closest(".viz-card")); }
    root.addEventListener("pointermove", function (e) {
      const plot = e.target.closest(".viz-plot--line"); if (plot && e.target.closest(".viz-hit")) { showLine(plot, lineIndex(plot, e)); return; }
      const m = e.target.closest("[data-tip]"); if (m) showMark(m, e);
    });
    root.addEventListener("pointerout", function (e) {
      const from = e.target.closest(".viz-plot--line, [data-tip]"); if (!from || (e.relatedTarget && from.contains(e.relatedTarget))) return;
      if (from.matches(".viz-plot--line")) hideLine(from); else hide(from.closest(".viz-card"));
    });
    root.addEventListener("focusin", function (e) {
      const plot = e.target.closest(".viz-plot--line"); if (plot && e.target.matches(".viz-hit")) { showLine(plot, +(plot.dataset.at || JSON.parse(plot.getAttribute("data-line")).x.length - 1)); return; }
      const m = e.target.closest("[data-tip]"); if (m) showMark(m);
    });
    root.addEventListener("focusout", function (e) { const plot = e.target.closest(".viz-plot--line"); if (plot) hideLine(plot); else if (e.target.closest("[data-tip]")) hide(e.target.closest(".viz-card")); });
    root.addEventListener("keydown", function (e) {
      const plot = e.target.matches(".viz-hit") && e.target.closest(".viz-plot--line"); if (!plot) return;
      const n = JSON.parse(plot.getAttribute("data-line")).x.length, at = +(plot.dataset.at || n - 1), to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return; e.preventDefault(); showLine(plot, to);
    });
  }
};
