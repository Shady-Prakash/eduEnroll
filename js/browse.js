/* eduEnroll – course catalogue on the website (courses.html): faceted search.
   Every filter group shows how many courses each choice would leave, counted with all the
   other filters applied, so a choice that empties the list is visible before it is clicked.
   Choices within a group widen the list (Beginner OR Advanced); groups narrow it (AND).
   Everything is kept in the address, so a filtered list can be shared, and Back returns to it.
   The dashboard's catalogue, with its timetable planner, is js/catalogue.js. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const all = listedCourses();
  const form = document.getElementById("filters");
  const q = document.getElementById("q");
  const sort = document.getElementById("sort");
  const list = document.getElementById("course-list");
  const count = document.getElementById("results-count");
  const pills = document.getElementById("active-filters");
  const facets = document.getElementById("facets");
  const openBtn = document.getElementById("facets-open");
  const scrim = document.getElementById("facets-scrim");
  const clearAll = document.getElementById("facets-clear");
  const badge = document.getElementById("facets-badge");
  const done = document.getElementById("facets-done");

  if (!all.length) {
    document.getElementById("browse").hidden = true;
    document.getElementById("explore-levels").hidden = true;
    document.querySelector(".cat-rail-wrap").hidden = true;
    document.getElementById("browse").insertAdjacentHTML("afterend", '<div class="empty-state"><h2>No courses yet</h2><p>Courses appear here as soon as the school publishes them.</p></div>');
    return;
  }

  /* ---------- What each course is, for filtering ---------- */
  const order = {};
  all.forEach(function (c, i) { order[c.id] = i; });
  const info = {};
  all.forEach(function (c) {
    const rows = classesOf(c, TERM.id), r = Reviews.summary(c.id);
    const hours = rows.map(function (x) { return parseInt(x.start, 10); });
    info[c.id] = {
      edu: studyLevelsOf(c),
      days: rows.map(function (x) { return x.day; }),
      times: hours.map(function (h) { return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"; }),
      rating: r.count ? r.average : 0,
      left: Math.max(0, c.capacity - c.enrolled),
      open: ["open", "few"].indexOf(courseStatus(c, true).key) !== -1,
      text: [c.title, c.code, c.category, c.teacher, c.summary, c.level, c.mode].concat(c.topics || [], c.outcomes || []).join(" ").toLowerCase()
    };
  });
  const feeMax = Math.max.apply(null, all.map(function (c) { return c.fee || 0; }).concat([0]));
  const step = feeMax > 500 ? 50 : 10, priceTop = Math.ceil(feeMax / step) * step;

  /* ---------- The groups: each one tests a course against the chosen values ---------- */
  const catTotal = function (name) { return all.filter(function (c) { return c.category === name; }).length; };
  const uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); };
  const GROUPS = [
    { key: "edu", title: "Study level", options: LEVELS.map(function (l) { return [l.id, l.stage, l.name !== l.stage ? l.name : ""]; }), test: function (c, v) { return info[c.id].edu.some(function (l) { return v.indexOf(l) !== -1; }); } },
    { key: "cat", title: "Category", more: 7, options: CATEGORIES.map(function (c) { return [c, c]; }).sort(function (a, b) { return catTotal(b[0]) - catTotal(a[0]); }), test: function (c, v) { return v.indexOf(c.category) !== -1; } },
    { key: "level", title: "Difficulty", options: [["Beginner", "Beginner"], ["Intermediate", "Intermediate"], ["Advanced", "Advanced"]], test: function (c, v) { return v.indexOf(c.level) !== -1; } },
    { key: "day", title: "Class day", options: Object.keys(DAY_NAMES).map(function (d) { return [d, DAY_NAMES[d]]; }), test: function (c, v) { return info[c.id].days.some(function (d) { return v.indexOf(d) !== -1; }); } },
    { key: "time", title: "Time of day", options: [["morning", "Morning", "before 12pm"], ["afternoon", "Afternoon", "12–5pm"], ["evening", "Evening", "after 5pm"]], test: function (c, v) { return info[c.id].times.some(function (t) { return v.indexOf(t) !== -1; }); } },
    { key: "dur", title: "Length", options: [["short", "Up to 6 weeks"], ["mid", "7 to 9 weeks"], ["long", "10 weeks or more"]], test: function (c, v) { const k = c.weeks <= 6 ? "short" : c.weeks <= 9 ? "mid" : "long"; return v.indexOf(k) !== -1; } },
    { key: "mode", title: "Where", options: uniq(all.map(function (c) { return c.mode; }).filter(Boolean)).sort().map(function (m) { return [m, m]; }), test: function (c, v) { return v.indexOf(c.mode) !== -1; } },
    { key: "rating", title: "Rating", radio: true, options: [["4", "4 stars and up"], ["3", "3 stars and up"]], test: function (c, v) { return info[c.id].rating >= +v[0]; } }
  ].filter(function (g) { return g.options.length > (g.key === "mode" ? 1 : 0); });

  /* ---------- State, read from the address ---------- */
  const params = new URLSearchParams(location.search);
  const state = { q: params.get("q") || "", price: priceTop, free: params.get("free") === "1", seats: params.get("seats") === "1", view: params.get("view") === "list" ? "list" : "grid" };
  GROUPS.forEach(function (g) {
    const known = g.options.map(function (o) { return o[0]; });
    state[g.key] = (params.get(g.key) || "").split(",").map(function (v) { return g.key === "cat" ? categoryName(v) : v; }).filter(function (v) { return known.indexOf(v) !== -1; });
    if (g.radio) state[g.key] = state[g.key].slice(0, 1);
  });
  if (+params.get("max") >= 0 && params.get("max") !== null && +params.get("max") < priceTop) state.price = +params.get("max");
  if (Array.prototype.some.call(sort.options, function (o) { return o.value === params.get("sort"); })) sort.value = params.get("sort");
  q.value = state.q;

  /* A course passes every group except, optionally, one (for that group's counts) */
  function passes(c, except) {
    const term = state.q.trim().toLowerCase();
    if (term && !term.split(/\s+/).every(function (w) { return info[c.id].text.indexOf(w) !== -1; })) return false;
    if (except !== "price") {
      if (state.free && c.fee !== 0) return false;
      if (state.price < priceTop && (c.fee === null || c.fee > state.price)) return false;
    }
    if (except !== "seats" && state.seats && !info[c.id].open) return false;
    return GROUPS.every(function (g) { return g.key === except || !state[g.key].length || g.test(c, state[g.key]); });
  }

  /* ---------- The filter panel ---------- */
  function groupHTML(g) {
    const type = g.radio ? "radio" : "checkbox";
    return '<fieldset class="facet' + (g.compact ? " facet--compact" : "") + '" data-group="' + g.key + '"><legend>' + g.title + "</legend>" +
      '<ul class="facet-options" id="opts-' + g.key + '">' + g.options.map(function (o, i) {
        const id = "f-" + g.key + "-" + String(o[0]).replace(/\W+/g, "");
        return '<li' + (g.more && i >= g.more ? ' class="is-more"' : "") + '><input type="' + type + '" id="' + id + '" name="' + g.key + '" value="' + escapeHTML(o[0]) + '">' +
          '<label for="' + id + '"><span class="facet-name">' + (g.key === "rating" ? '<span class="facet-stars" aria-hidden="true">' + "★★★★★".slice(0, +o[0]) + "</span>" : "") + escapeHTML(o[1]) + (o[2] ? " <small>" + o[2] + "</small>" : "") + '</span><span class="facet-count" data-count-for="' + id + '"></span></label></li>';
      }).join("") + (g.radio ? '<li><input type="radio" id="f-' + g.key + '-any" name="' + g.key + '" value=""><label for="f-' + g.key + '-any"><span class="facet-name">Any rating</span></label></li>' : "") + "</ul>" +
      (g.more && g.options.length > g.more ? '<button type="button" class="link-btn facet-more" data-more="' + g.key + '" aria-controls="opts-' + g.key + '" aria-expanded="false">Show all ' + g.options.length + "</button>" : "") + "</fieldset>";
  }
  form.innerHTML =
    '<fieldset class="facet" data-group="seats"><legend>Availability</legend><div class="facet-switch"><input type="checkbox" id="only-open" name="seats" role="switch"><label for="only-open"><span class="facet-name">Open with seats left</span><span class="facet-count" data-count-for="only-open"></span></label></div></fieldset>' +
    GROUPS.slice(0, 3).map(groupHTML).join("") +
    '<fieldset class="facet" data-group="price"><legend>Price</legend>' +
    '<div class="facet-range"><label for="price-max">Up to <output id="price-out" for="price-max"></output></label><input type="range" id="price-max" name="max" min="0" max="' + priceTop + '" step="' + step + '"><div class="facet-range-ends" aria-hidden="true"><span>Free</span><span>' + money(priceTop) + "+</span></div></div>" +
    '<div class="choice"><input type="checkbox" id="only-free" name="free"><label for="only-free"><span class="facet-name">Free courses only</span><span class="facet-count" data-count-for="only-free"></span></label></div></fieldset>' +
    GROUPS.slice(3).map(groupHTML).join("");

  const priceIn = document.getElementById("price-max"), priceOut = document.getElementById("price-out");
  const seatsIn = document.getElementById("only-open"), freeIn = document.getElementById("only-free");

  function syncInputs() {
    GROUPS.forEach(function (g) {
      form.querySelectorAll('[name="' + g.key + '"]').forEach(function (i) { i.checked = i.value ? state[g.key].indexOf(i.value) !== -1 : !state[g.key].length; });
    });
    if (q.value !== state.q && document.activeElement !== q) q.value = state.q;
    priceIn.value = state.price; seatsIn.checked = state.seats; freeIn.checked = state.free;
    priceIn.style.setProperty("--fill", Math.round(state.price / (priceTop || 1) * 100) + "%");
    priceOut.textContent = state.price >= priceTop ? "any price" : money(state.price);
  }

  /* ---------- Counts beside every choice ---------- */
  function counts() {
    GROUPS.forEach(function (g) {
      const base = all.filter(function (c) { return passes(c, g.key); });
      g.options.forEach(function (o) {
        const id = "f-" + g.key + "-" + String(o[0]).replace(/\W+/g, "");
        const n = base.filter(function (c) { return g.test(c, [o[0]]); }).length;
        const out = form.querySelector('[data-count-for="' + id + '"]'), input = document.getElementById(id);
        out.textContent = n;
        input.closest("li").classList.toggle("is-empty", !n && !input.checked);
      });
    });
    const pb = all.filter(function (c) { return passes(c, "price"); }), sb = all.filter(function (c) { return passes(c, "seats"); });
    form.querySelector('[data-count-for="only-free"]').textContent = pb.filter(function (c) { return c.fee === 0; }).length;
    form.querySelector('[data-count-for="only-open"]').textContent = sb.filter(function (c) { return info[c.id].open; }).length;
  }

  /* ---------- Chosen filters as pills, each removable ---------- */
  function chosen() {
    const out = [];
    if (state.q.trim()) out.push({ label: "“" + state.q.trim() + "”", clear: function () { state.q = ""; } });
    if (state.seats) out.push({ label: "Seats left", clear: function () { state.seats = false; } });
    if (state.free) out.push({ label: "Free", clear: function () { state.free = false; } });
    if (state.price < priceTop) out.push({ label: "Up to " + money(state.price), clear: function () { state.price = priceTop; } });
    GROUPS.forEach(function (g) {
      state[g.key].forEach(function (v) {
        const o = g.options.find(function (x) { return x[0] === v; });
        out.push({ label: o[1], clear: function () { state[g.key] = state[g.key].filter(function (x) { return x !== v; }); } });
      });
    });
    return out;
  }

  function saveToURL() {
    const p = new URLSearchParams();
    if (state.q.trim()) p.set("q", state.q.trim());
    GROUPS.forEach(function (g) { if (state[g.key].length) p.set(g.key, state[g.key].join(",")); });
    if (state.price < priceTop) p.set("max", state.price);
    if (state.free) p.set("free", "1");
    if (state.seats) p.set("seats", "1");
    if (sort.value !== "popular") p.set("sort", sort.value);
    if (state.view === "list") p.set("view", "list");
    const text = p.toString();
    try { history.replaceState(null, "", text ? "?" + text.replace(/%2C/g, ",") : location.pathname); } catch (e) { /* not available from disk */ }
  }

  const sorters = {
    popular: function (a, b) { return b.enrolled / b.capacity - a.enrolled / a.capacity; },
    newest: function (a, b) { return order[b.id] - order[a.id]; },
    rating: function (a, b) { return info[b.id].rating - info[a.id].rating; },
    seats: function (a, b) { return info[b.id].left - info[a.id].left; },
    "price-asc": function (a, b) { return (a.fee === null ? Infinity : a.fee) - (b.fee === null ? Infinity : b.fee); },
    "price-desc": function (a, b) { return (b.fee || 0) - (a.fee || 0); },
    title: function (a, b) { return a.title.localeCompare(b.title); }
  };

  /* ---------- Draw ---------- */
  let current = [];
  function render() {
    current = all.filter(function (c) { return passes(c); });
    current.sort(function (a, b) { return sorters[sort.value](a, b) || a.title.localeCompare(b.title); });
    const used = chosen();
    count.textContent = current.length === all.length && !used.length ? "All " + plural(all.length, "course") : plural(current.length, "course") + " of " + all.length;
    pills.hidden = !used.length;
    pills.innerHTML = used.map(function (f, i) { return '<li><button type="button" class="filter-pill" data-pill="' + i + '">' + escapeHTML(f.label) + '<span class="visually-hidden">: remove this filter</span><span aria-hidden="true" class="filter-pill-x">×</span></button></li>'; }).join("") +
      (used.length > 1 ? '<li><button type="button" class="link-btn" data-pill="all">Clear all</button></li>' : "");
    clearAll.hidden = !used.length;
    badge.hidden = !used.length; badge.textContent = used.length;
    done.textContent = "Show " + plural(current.length, "course");
    list.classList.toggle("is-list", state.view === "list");
    document.querySelectorAll("[data-view]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === state.view); });

    if (current.length) {
      list.innerHTML = current.map(courseCard).join("");
    } else {
      /* Suggest the filters that would bring courses back, with how many each one would give */
      const tips = used.map(function (f, i) {
        const was = JSON.stringify(state); f.clear();
        const n = all.filter(function (c) { return passes(c); }).length;
        Object.assign(state, JSON.parse(was));
        return { i: i, label: f.label, n: n };
      }).filter(function (t) { return t.n; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 3);
      list.innerHTML = '<div class="empty-state browse-empty"><h3>No courses match all of these</h3><p>' + (tips.length ? "Try removing one filter:" : "Try a different word, or start again with the full list.") + "</p>" +
        (tips.length ? '<ul class="browse-tips">' + tips.map(function (t) { return '<li><button type="button" class="chip" data-pill="' + t.i + '">Remove ' + escapeHTML(t.label) + " <small>(" + plural(t.n, "course") + ")</small></button></li>"; }).join("") + "</ul>" : "") +
        '<button class="btn" type="button" id="reset">Clear all filters</button></div>';
    }
    counts();
    drawExplore();
    saveToURL();
  }

  function reset() {
    state.q = ""; q.value = ""; state.seats = false; state.free = false; state.price = priceTop;
    GROUPS.forEach(function (g) { state[g.key] = []; });
    syncInputs(); render();
  }

  /* ---------- Events ---------- */
  let typing;
  q.addEventListener("input", function () { clearTimeout(typing); typing = setTimeout(function () { state.q = q.value; render(); }, 120); });
  q.closest(".browse-search").addEventListener("submit", function (e) { e.preventDefault(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  form.addEventListener("change", function (e) {
    const t = e.target, g = GROUPS.find(function (x) { return x.key === t.name; });
    if (g) state[g.key] = Array.prototype.filter.call(form.querySelectorAll('[name="' + g.key + '"]:checked'), function (i) { return i.value; }).map(function (i) { return i.value; });
    if (t === seatsIn) state.seats = t.checked;
    if (t === freeIn) state.free = t.checked;
    render();
  });
  priceIn.addEventListener("input", function () { state.q = q.value; state.price = +priceIn.value; syncInputs(); render(); });
  sort.addEventListener("change", render);
  document.querySelectorAll("[data-view]").forEach(function (b) { b.addEventListener("click", function () { state.view = b.getAttribute("data-view"); render(); }); });

  function onPill(e) {
    const b = e.target.closest("[data-pill]");
    if (b) {
      const k = b.getAttribute("data-pill");
      if (k === "all") reset(); else { chosen()[+k].clear(); if (!state.q) q.value = ""; syncInputs(); render(); }
      (pills.querySelector("[data-pill]") || q).focus();
      return;
    }
    if (e.target.id === "reset") { reset(); q.focus(); }
  }
  pills.addEventListener("click", onPill);
  list.addEventListener("click", onPill);
  clearAll.addEventListener("click", function () { reset(); });

  /* ---------- Explore: study-level tabs in the banner and the category rail ----------
     Each is a shortcut to one choice in its filter group, and shows what is chosen there. */
  const levelBox = document.getElementById("explore-levels"), rail = document.getElementById("cat-rail");
  function drawExplore() {
    const one = state.edu.length === 1 ? state.edu[0] : state.edu.length ? null : "";
    levelBox.innerHTML = [["", "All levels"]].concat(LEVELS.map(function (l) { return [l.id, l.stage]; })).map(function (o) {
      const n = all.filter(function (c) { return passes(c, "edu") && (!o[0] || info[c.id].edu.indexOf(o[0]) !== -1); }).length;
      return '<button type="button" data-edu="' + o[0] + '" aria-pressed="' + (one === o[0]) + '">' + o[1] + ' <span class="explore-n">' + n + "</span></button>";
    }).join("");
    const base = all.filter(function (c) { return passes(c, "cat"); });
    rail.innerHTML = '<li><button type="button" class="cat-tile cat-tile--all" data-railcat="" aria-pressed="' + !state.cat.length + '"><span class="cat-tile-icon" aria-hidden="true">' + icon("board") + '</span><span class="cat-tile-text"><b>All categories</b><small>' + plural(base.length, "course") + "</small></span></button></li>" + CATEGORY_INFO.map(function (c) {
      const n = base.filter(function (x) { return x.category === c.name; }).length, on = state.cat.indexOf(c.name) !== -1;
      return '<li><button type="button" class="cat-tile cat-' + c.cls + (n || on ? "" : " is-empty") + '" data-railcat="' + escapeHTML(c.name) + '" aria-pressed="' + on + '"><span class="cat-tile-icon" aria-hidden="true">' + icon(c.icon) + '</span><span class="cat-tile-text"><b>' + c.name + "</b><small>" + (catTotal(c.name) ? plural(n, "course") : "Coming soon") + "</small></span></button></li>";
    }).join("");
    railButtons();
  }
  levelBox.addEventListener("click", function (e) {
    const b = e.target.closest("[data-edu]");
    if (!b) return;
    const v = b.getAttribute("data-edu");
    state.edu = v ? [v] : [];
    syncInputs(); render();
  });
  rail.addEventListener("click", function (e) {
    const b = e.target.closest("[data-railcat]");
    if (!b) return;
    const v = b.getAttribute("data-railcat");
    /* Pick as many categories as you like; "All categories" clears them */
    state.cat = !v ? [] : state.cat.indexOf(v) !== -1 ? state.cat.filter(function (x) { return x !== v; }) : state.cat.concat(v);
    syncInputs(); render();
    rail.querySelector('[data-railcat="' + v.replace(/"/g, "") + '"]').focus();
  });
  /* Arrow buttons on wide screens; the rail also scrolls by touch, trackpad and keyboard */
  const prev = document.querySelector('[data-rail="-1"]'), next = document.querySelector('[data-rail="1"]');
  function railButtons() {
    prev.hidden = rail.scrollLeft < 8;
    next.hidden = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
  }
  rail.addEventListener("scroll", railButtons, { passive: true });
  window.addEventListener("resize", railButtons);
  [prev, next].forEach(function (b) { b.addEventListener("click", function () { rail.scrollBy({ left: +b.getAttribute("data-rail") * rail.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }); });

  /* "Show all" in long filter groups */
  form.addEventListener("click", function (e) {
    const b = e.target.closest("[data-more]");
    if (!b) return;
    const box = document.getElementById("opts-" + b.getAttribute("data-more")), open = !box.classList.contains("show-all");
    box.classList.toggle("show-all", open);
    b.setAttribute("aria-expanded", String(open));
    b.textContent = open ? "Show fewer" : "Show all " + box.children.length;
  });

  /* Search suggestions: past searches, courses, categories and study levels */
  attachSuggest(q, {
    anchor: q.closest(".browse-search"),
    onPick: function (it) {
      if (it.type === "course") { location.href = "course.html?id=" + encodeURIComponent(it.id); return; }
      if (it.type === "query") { state.q = it.value; q.value = it.value; }
      else { state.q = ""; q.value = ""; state[it.type] = [it.value]; }
      syncInputs(); render();
    },
    onCommit: function (text) { state.q = text; render(); }
  });
  /* A search that found something is remembered when you move on */
  q.addEventListener("blur", function () { if (state.q.trim() && current.length) SearchHistory.add(state.q); });

  /* "/" jumps to the search box, as on most catalogues */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || /input|select|textarea/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    e.preventDefault(); q.focus(); q.select();
  });

  /* ---------- On a phone, the filters slide in from the side ---------- */
  let lastFocus = null;
  function setOpen(open) {
    document.documentElement.classList.toggle("facets-on", open);
    openBtn.setAttribute("aria-expanded", open);
    scrim.hidden = !open;
    if (open) { lastFocus = document.activeElement; facets.setAttribute("role", "dialog"); facets.setAttribute("aria-modal", "true"); setTimeout(function () { document.getElementById("facets-close").focus(); }, 30); }
    else { facets.removeAttribute("role"); facets.removeAttribute("aria-modal"); if (lastFocus) lastFocus.focus(); }
  }
  openBtn.addEventListener("click", function () { setOpen(true); });
  document.getElementById("facets-close").addEventListener("click", function () { setOpen(false); });
  done.addEventListener("click", function () { setOpen(false); });
  scrim.addEventListener("click", function () { setOpen(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.documentElement.classList.contains("facets-on")) setOpen(false); });
  matchMedia("(min-width: 1000px)").addEventListener("change", function (m) { if (m.matches && document.documentElement.classList.contains("facets-on")) setOpen(false); });

  syncInputs();
  render();
});
