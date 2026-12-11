/* eduEnroll – explore and search on the website (every public page).
   - Explore menu in the header: courses by study level (Diploma, Undergraduate, Postgraduate)
     and by category, each with how many courses it has.
   - Search with suggestions: recent and popular searches from this browser's history, then
     matching courses, categories and study levels, and "Did you mean" for small typos.
     It follows the ARIA combobox pattern: arrows move, Enter picks, Escape closes, Delete
     removes a past search. History stays in this browser (localStorage) and can be cleared. */
"use strict";

/* ---------- Search history: what was searched, how often and when ---------- */
const SearchHistory = {
  MAX: 15,
  all: function () { return Store.get("searchHistory", []); },
  add: function (text) {
    const q = String(text || "").replace(/\s+/g, " ").trim();
    if (q.length < 2 || q.length > 80) return;
    const list = this.all(), key = q.toLowerCase(), old = list.find(function (h) { return h.q.toLowerCase() === key; });
    const rest = list.filter(function (h) { return h !== old; });
    rest.unshift({ q: q, n: (old ? old.n : 0) + 1, at: new Date().toISOString() });
    Store.set("searchHistory", rest.slice(0, this.MAX));
  },
  remove: function (q) { Store.set("searchHistory", this.all().filter(function (h) { return h.q !== q; })); },
  clear: function () { Store.remove("searchHistory"); },
  recent: function (n) { return this.all().slice(0, n); },
  /* Searched more than once, most often first */
  popular: function (n) { return this.all().filter(function (h) { return h.n > 1; }).sort(function (a, b) { return b.n - a.n || b.at.localeCompare(a.at); }).slice(0, n); }
};

/* How many published courses each study level and category has */
function exploreCounts() {
  const all = listedCourses(), edu = {}, cat = {};
  LEVELS.forEach(function (l) { edu[l.id] = 0; });
  CATEGORIES.forEach(function (c) { cat[c] = 0; });
  all.forEach(function (c) {
    studyLevelsOf(c).forEach(function (l) { edu[l]++; });
    if (cat[c.category] !== undefined) cat[c.category]++;
  });
  return { all: all, edu: edu, cat: cat };
}
function levelBadge(l) { return l.stage.charAt(0); }

/* ---------- Suggestions ---------- */
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const row = [];
  for (let j = 0; j <= b.length; j++) row[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return row[b.length];
}
function markMatch(text, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  let out = escapeHTML(text);
  words.forEach(function (w) {
    const safe = escapeHTML(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp("(" + safe + ")(?![^<]*>)", "i"), "<mark>$1</mark>");
  });
  return out;
}

/* attachSuggest(input, options)
   options.anchor: the box the panel hangs under (default: the input's parent)
   options.onPick(item): what a choice does. item.type is "query", "course", "cat" or "edu".
   Without it, choices open the catalogue or the course page. */
function attachSuggest(input, options) {
  options = options || {};
  const anchor = options.anchor || input.parentNode;
  const uid = input.id || "s" + Math.random().toString(36).slice(2, 7);
  const panel = document.createElement("div");
  panel.className = "suggest";
  panel.hidden = true;
  panel.innerHTML = '<ul class="suggest-list" role="listbox" id="' + uid + '-list" aria-label="Search suggestions"></ul><div class="suggest-foot"></div>';
  const status = document.createElement("p");
  status.className = "visually-hidden"; status.setAttribute("role", "status");
  anchor.classList.add("suggest-anchor");
  anchor.appendChild(panel); anchor.appendChild(status);
  const listEl = panel.firstChild, foot = panel.lastChild;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", uid + "-list");
  input.setAttribute("autocomplete", "off");

  let items = [], active = -1;
  const go = options.onPick || function (it) {
    location.href = it.type === "course" ? "course.html?id=" + encodeURIComponent(it.id) : "courses.html?" + (it.type === "cat" ? "cat=" : it.type === "edu" ? "edu=" : "q=") + encodeURIComponent(it.value);
  };

  function build(q) {
    const term = q.trim().toLowerCase(), groups = [];
    const all = listedCourses();
    if (!term) {
      const recent = SearchHistory.recent(5);
      if (recent.length) groups.push({ title: "Recent searches", items: recent.map(function (h) { return { type: "query", value: h.q, label: escapeHTML(h.q), icon: "history", removable: true }; }) });
      const pop = SearchHistory.popular(4).filter(function (h) { return !recent.some(function (r) { return r.q === h.q; }); });
      if (pop.length) groups.push({ title: "Popular with you", items: pop.map(function (h) { return { type: "query", value: h.q, label: escapeHTML(h.q), icon: "trend", note: "searched " + h.n + " times", removable: true }; }) });
      const counts = exploreCounts();
      const busy = CATEGORY_INFO.filter(function (c) { return counts.cat[c.name]; }).sort(function (a, b) { return counts.cat[b.name] - counts.cat[a.name]; }).slice(0, recent.length ? 3 : 5);
      if (busy.length) groups.push({ title: "Explore categories", items: busy.map(function (c) { return { type: "cat", value: c.name, label: escapeHTML(c.name), icon: c.icon, cls: "cat-" + c.cls, note: plural(counts.cat[c.name], "course") }; }) });
      return groups;
    }
    const words = term.split(/\s+/);
    const hist = SearchHistory.all().filter(function (h) { const t = h.q.toLowerCase(); return t !== term && words.every(function (w) { return t.indexOf(w) !== -1; }); })
      .sort(function (a, b) { return (b.q.toLowerCase().indexOf(term) === 0) - (a.q.toLowerCase().indexOf(term) === 0) || b.n - a.n; }).slice(0, 3);
    if (hist.length) groups.push({ title: "From your searches", items: hist.map(function (h) { return { type: "query", value: h.q, label: markMatch(h.q, term), icon: "history", removable: true }; }) });
    const text = function (c) { return [c.title, c.code, c.teacher, c.category, c.summary].concat(c.topics || []).join(" ").toLowerCase(); };
    const courses = all.filter(function (c) { const t = text(c); return words.every(function (w) { return t.indexOf(w) !== -1; }); })
      .sort(function (a, b) { return (b.title.toLowerCase().indexOf(term) !== -1) - (a.title.toLowerCase().indexOf(term) !== -1) || a.title.localeCompare(b.title); }).slice(0, 5);
    if (courses.length) groups.push({ title: "Courses", items: courses.map(function (c) { return { type: "course", id: c.id, value: c.title, label: '<span class="suggest-code">' + escapeHTML(c.code) + "</span> " + markMatch(c.title, term), cls: catClass(c), icon: (categoryInfo(c.category) || { icon: "book" }).icon, note: escapeHTML(c.category + " · " + c.level) }; }) });
    const counts = exploreCounts();
    const cats = CATEGORY_INFO.filter(function (c) { const t = (c.name + " " + c.blurb).toLowerCase(); return words.every(function (w) { return t.indexOf(w) !== -1; }); }).slice(0, 3);
    const levels = LEVELS.filter(function (l) { const t = (l.stage + " " + l.name + " " + l.full).toLowerCase(); return words.every(function (w) { return t.indexOf(w) !== -1; }); });
    const browse = cats.map(function (c) { return { type: "cat", value: c.name, label: markMatch(c.name, term), icon: c.icon, cls: "cat-" + c.cls, note: counts.cat[c.name] ? plural(counts.cat[c.name], "course") : "Coming soon" }; })
      .concat(levels.map(function (l) { return { type: "edu", value: l.id, label: markMatch(l.stage, term), badge: levelBadge(l), note: plural(counts.edu[l.id], "course") + " · " + l.blurb }; }));
    if (browse.length) groups.push({ title: "Browse", items: browse });
    /* Nothing found: the nearest known word, for small typos ("pyhton" → "python") */
    if (!courses.length && !browse.length && term.length > 3) {
      const vocab = {};
      all.forEach(function (c) { text(c).split(/[^a-z0-9+#]+/).forEach(function (w) { if (w.length > 3) vocab[w] = true; }); });
      CATEGORY_INFO.forEach(function (c) { c.name.toLowerCase().split(/[^a-z]+/).forEach(function (w) { if (w.length > 3) vocab[w] = true; }); });
      const fixed = words.map(function (w) {
        if (vocab[w] || w.length < 4) return w;
        let best = w, d = 3;
        Object.keys(vocab).forEach(function (v) { const e = editDistance(w, v); if (e < d) { d = e; best = v; } });
        return d <= (w.length >= 5 ? 2 : 1) ? best : w;
      }).join(" ");
      if (fixed !== term) groups.push({ title: "Did you mean", items: [{ type: "query", value: fixed, label: "<b>" + escapeHTML(fixed) + "</b>", icon: "search" }] });
    }
    groups.push({ items: [{ type: "query", value: q.trim(), label: "Search all courses for “<b>" + escapeHTML(q.trim()) + "</b>”", icon: "search", all: true }] });
    return groups;
  }

  function draw() {
    const q = input.value, groups = build(q);
    items = [];
    listEl.innerHTML = groups.map(function (g, gi) {
      const head = g.title ? '<li class="suggest-head" role="presentation" id="' + uid + "-g" + gi + '">' + g.title + "</li>" : "";
      return head + g.items.map(function (it) {
        const i = items.push(it) - 1;
        const mark = it.badge ? '<span class="suggest-icon suggest-icon--badge" aria-hidden="true">' + it.badge + "</span>" : '<span class="suggest-icon ' + (it.cls || "") + '" aria-hidden="true">' + icon(it.icon || "search") + "</span>";
        return '<li class="suggest-item' + (it.all ? " suggest-item--all" : "") + '" role="option" id="' + uid + "-o" + i + '" data-i="' + i + '" aria-selected="false">' + mark +
          '<span class="suggest-text"><span class="suggest-label">' + it.label + "</span>" + (it.note ? "<small>" + it.note + "</small>" : "") + "</span>" +
          (it.removable ? '<button type="button" class="suggest-remove" data-remove="' + i + '" tabindex="-1" aria-label="Remove ' + escapeHTML(it.value) + ' from search history">×</button>' : it.type === "course" ? '<span class="suggest-go" aria-hidden="true">↗</span>' : "") + "</li>";
      }).join("");
    }).join("");
    foot.innerHTML = !q.trim() && SearchHistory.all().length ? '<span>Searches are kept only in this browser.</span><button type="button" class="link-btn" data-clear>Clear history</button>' : "";
    foot.hidden = !foot.innerHTML;
    active = -1;
    input.removeAttribute("aria-activedescendant");
    status.textContent = items.length ? plural(items.length, "suggestion") + ". Use the up and down arrows to choose." : "";
  }
  function open() { draw(); panel.hidden = !items.length; input.setAttribute("aria-expanded", String(!panel.hidden)); }
  function close() { panel.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; }
  function setActive(i) {
    const opts = listEl.querySelectorAll('[role="option"]');
    if (!opts.length) return;
    active = (i + opts.length) % opts.length;
    opts.forEach(function (o, k) { o.setAttribute("aria-selected", String(k === active)); });
    input.setAttribute("aria-activedescendant", opts[active].id);
    opts[active].scrollIntoView({ block: "nearest" });
  }
  function pick(it) {
    const typed = input.value.trim();
    if (it.type === "query") { SearchHistory.add(it.value); input.value = it.value; }
    else if (typed && it.type === "course") SearchHistory.add(typed);
    close();
    go(it);
  }
  function commit() {
    const q = input.value.trim();
    if (q) SearchHistory.add(q);
    close();
    if (options.onCommit) options.onCommit(q); else go({ type: "query", value: q });
  }

  input.addEventListener("focus", open);
  input.addEventListener("input", function () { open(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (panel.hidden) open(); setActive(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (panel.hidden) open(); setActive(active - 1); }
    else if (e.key === "Enter") { e.preventDefault(); if (!panel.hidden && active > -1) pick(items[active]); else commit(); }
    else if (e.key === "Escape") { if (!panel.hidden) { e.preventDefault(); e.stopPropagation(); close(); } else if (input.value) { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); } }
    else if (e.key === "Delete" && active > -1 && items[active].removable) { e.preventDefault(); const keep = active; SearchHistory.remove(items[active].value); open(); setActive(Math.min(keep, items.length - 1)); }
    else if (e.key === "Tab") close();
  });
  input.addEventListener("blur", function () { setTimeout(function () { if (document.activeElement !== input) close(); }, 120); });
  /* Mouse: keep focus in the box while choosing */
  panel.addEventListener("mousedown", function (e) { e.preventDefault(); });
  panel.addEventListener("click", function (e) {
    const rm = e.target.closest("[data-remove]");
    if (rm) { SearchHistory.remove(items[+rm.getAttribute("data-remove")].value); open(); return; }
    if (e.target.closest("[data-clear]")) { SearchHistory.clear(); open(); return; }
    const o = e.target.closest('[role="option"]');
    if (o) pick(items[+o.getAttribute("data-i")]);
  });
  panel.addEventListener("mousemove", function (e) {
    const o = e.target.closest('[role="option"]');
    if (o && +o.getAttribute("data-i") !== active) setActive(+o.getAttribute("data-i"));
  });
  const form = input.form;
  if (form && !options.onCommit) form.addEventListener("submit", function (e) { e.preventDefault(); commit(); });
  return { close: close, refresh: function () { if (!panel.hidden) open(); } };
}

/* ---------- The Explore menu in the header ---------- */
function exploreMenuHTML() {
  const n = exploreCounts();
  return '<div class="mega-inner container">' +
    '<section class="mega-levels" aria-labelledby="mega-levels-title"><h2 class="mega-kicker" id="mega-levels-title">By study level</h2><ul>' +
    LEVELS.map(function (l) {
      return '<li><a class="mega-level" href="courses.html?edu=' + l.id + '"><span class="mega-level-badge" aria-hidden="true">' + levelBadge(l) + '</span><span class="mega-text"><b>' + l.stage + "</b><small>" + l.blurb + '</small></span><span class="mega-count">' + plural(n.edu[l.id], "course") + "</span></a></li>";
    }).join("") + '</ul><a class="mega-all" href="courses.html">Browse all ' + plural(n.all.length, "course") + " →</a></section>" +
    '<section class="mega-cats" aria-labelledby="mega-cats-title"><h2 class="mega-kicker" id="mega-cats-title">By category</h2><ul class="mega-cat-grid">' +
    CATEGORY_INFO.map(function (c) {
      const k = n.cat[c.name];
      return '<li><a class="mega-cat cat-' + c.cls + (k ? "" : " is-soon") + '" href="courses.html?cat=' + encodeURIComponent(c.name) + '"><span class="mega-cat-icon" aria-hidden="true">' + icon(c.icon) + '</span><span class="mega-text"><b>' + c.name + "</b><small>" + (k ? plural(k, "course") : "Coming soon") + "</small></span></a></li>";
    }).join("") + "</ul></section></div>";
}

document.addEventListener("DOMContentLoaded", function () {
  /* Explore menu */
  const link = document.querySelector("[data-explore]");
  if (link) {
    const li = link.parentNode;
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "nav-explore-btn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "explore-menu");
    btn.innerHTML = 'Explore<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const menu = document.createElement("div");
    menu.id = "explore-menu"; menu.className = "mega"; menu.hidden = true;
    li.replaceChild(btn, link);
    li.appendChild(menu);
    const setOpen = function (open, focusBack) {
      if (open) menu.innerHTML = exploreMenuHTML();
      menu.hidden = !open; btn.setAttribute("aria-expanded", String(open));
      document.documentElement.classList.toggle("mega-on", open);
      if (!open && focusBack) btn.focus();
    };
    btn.addEventListener("click", function () { setOpen(menu.hidden); });
    btn.addEventListener("keydown", function (e) { if (e.key === "ArrowDown" && menu.hidden) { e.preventDefault(); setOpen(true); menu.querySelector("a").focus(); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { e.stopPropagation(); setOpen(false, true); } }, true);
    document.addEventListener("click", function (e) { if (!menu.hidden && !li.contains(e.target)) setOpen(false); });
    li.addEventListener("focusout", function (e) { if (!menu.hidden && e.relatedTarget && !li.contains(e.relatedTarget)) setOpen(false); });
  }

  /* Header search: suggestions, then the catalogue */
  const siteQ = document.getElementById("site-q");
  if (siteQ) attachSuggest(siteQ, { anchor: siteQ.closest(".site-search") });
});
