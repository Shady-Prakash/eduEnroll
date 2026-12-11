/* eduEnroll – Admin portal: Timetable (schedule.html), a calendar for planning classes.
   1. State and data   2. Views (day, week, month, list)   3. Side panel and toolbar
   4. Saving: one class, this and following, or all, with undo   5. Pop-ups and the editor
   6. Copy and delete a timetable   7. Mouse: create, move, resize   8. Keyboard
   A class belongs to a course, a term and one or more study levels (see Timetable in model.js). */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  if (!COURSES.length) {
    document.getElementById("dash-sub").textContent = "Class times for each course and term.";
    startDashboard({ schedule: { html: function () { return emptyState("No courses yet", "Every class belongs to a course. Once a teacher has created one, you can put its classes on the calendar.", ""); } } });
    return;
  }
  const root = document.getElementById("dash-root");
  const HOUR = 48, OPEN = 7, CLOSE = 22, SNAP = 15; /* px per hour (as in dashboard.css), hours shown, minutes */
  const VIEWS = { day: "Day", week: "Week", month: "Month", list: "List" };

  /* ---------- 1. State and data ---------- */
  const prefs = Object.assign({ view: window.innerWidth < 700 ? "day" : "week", off: [], levels: LEVELS.map(function (l) { return l.id; }), side: window.innerWidth >= 1500, keys: true }, Store.get("schedPrefs", {}));
  function savePrefs() { Store.set("schedPrefs", prefs); }
  const asked = findTerm(new URLSearchParams(location.search).get("term"));
  let day = asked && termState(asked) !== "running" ? asked.starts : todayISO();
  let mini = day, query = "", sessions = [], drag = null, justDragged = false, scrolled = false;
  const history = [];

  function pad(n) { return String(n).padStart(2, "0"); }
  function clock(min) { return pad(Math.floor(min / 60)) + ":" + pad(min % 60); }
  function monday(iso) { return addDays(iso, -((new Date(iso + "T00:00:00").getDay() + 6) % 7)); }
  function dayKey(iso) { return DAY_KEYS[(new Date(iso + "T00:00:00").getDay() + 6) % 7]; }
  function termOn(iso) { return TERMS.find(function (t) { return t.starts <= iso && iso <= t.ends; }) || null; }
  function weekOn(iso) { return Math.floor(Math.round((new Date(iso + "T00:00:00") - new Date(termOn(iso).starts + "T00:00:00")) / 86400000) / 7) + 1; }
  /* The term being looked at: the one on screen, or the next one between terms */
  function nowTerm() { return termOn(day) || TERMS.find(function (t) { return t.starts > day; }) || TERMS[TERMS.length - 1]; }
  function longDay(iso) { return formatDate(iso, { weekday: "long", day: "numeric", month: "long" }); }
  function levelNames(ids) { return ids.length === LEVELS.length ? "All levels" : LEVELS.filter(function (l) { return ids.indexOf(l.id) !== -1; }).map(function (l) { return l.name; }).join(", "); }
  /* Why a class can't be put on a date (empty = it can) */
  function dateProblem(iso) {
    const t = iso && termOn(iso);
    return !iso ? "Choose a date." : !t ? "There is no term on this date." : termState(t) === "finished" ? t.name + " has finished." : dayKey(iso) === "Sun" ? "There are no classes on Sundays." : "";
  }
  function canEdit(s) { return termState(findTerm(s.row.term)) !== "finished"; }
  function datedAll(list, changes) { return list.reduce(function (out, r) { return out.concat(datedClasses(r, changes)); }, []).sort(function (a, b) { return (a.date + a.start).localeCompare(b.date + b.start); }); }
  function find(key) { return sessions.find(function (s) { return s.key === key; }); }
  function shown(s) {
    const q = query.trim().toLowerCase();
    return prefs.off.indexOf(s.course.id) === -1 && s.levels.some(function (l) { return prefs.levels.indexOf(l) !== -1; }) &&
      (!q || [s.course.code, s.course.title, s.course.teacher, s.place, s.kind, s.topic].join(" ").toLowerCase().indexOf(q) !== -1);
  }
  function on(iso) { return sessions.filter(function (s) { return s.date === iso && shown(s); }); }

  /* ---------- 2. Views ---------- */
  /* A class is named by what it shows, then the full details for screen readers,
     so its name always starts with the visible words (WCAG 2.5.3, label in name) */
  function eventAttrs(s) {
    return 'role="button" tabindex="0" data-key="' + s.key + '"';
  }
  function eventMore(s) {
    return '<span class="visually-hidden">, ' + escapeHTML(s.course.title + ", " + s.kind.toLowerCase() + ", " + longDay(s.date) + ", " + s.start + " to " + s.end + ", " + s.place + ", " + levelNames(s.levels) + (s.change ? s.change.cancelled ? ", cancelled" : ", changed" : "")) + "</span>";
  }
  function eventClass(s) { return catClass(s.course) + (s.change && s.change.cancelled ? " is-cancelled" : "") + (canEdit(s) ? "" : " is-locked"); }
  /* Classes that overlap share the width; the rest use all of it */
  function layout(list) {
    const out = [];
    let group = [], end = "";
    function flush() {
      const cols = [];
      group.forEach(function (s) {
        let i = cols.findIndex(function (e) { return e <= s.start; });
        if (i === -1) i = cols.length;
        cols[i] = s.end;
        out.push({ s: s, i: i });
      });
      out.slice(out.length - group.length).forEach(function (x) { x.n = cols.length; });
      group = [];
    }
    list.forEach(function (s) {
      if (group.length && s.start >= end) { flush(); end = ""; }
      group.push(s);
      if (s.end > end) end = s.end;
    });
    flush();
    return out;
  }
  function top(time) { return (toMinutes(time) - OPEN * 60) / 60 * HOUR; }
  function timeGrid(days) {
    const hours = [];
    for (let h = OPEN; h < CLOSE; h++) hours.push(h);
    return '<div class="gc-scroll" id="gc-scroll" tabindex="0" role="group" aria-label="Classes by time"><div class="gc-grid gc-grid--' + days.length + '" style="--days:' + days.length + '"><div class="gc-head gc-corner"></div>' + days.map(function (d) {
      return '<div class="gc-head' + (d === todayISO() ? " is-today" : "") + '"><button type="button" data-open-day="' + d + '"><span>' + formatDate(d, { weekday: "short" }) + "</span> <b>" + new Date(d + "T00:00:00").getDate() + '</b><span class="visually-hidden">, ' + longDay(d) + (d === todayISO() ? ", today" : "") + ", open day</span></button></div>";
    }).join("") + '<div class="gc-axis" aria-hidden="true">' + hours.map(function (h) { return "<span>" + (h === OPEN ? "" : pad(h) + ":00") + "</span>"; }).join("") + "</div>" + days.map(function (d) {
      return '<div class="gc-col' + (dateProblem(d) ? " is-off" : "") + '" data-date="' + d + '" style="height:' + hours.length * HOUR + 'px">' + layout(on(d)).map(function (x) {
        const s = x.s, h = (toMinutes(s.end) - toMinutes(s.start)) / 60 * HOUR - 2;
        return '<div class="gc-event ' + eventClass(s) + (h < 40 ? " is-short" : "") + '" ' + eventAttrs(s) + ' style="top:' + top(s.start) + "px;height:" + h + "px;left:" + x.i / x.n * 100 + "%;width:calc(" + 100 / x.n + '% - 3px)"><strong>' + s.course.code + "</strong><span>" + s.start + (x.n > 1 && days.length > 1 ? "" : "–" + s.end) + "</span>" +
          (h >= 60 ? "<span>" + (days.length === 1 ? escapeHTML(s.course.title) + ", " : "") + escapeHTML(days.length === 1 ? s.place : s.room ? s.room.split(",")[0] : "Video") + "</span>" : "") + (h >= 78 ? "<span>" + levelNames(s.levels) + "</span>" : "") + eventMore(s) + (canEdit(s) ? '<i class="gc-resize"></i>' : "") + "</div>";
      }).join("") + (d === todayISO() ? '<div class="gc-now" id="gc-now"></div>' : "") + "</div>";
    }).join("") + "</div></div>";
  }
  function monthView() {
    const first = monday(day.slice(0, 8) + "01"), weeks = [];
    for (let w = first; w.slice(0, 7) <= day.slice(0, 7) ; w = addDays(w, 7)) weeks.push(w);
    return '<div class="gc-month"><div class="gc-names" aria-hidden="true">' + DAY_KEYS.map(function (d) { return "<span>" + d + "</span>"; }).join("") + "</div>" + weeks.map(function (w) {
      return '<div class="gc-row">' + DAY_KEYS.map(function (k, i) {
        const d = addDays(w, i), list = on(d), max = list.length > 3 ? 2 : 3;
        return '<div class="gc-cell' + (d.slice(0, 7) !== day.slice(0, 7) ? " is-other" : "") + (dateProblem(d) ? " is-off" : "") + (d === todayISO() ? " is-today" : "") + '" data-date="' + d + '"><button type="button" class="gc-num" data-open-day="' + d + '">' + new Date(d + "T00:00:00").getDate() + '<span class="visually-hidden">, ' + longDay(d) + ", " + plural(list.length, "class", "classes") + ", open day</span></button>" +
          list.slice(0, max).map(function (s) { return '<div class="gc-event gc-chip ' + eventClass(s) + '" ' + eventAttrs(s) + "><strong>" + s.course.code + "</strong> <span>" + s.start + "</span>" + eventMore(s) + "</div>"; }).join("") +
          (list.length > max ? '<button type="button" class="gc-more" data-open-day="' + d + '">' + (list.length - max) + ' more<span class="visually-hidden"> on ' + longDay(d) + "</span></button>" : "") + "</div>";
      }).join("") + "</div>";
    }).join("") + "</div>";
  }
  function listView() {
    const t = nowTerm(), end = query ? t.ends : addDays(day, 27);
    const list = sessions.filter(function (s) { return s.date >= (query ? t.starts : day) && s.date <= end && shown(s); });
    if (!list.length) return emptyState(query ? "No classes match “" + escapeHTML(query) + "”" : "No classes in these four weeks", query ? "The search covers " + t.name + ", and only the courses and levels that are ticked." : "Use the arrows to look further, or create a class.", query ? '<button type="button" class="btn btn--ghost" data-do="clear-search">Clear search</button>' : "");
    let last = "";
    return '<div class="gc-list">' + list.map(function (s) {
      const head = s.date === last ? "" : (last ? "</ul>" : "") + '<h3 class="' + (s.date === todayISO() ? "is-today" : "") + '">' + longDay(s.date) + "</h3><ul>";
      last = s.date;
      return head + '<li><div class="gc-event gc-line ' + eventClass(s) + '" ' + eventAttrs(s) + "><span>" + s.start + "–" + s.end + "</span><strong>" + s.course.code + " " + escapeHTML(s.course.title) + "</strong><span>" + s.kind + ", " + escapeHTML(s.place) + "</span><span>" + levelNames(s.levels) + "</span>" + eventMore(s) + "</div></li>";
    }).join("") + "</ul></div>";
  }
  function days() { return prefs.view === "day" ? [day] : [0, 1, 2, 3, 4, 5].map(function (i) { return addDays(monday(day), i); }); }
  function rangeName() {
    if (query) return "Search results";
    if (prefs.view === "month") return formatDate(day, { month: "long", year: "numeric" });
    if (prefs.view === "day") return formatDate(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const a = prefs.view === "week" ? monday(day) : day, b = addDays(a, prefs.view === "week" ? 5 : 27);
    return formatDate(a, { day: "numeric", month: "short" }) + " – " + formatDate(b);
  }
  function termName() {
    const d = prefs.view === "week" && !termOn(day) ? monday(day) : day, t = termOn(d);
    return query ? nowTerm().name : !t ? "Between terms" : t.name + (prefs.view === "month" ? "" : ", week " + weekOn(d)) + (termState(t) === "finished" ? " (finished, can't be changed)" : "");
  }

  /* ---------- 3. Side panel and toolbar ---------- */
  function miniMonth() {
    const range = query || prefs.view === "list" ? [day] : prefs.view === "month" ? [] : days();
    const busy = {};
    sessions.forEach(function (s) { if (shown(s)) busy[s.date] = true; });
    return '<div class="mini-head"><strong aria-live="polite">' + formatDate(mini, { month: "long", year: "numeric" }) + '</strong><button type="button" class="icon-btn" data-mini-go="-1" aria-label="Previous month">' + icon("left") + '</button><button type="button" class="icon-btn" data-mini-go="1" aria-label="Next month">' + icon("right") + "</button></div>" +
      Pickers.monthGrid(mini, mini, function (d) {
        return { cls: (range.indexOf(d) !== -1 ? "is-range " : "") + (busy[d] ? "has-class" : ""), label: busy[d] ? "has classes" : "", attrs: d === day ? 'aria-current="date"' : "" };
      });
  }
  function courseChecks() {
    const t = nowTerm(), locked = termState(t) === "finished", have = Timetable.all().filter(function (r) { return r.term === t.id; });
    return COURSES.map(function (c) {
      const none = !have.some(function (r) { return r.course === c.id; });
      return '<li class="' + catClass(c) + '"><label><input type="checkbox" data-course="' + c.id + '"' + (prefs.off.indexOf(c.id) === -1 ? " checked" : "") + "><span><b>" + c.code + "</b> " + escapeHTML(c.title) + (none ? "<small>No classes in " + t.name + "</small>" : "") + "</span></label>" +
        (none && !locked ? '<button type="button" class="icon-btn" data-new-course="' + c.id + '" title="Add class" aria-label="Add a class for ' + c.code + '">' + icon("plus") + "</button>" : '<button type="button" class="gc-only" data-only="' + c.id + '" aria-label="Show only ' + c.code + '">only</button>') + "</li>";
    }).join("");
  }
  function shell() {
    return '<div class="gc' + (prefs.side ? " has-side" : "") + '" id="gc"><div class="gc-bar"><button type="button" class="icon-btn" data-do="side" aria-controls="gc-side" aria-expanded="' + prefs.side + '" aria-label="Side panel" title="Side panel">' + icon("panel") + '</button><button type="button" class="btn btn--sm btn--ghost" data-do="today">Today</button>' +
      '<div class="gc-arrows"><button type="button" class="icon-btn" data-do="prev" aria-label="Previous" title="Previous">' + icon("left") + '</button><button type="button" class="icon-btn" data-do="next" aria-label="Next" title="Next">' + icon("right") + '</button></div><div class="gc-title"><h2 id="gc-range" aria-live="polite"></h2><span id="gc-term"></span></div>' +
      '<div class="segmented" role="group" aria-label="View">' + Object.keys(VIEWS).map(function (v) { return '<button type="button" data-view="' + v + '">' + VIEWS[v] + "</button>"; }).join("") + '</div><button type="button" class="btn btn--sm gc-create" data-do="create">' + icon("plus") + "Create</button></div>" +
      '<div class="gc-side" id="gc-side"><div id="gc-mini"></div>' +
      '<div class="field"><label for="gc-jump">Term</label><select id="gc-jump">' + optionList(TERMS.map(function (t) { return [t.id, t.name]; }), "") + "</select></div>" +
      '<fieldset><legend>Study levels</legend><ul class="gc-checks">' + LEVELS.map(function (l) { return '<li><label><input type="checkbox" data-show-level="' + l.id + '"' + (prefs.levels.indexOf(l.id) !== -1 ? " checked" : "") + "><span>" + l.name + "</span></label></li>"; }).join("") + '</ul></fieldset><fieldset><legend>Courses</legend><button type="button" class="gc-all" data-do="all-courses"></button><ul class="gc-checks" id="gc-courses"></ul></fieldset>' +
      '<div class="gc-tools"><button type="button" data-do="copy">' + icon("copy") + 'Copy a timetable</button><button type="button" data-do="clear">' + icon("trash") + 'Delete a timetable</button><button type="button" data-do="undo">' + icon("repeat") + 'Undo last change</button><button type="button" data-do="keys">' + icon("key") + "Keyboard shortcuts</button></div></div>" +
      '<div class="gc-main"><div class="gc-find"><label class="visually-hidden" for="gc-q">Search classes</label><input id="gc-q" type="search" placeholder="Search course, teacher or room" autocomplete="off"><p class="results-line" id="gc-count" role="status"></p></div><div id="gc-view"></div></div></div>';
  }
  /* Redraws everything that depends on the date, filters or classes, but not the controls you type in */
  function fill(focusKey) {
    sessions = datedAll(Timetable.all(), Store.get("classChanges", {}));
    const box = document.getElementById("gc-scroll"), at = box ? [box.scrollTop, box.scrollLeft] : null;
    const view = query ? "list" : prefs.view;
    document.getElementById("gc-range").textContent = rangeName();
    document.getElementById("gc-term").textContent = termName();
    document.getElementById("gc-mini").innerHTML = miniMonth();
    document.getElementById("gc-courses").innerHTML = courseChecks();
    document.getElementById("gc-jump").value = nowTerm().id;
    root.querySelector('[data-do="all-courses"]').textContent = prefs.off.length ? "Show all" : "Hide all";
    root.querySelector('[data-do="undo"]').disabled = !history.length;
    root.querySelectorAll("[data-view]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-view") === view)); });
    document.getElementById("gc-view").innerHTML = view === "month" ? monthView() : view === "list" ? listView() : timeGrid(days());
    const n = view === "list" ? root.querySelectorAll(".gc-line").length : view === "month" ? sessions.filter(function (s) { return s.date.slice(0, 7) === day.slice(0, 7) && shown(s); }).length : days().reduce(function (x, d) { return x + on(d).length; }, 0);
    document.getElementById("gc-count").textContent = plural(n, "class", "classes") + (prefs.off.length || prefs.levels.length < LEVELS.length ? ", some hidden by filters" : "");
    const now = document.getElementById("gc-scroll");
    if (now) {
      const early = days().reduce(function (m, d) { return on(d).reduce(function (x, s) { return Math.min(x, top(s.start)); }, m); }, top("17:00"));
      now.scrollTop = at && scrolled ? at[0] : early - HOUR / 2;
      if (at) now.scrollLeft = at[1];
      scrolled = true;
    }
    nowLine();
    refreshNav();
    const el = focusKey && eventEl(focusKey);
    if (el) el.focus({ preventScroll: true });
  }
  function eventEl(key) { return Array.prototype.find.call(root.querySelectorAll("[data-key]"), function (x) { return x.getAttribute("data-key") === key; }) || null; }
  function nowLine() {
    const el = document.getElementById("gc-now"), d = new Date(), min = d.getHours() * 60 + d.getMinutes();
    if (!el) return;
    el.hidden = min < OPEN * 60 || min > CLOSE * 60;
    el.style.top = top(clock(min)) + "px";
  }
  function go(iso, view) {
    day = mini = iso;
    if (view) { prefs.view = view; savePrefs(); }
    if (query) { query = ""; document.getElementById("gc-q").value = ""; }
    fill();
  }
  function step(n) {
    if (prefs.view === "month") { const d = new Date(day.slice(0, 8) + "01T00:00:00"); d.setMonth(d.getMonth() + n); go(isoOf(d)); return; }
    go(addDays(day, n * { day: 1, week: 7, list: 28 }[prefs.view]));
  }

  /* ---------- 4. Saving ---------- */
  function tidy(r) { /* only keep what differs from "every week of the course" */
    const x = Object.assign({}, r), all = findCourse(x.course).weeks;
    if (x.first === 1) delete x.first;
    if (x.last === all) delete x.last;
    if (x.every === 1) delete x.every;
    return x;
  }
  /* Hard clashes stop a class from being saved. Soft ones are allowed: students can't take both courses. */
  function clashList(mine, others) {
    let hard = "";
    const soft = {};
    mine.forEach(function (m) {
      if (m.change && m.change.cancelled) return;
      others.forEach(function (o) {
        if (o === m || o.date !== m.date || o.start >= m.end || m.start >= o.end || (o.change && o.change.cancelled)) return;
        const at = " on " + longDay(o.date) + ", " + o.start + "–" + o.end + ".";
        if (!hard && o.course.teacher === m.course.teacher) hard = o.course === m.course ? o.course.code + " already has a class" + at : m.course.teacher + " teaches " + o.course.code + at;
        if (!hard && m.room && plainAnswer(m.room) === plainAnswer(o.room)) hard = m.room + " is used by " + o.course.code + at;
        const both = o.levels.filter(function (l) { return m.levels.indexOf(l) !== -1; });
        if (o.course !== m.course && both.length) soft[o.course.code] = both;
      });
    });
    const codes = Object.keys(soft);
    return { hard: hard, soft: codes.length ? "Same time as " + codes.map(function (k) { return k + " (" + levelNames(soft[k]) + ")"; }).join(", ") + ". Those students can't take both." : "" };
  }
  function snapshot() { return { timetable: Store.get("timetable", null), changes: Store.get("classChanges", {}), activity: Activity.all() }; }
  /* Tell the student and the teacher when their own classes have changed */
  function tellAbout(old, next, message) {
    const told = {};
    function look(r) { if (r) told[r.course] = (told[r.course] || []).concat(r); }
    function same(list, r) { return list.some(function (o) { return o.id === r.id && JSON.stringify(o) === JSON.stringify(r); }); }
    old.list.forEach(function (r) { if (!same(next.list, r)) look(r); });
    next.list.forEach(function (r) { if (!same(old.list, r)) look(r); });
    Object.keys(Object.assign({}, old.changes, next.changes)).forEach(function (k) {
      if (JSON.stringify(old.changes[k]) === JSON.stringify(next.changes[k])) return;
      const p = k.split("|"), t = termOn(p[1]), id = p[2] || p[0] + "-" + (t ? t.id : "");
      look(next.list.find(function (r) { return r.id === id; }));
    });
    const many = Object.keys(told).length > 1;
    Object.keys(told).forEach(function (id) {
      const c = findCourse(id), e = enrolmentOf(id), level = accountOf("student").level;
      const note = { key: "times-" + id, icon: "calendar", title: c.code + " class times changed", text: many ? "Check your timetable for the new times." : message, href: "timetable.html" };
      if (e && told[id].some(function (r) { return r.term === e.term && r.levels.indexOf(level) !== -1; })) tellStudent(id, note);
      tellTeacher(id, note);
    });
  }
  /* next: { list, changes, ids } with the weekly classes that changed, and key when only one date did */
  function commit(next, message, focusKey, force) {
    const all = datedAll(next.list, next.changes);
    const mine = all.filter(function (s) { return next.key ? s.key === next.key : next.ids.indexOf(s.row.id) !== -1; });
    const c = clashList(mine, all);
    if (c.hard && !force) { toast("Not saved. " + c.hard, "error"); fill(focusKey); return false; }
    const old = { list: Timetable.all(), changes: Store.get("classChanges", {}) };
    history.push(snapshot());
    Timetable.save(next.list);
    Store.set("classChanges", next.changes);
    tellAbout(old, next, message);
    fill(focusKey);
    toast(message + (c.soft && !force ? " " + c.soft : ""), "success", { label: "Undo", run: undo });
    return true;
  }
  function undo() {
    const last = history.pop();
    if (!last) { toast("Nothing to undo."); return; }
    if (last.timetable) Store.set("timetable", last.timetable); else Store.remove("timetable");
    Store.set("classChanges", last.changes);
    Store.set("activity", last.activity);
    fill();
    toast("Change undone.");
  }
  /* Move notes and cancellations to a changed class. Single dates that were moved return to the new usual time. */
  function rekey(changes, from, to, week) {
    const same = to && ["day", "start", "end", "room"].every(function (k) { return from[k] === to[k]; }), kept = {};
    weeksOf(from).forEach(function (w) {
      const key = keyOf(from, w), c = changes[key];
      if (w < week || !c) return;
      delete changes[key];
      const keep = {};
      Object.keys(c).forEach(function (k) { if (same || k === "note" || k === "cancelled") keep[k] = c[k]; });
      if (to && Object.keys(keep).length && weeksOf(to).indexOf(w) !== -1) kept[keyOf(to, w)] = keep;
    });
    Object.assign(changes, kept);
  }
  /* v: the new values. scope: "one", "following" or "all" */
  function edited(s, v, scope) {
    const r = s.row, changes = Store.get("classChanges", {});
    let list = Timetable.all();
    if (scope === "one") {
      const own = Object.assign({}, changes[s.key]), usual = { date: dateOf(r, s.week), start: r.start, end: r.end, room: r.room };
      Object.keys(usual).forEach(function (k) { if (v[k] === undefined) return; if (v[k] === usual[k]) delete own[k]; else own[k] = v[k]; });
      if (Object.keys(own).length) changes[s.key] = own; else delete changes[s.key];
      return { list: list, changes: changes, ids: [r.id], key: s.key };
    }
    const x = Object.assign({}, r, v, { day: dayKey(v.date) });
    delete x.date;
    if (isOnce(r) && !v.every) x.first = x.last = weekOn(v.date);
    else if (v.every === 0) { x.first = x.last = weekOn(v.date); x.every = 1; }
    else if (isOnce(r)) x.first = weekOn(v.date);
    if (x.every === 0) x.every = 1;
    if (x.last) x.last = Math.max(x.first || 1, x.last);
    const split = scope === "following" && s.week > weeksOf(r)[0];
    if (split) { x.id = newId("c"); if (v.every !== 0) x.first = s.week; }
    const next = tidy(x);
    rekey(changes, r, next, split ? s.week : 1);
    list = list.map(function (o) { return o.id !== r.id ? o : split ? tidy(Object.assign({}, r, { last: s.week - (r.every || 1) })) : next; });
    if (split) list.push(next);
    return { list: list, changes: changes, ids: [next.id], focus: keyOf(next, weeksOf(next).indexOf(s.week) !== -1 ? s.week : weeksOf(next)[0]) };
  }
  function repeatText(r) {
    const w = weeksOf(r);
    return w.length === 1 ? "Doesn't repeat" : "Every " + ((r.every || 1) > 1 ? "second " : "") + DAY_NAMES[r.day] + ", " + formatDate(dateOf(r, w[0]), { day: "numeric", month: "short" }) + " to " + formatDate(dateOf(r, w[w.length - 1]), { day: "numeric", month: "short" });
  }
  /* Ask which dates of a repeating class to change. only: just this date makes sense */
  function askScope(s, title, action, hints, skip, run) {
    const d = openDialog(title, '<form class="modal-form scope-form"><p>' + s.course.code + ", " + repeatText(s.row).replace(/^E/, "e") + ".</p>" + [["one", "This class"], ["following", "This and following classes"], ["all", "All classes"]].filter(function (o) { return skip.indexOf(o[0]) === -1; }).map(function (o, i) {
      return '<div class="choice choice--card"><input type="radio" name="scope" id="sc-' + o[0] + '" value="' + o[0] + '"' + (i ? "" : " checked") + '><label for="sc-' + o[0] + '">' + o[1] + (hints[o[0]] ? '<span class="hint">' + hints[o[0]] + "</span>" : "") + "</label></div>";
    }).join("") + dialogActions(action) + "</form>");
    let done = false;
    d.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); done = true; const v = d.querySelector("[name=scope]:checked").value; d.close(); run(v); });
    d.addEventListener("close", function () { if (!done) fill(s.key); }); /* put a dragged class back */
  }
  /* Used by drag, resize and the editor */
  function change(s, v) {
    const label = s.course.code + " moved to " + longDay(v.date) + ", " + v.start + "–" + v.end + ".";
    function run(scope) { const n = edited(s, v, scope); commit(n, scope === "one" || isOnce(s.row) ? label : s.course.code + " changed: " + DAY_NAMES[dayKey(v.date)] + " " + v.start + "–" + v.end + ".", n.focus || s.key); }
    if (isOnce(s.row)) { run("all"); return; }
    const skip = weekOn(v.date) !== s.week ? ["following", "all"] : [];
    if (v.every !== undefined && seriesChanged(s, v)) skip.push("one");
    if (skip.length === 2) { run("one"); return; } /* another week: only this date can move */
    if (skip.length === 3) { toast("Not saved. To change the course, type, level or repeat, keep the date in the same week.", "error"); fill(s.key); return; }
    askScope(s, "Change repeating class", "Save", { all: termState(findTerm(s.row.term)) === "running" ? "Includes classes that have already run." : "" }, skip, run);
  }
  function seriesChanged(s, v) {
    const r = s.row;
    return v.course !== r.course || v.kind !== r.kind || v.levels.slice().sort().join() !== r.levels.slice().sort().join() || v.every !== (isOnce(r) ? 0 : r.every || 1) || (v.every !== 0 && v.last !== (r.last || s.course.weeks));
  }
  function gone(list, course, term) { return list.some(function (r) { return r.course === course.id && r.term === term; }) ? "" : " " + course.code + " now has no classes in " + findTerm(term).name + ", so students can't register for it."; }
  function remove(s) {
    const r = s.row;
    function run(scope) {
      const changes = Store.get("classChanges", {});
      let list = Timetable.all();
      if (scope === "one") {
        changes[s.key] = Object.assign({}, changes[s.key], { cancelled: true, note: s.own && s.own.note || "Cancelled by student administration." });
        commit({ list: list, changes: changes, ids: [r.id], key: s.key }, s.course.code + " on " + longDay(s.date) + " cancelled.", s.key, true);
        return;
      }
      const split = scope === "following" && s.week > weeksOf(r)[0];
      rekey(changes, r, null, split ? s.week : 1);
      list = split ? list.map(function (o) { return o.id === r.id ? tidy(Object.assign({}, r, { last: s.week - (r.every || 1) })) : o; }) : list.filter(function (o) { return o.id !== r.id; });
      commit({ list: list, changes: changes, ids: [] }, (isOnce(r) ? "Class deleted." : split ? "This and following classes deleted." : "All classes deleted.") + gone(list, s.course, r.term), "", true);
    }
    if (isOnce(r)) run("all");
    else askScope(s, "Delete repeating class", "Delete", { one: "Students see it as cancelled.", all: termState(findTerm(r.term)) === "running" ? "Includes classes that have already run." : "" }, s.change && s.change.cancelled ? ["one"] : [], run);
  }

  /* ---------- 5. Pop-ups and the editor ---------- */
  /* A dialog placed next to what you selected; on phones it sits at the bottom */
  function popover(title, html, anchor) {
    const d = openDialog(title, html, "pop");
    if (window.innerWidth >= 700 && anchor) {
      const b = anchor.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
      const right = b.right + 10 + w < window.innerWidth, left = b.left - 10 - w > 0;
      /* The form grows when it finds a clash: keep all of it on screen */
      new ResizeObserver(function () { d.style.top = Math.max(12, Math.min(b.top, window.innerHeight - d.offsetHeight - 12)) + "px"; }).observe(d);
      d.style.margin = "0";
      d.style.left = (right ? b.right + 10 : left ? b.left - 10 - w : Math.max(12, (window.innerWidth - w) / 2)) + "px";
      d.style.top = Math.max(12, Math.min(b.top, window.innerHeight - h - 12)) + "px";
    }
    return d;
  }
  function openClass(key) {
    const s = find(key), c = s.course, r = s.row, ok = canEdit(s), off = s.change && s.change.cancelled;
    const moved = s.own && ["date", "start", "end", "room"].some(function (k) { return s.own[k] !== undefined; });
    const line = function (ic, text) { return "<li>" + icon(ic) + "<span>" + text + "</span></li>"; };
    const d = popover(c.code + " " + escapeHTML(c.title), '<div class="pop-body ' + catClass(c) + '">' + (s.change ? '<p class="alert ' + (off ? "alert--error" : "alert--info") + '"><strong>' + (off ? "Cancelled. " : "") + "</strong>" + escapeHTML(s.change.note) + "</p>" : "") + '<ul class="pop-facts">' +
      line("clock", "<b>" + longDay(s.date) + ", " + s.start + "–" + s.end + "</b>") + line("repeat", repeatText(r)) + line(s.room ? "pin" : "video", escapeHTML(s.place)) + line("users", escapeHTML(c.teacher) + "<br>" + levelNames(s.levels)) + line("book", s.kind + ", week " + s.week + ": " + escapeHTML(s.topic)) + "</ul>" +
      (ok ? '<div class="modal-actions">' + (off || moved ? '<button type="button" class="btn btn--sm btn--ghost" data-act="reset">' + (off ? "Restore class" : "Back to usual time") + "</button>" : "") + '<button type="button" class="icon-btn" data-act="delete" title="Delete" aria-label="Delete">' + icon("trash") + '</button><button type="button" class="icon-btn" data-act="duplicate" title="Duplicate" aria-label="Duplicate">' + icon("copy") + "</button>" + (off ? "" : '<button type="button" class="btn btn--sm" data-act="edit">' + icon("pencil") + "Edit</button>") + "</div>" : '<p class="hint">' + findTerm(r.term).name + " has finished, so this can't be changed.</p>") + "</div>", eventEl(key));
    d.addEventListener("close", function () { const el = eventEl(key); if (el && !document.querySelector("dialog[open]")) el.focus({ preventScroll: true }); });
    d.addEventListener("click", function (e) {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const act = b.getAttribute("data-act");
      d.close();
      if (act === "edit") editor(valuesOf(s), s);
      if (act === "duplicate") editor(Object.assign(valuesOf(s), { copy: true }), null);
      if (act === "delete") remove(s);
      if (act === "reset") {
        const changes = Store.get("classChanges", {}), own = Object.assign({}, changes[key]);
        (off ? ["cancelled", "note"] : ["date", "start", "end", "room"]).forEach(function (k) { delete own[k]; });
        if (Object.keys(own).length) changes[key] = own; else delete changes[key];
        commit({ list: Timetable.all(), changes: changes, ids: [r.id], key: key }, off ? "Class restored." : "Class is back at its usual time.", key);
      }
    });
  }
  function valuesOf(s) {
    const r = s.row;
    return { course: r.course, kind: r.kind, levels: LEVELS.map(function (l) { return l.id; }).filter(function (l) { return r.levels.indexOf(l) !== -1; }), date: s.date, start: s.start, end: s.end, room: s.room, every: isOnce(r) ? 0 : r.every || 1, last: r.last || s.course.weeks };
  }
  function blank(date, start, end, course) {
    const open = COURSES.filter(function (c) { return prefs.off.indexOf(c.id) === -1; });
    const c = course || (open.length === 1 ? open[0].id : "");
    return { course: c, kind: "Lecture", levels: prefs.levels.length ? prefs.levels.slice() : LEVELS.map(function (l) { return l.id; }), date: date, start: start, end: end, room: "", every: 1, last: c ? findCourse(c).weeks : TERM_WEEKS };
  }
  /* The weekly class these values describe */
  function rowOf(v, id) {
    const first = weekOn(v.date);
    return tidy({ id: id || newId("c"), course: v.course, term: termOn(v.date).id, kind: v.kind, levels: v.levels, day: dayKey(v.date), start: v.start, end: v.end, room: v.room, first: first, last: v.every ? Math.max(first, v.last) : first, every: v.every || 1 });
  }
  function rooms() {
    return Timetable.all().concat(COURSES).map(function (r) { return r.room; }).filter(function (r, i, a) { return r && a.indexOf(r) === i; }).sort();
  }
  function courseOptions(v) { return (v.course ? "" : '<option value="">Choose a course</option>') + optionList(COURSES.map(function (c) { return [c.id, c.code + " " + c.title]; }), v.course); }
  function levelPicks(v) {
    return '<fieldset class="field q-edit" id="f-levels"><legend>Study level</legend><div class="level-picks">' + LEVELS.map(function (l) { return '<div class="choice"><input type="checkbox" id="f-' + l.id + '" value="' + l.id + '"' + (v.levels.indexOf(l.id) !== -1 ? " checked" : "") + '><label for="f-' + l.id + '">' + l.name + "</label></div>"; }).join("") + '</div><span class="field-error" id="f-levels-err"></span></fieldset>';
  }
  function whenFields(v) {
    return '<div class="when-fields">' + formField("f-date", "Date", '<input id="f-date" type="date" required min="' + TERMS[0].starts + '" max="' + TERMS[TERMS.length - 1].ends + '" value="' + v.date + '" aria-describedby="f-date-err">') +
      formField("f-start", "Starts", '<input id="f-start" type="time" step="300" required value="' + v.start + '" aria-describedby="f-start-err">') + formField("f-end", "Ends", '<input id="f-end" type="time" step="300" required value="' + v.end + '" aria-describedby="f-end-err">') + "</div>";
  }
  /* The pickers know the terms, and the end time is listed by length */
  Pickers.set("f-date", { off: dateProblem, note: function (d) { return termOn(d).name + ", week " + weekOn(d); } });
  Pickers.set("f-end", { from: function () { return document.getElementById("f-start").value; } });
  /* Reads the fields that are on the form; the rest keep their value in v */
  function readForm(d, v) {
    const get = function (id, or) { const el = d.querySelector("#" + id); return el ? el.value.trim() : or; };
    return { course: get("f-course", v.course), kind: get("f-kind", v.kind), date: get("f-date", v.date), start: get("f-start", v.start), end: get("f-end", v.end), room: get("f-room", v.room), every: +get("f-every", v.every), last: +get("f-last", v.last), copy: v.copy,
      levels: Array.prototype.map.call(d.querySelectorAll("#f-levels input:checked"), function (i) { return i.value; }) };
  }
  function formErrors(v) {
    const length = v.start && v.end ? toMinutes(v.end) - toMinutes(v.start) : 0;
    return [["f-course", v.course ? "" : "Choose a course."], ["f-levels", v.levels.length ? "" : "Choose at least one study level."], ["f-date", dateProblem(v.date)], ["f-start", !v.start ? "Enter a start time." : v.start < "07:00" ? "Start at 07:00 or later." : ""],
      ["f-end", !v.end ? "Enter an end time." : v.start && length < 30 ? "End at least 30 minutes after the start." : v.end > "22:00" ? "End by 22:00." : ""]];
  }
  function ready(v) { return formErrors(v).every(function (x) { return !x[1]; }); }
  /* Everything else in the timetable while this class is being edited */
  function othersFor(s) { return sessions.filter(function (o) { return !s || o.row.id !== s.row.id; }); }
  /* The nearest times with no clash of any kind, in the same week */
  function suggestions(v, others) {
    const length = toMinutes(v.end) - toMinutes(v.start), tries = [], week = monday(v.date);
    for (let i = 0; i < 6; i++) for (let m = 8 * 60; m + length <= 21 * 60; m += 30) {
      const date = addDays(week, i);
      if (!dateProblem(date)) tries.push({ date: date, start: clock(m), end: clock(m + length), cost: Math.abs(m - toMinutes(v.start)) + (date === v.date ? 0 : 60 + 30 * Math.abs(i - DAY_KEYS.indexOf(dayKey(v.date)))) });
    }
    tries.sort(function (a, b) { return a.cost - b.cost; });
    const out = [];
    for (let i = 0; i < tries.length && out.length < 3; i++) {
      const c = clashList(datedClasses(rowOf(Object.assign({}, v, tries[i]), "try"), {}), others);
      if (!c.hard && !c.soft && !out.some(function (o) { return o.date === tries[i].date; })) out.push(tries[i]);
    }
    return out;
  }
  /* Live check under the form: clashes, better times and free rooms */
  function check(d, v, s) {
    const box = d.querySelector("#f-check"), rep = d.querySelector("#f-repeat");
    if (rep) rep.textContent = ready(v) ? repeatText(rowOf(v, "try")) : "";
    if (!ready(v)) { box.innerHTML = ""; return; }
    const others = othersFor(s), c = clashList(datedClasses(rowOf(v, "try"), {}), others);
    const better = c.hard || c.soft ? suggestions(v, others) : [];
    box.innerHTML = '<p class="alert ' + (c.hard ? "alert--error" : c.soft ? "alert--info" : "alert--success") + '">' + escapeHTML(c.hard || c.soft || "No clashes.") + "</p>" + (better.length ? '<div class="gc-suggest"><span>Free times</span>' + better.map(function (b) { return '<button type="button" data-time="' + b.date + "|" + b.start + "|" + b.end + '">' + formatDate(b.date, { weekday: "short", day: "numeric", month: "short" }) + ", " + b.start + "</button>"; }).join("") + "</div>" : "");
    const free = d.querySelector("#f-rooms");
    if (free) {
      const list = rooms().filter(function (r) { return r !== v.room && !clashList(datedClasses(rowOf(Object.assign({}, v, { room: r }), "try"), {}), others.filter(function (o) { return plainAnswer(o.room) === plainAnswer(r); })).hard; });
      free.innerHTML = list.length ? "<span>Free rooms</span>" + list.map(function (r) { return '<button type="button" data-room="' + escapeHTML(r) + '">' + escapeHTML(r.split(",")[0]) + "</button>"; }).join("") : "<span>No known room is free then.</span>";
    }
  }
  /* Shared by the quick form and the full editor. s: the class being edited, or null */
  function bindForm(d, v, s, onChange) {
    const form = d.querySelector("form");
    let length = toMinutes(v.end) - toMinutes(v.start);
    function update() { const x = readForm(d, v); check(d, x, s); if (onChange) onChange(x); }
    form.addEventListener("input", function (e) {
      const start = d.querySelector("#f-start"), end = d.querySelector("#f-end");
      if (e.target === start && start.value) end.value = clock(Math.min(CLOSE * 60, toMinutes(start.value) + length)); /* keep the length */
      if (e.target === end && end.value && start.value && toMinutes(end.value) > toMinutes(start.value)) length = toMinutes(end.value) - toMinutes(start.value);
      if (e.target.id === "f-course" && e.target.value) { v.last = findCourse(e.target.value).weeks; const last = d.querySelector("#f-last"); if (last) last.value = v.last; }
      update();
    });
    form.addEventListener("click", function (e) {
      const t = e.target.closest("[data-time]"), r = e.target.closest("[data-room]");
      if (t) { const p = t.getAttribute("data-time").split("|"); d.querySelector("#f-date").value = p[0]; d.querySelector("#f-start").value = p[1]; d.querySelector("#f-end").value = p[2]; d.querySelector("#f-start").focus(); }
      if (r) { d.querySelector("#f-room").value = r.getAttribute("data-room"); d.querySelector("#f-room").focus(); }
      if (t || r) update();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const x = readForm(d, v);
      if (!checkFields(d, formErrors(x))) return;
      if (s) {
        if (termOn(x.date).id !== s.row.term) { checkFields(d, [["f-date", "Stay in " + findTerm(s.row.term).name + ". To use another term, duplicate the class."]]); return; }
        const old = valuesOf(s), series = seriesChanged(s, x);
        delete x.copy;
        d.close();
        if (series) change(s, x);
        else if (["date", "start", "end", "room"].some(function (k) { return x[k] !== old[k]; })) change(s, { date: x.date, start: x.start, end: x.end, room: x.room });
        return;
      }
      const r = rowOf(x), list = Timetable.all().concat(r), all = datedAll(list, Store.get("classChanges", {}));
      const hard = clashList(all.filter(function (o) { return o.row.id === r.id; }), all).hard;
      if (hard) { check(d, x, null); d.querySelector("#f-start").focus(); return; }
      prefs.off = prefs.off.filter(function (id) { return id !== r.course; }); /* never hide what was just made */
      if (!r.levels.some(function (l) { return prefs.levels.indexOf(l) !== -1; })) { prefs.levels = prefs.levels.concat(r.levels); syncLevels(); }
      savePrefs();
      d.close();
      day = mini = x.date;
      commit({ list: list, changes: Store.get("classChanges", {}), ids: [r.id] }, findCourse(r.course).code + " added. " + repeatText(r) + ".", keyOf(r, weeksOf(r)[0]));
    });
    update();
  }
  /* Small form next to the slot you picked, with a preview on the calendar */
  function quick(v, anchor) {
    const col = root.querySelector('.gc-col[data-date="' + v.date + '"]');
    let ghost = null;
    function preview(x) {
      if (ghost) ghost.remove();
      const at = root.querySelector('.gc-col[data-date="' + x.date + '"]');
      if (!at || !x.start || !x.end || x.start >= x.end) { ghost = null; return; }
      ghost = ghostIn(at, x.start, x.end, x.course ? findCourse(x.course) : null);
    }
    preview(v);
    const d = popover("New class", '<form class="modal-form" novalidate>' + formField("f-course", "Course", '<select id="f-course" aria-describedby="f-course-err">' + courseOptions(v) + "</select>") + whenFields(v) + '<p class="hint" id="f-repeat"></p>' + levelPicks(v) +
      '<div class="modal-foot"><div id="f-check" role="status"></div><div class="modal-actions"><button type="button" class="btn btn--sm btn--ghost" data-more-options>More options</button><button type="submit" class="btn btn--sm">Save</button></div></div></form>', ghost || anchor || col);
    bindForm(d, v, null, preview);
    d.querySelector("#f-course").focus();
    d.querySelector("[data-more-options]").addEventListener("click", function () { const x = readForm(d, v); d.close(); editor(x, null); });
    d.addEventListener("close", function () { if (ghost) ghost.remove(); });
  }
  function editor(v, s) {
    const t = termOn(v.date) || nowTerm(), weeks = [];
    for (let w = 1; w <= TERM_WEEKS; w++) weeks.push([String(w), "Week " + w + " (" + formatDate(addDays(t.starts, (w - 1) * 7), { day: "numeric", month: "short" }) + ")"]);
    const d = openDialog(s ? "Edit class" : v.copy ? "Duplicate class" : "New class", '<form class="modal-form" novalidate><div class="form-pair">' + formField("f-course", "Course", '<select id="f-course" aria-describedby="f-course-err">' + courseOptions(v) + "</select>") +
      formField("f-kind", "Type", '<select id="f-kind">' + optionList(["Lecture", "Tutorial", "Lab", "Workshop"].map(function (k) { return [k, k]; }), v.kind) + "</select>") + "</div>" + whenFields(v) +
      '<div class="form-pair">' + formField("f-every", "Repeat", '<select id="f-every">' + optionList([["1", "Every week"], ["2", "Every 2 weeks"], ["0", "Doesn't repeat"]], String(v.every)) + "</select>") + formField("f-last", "Until", '<select id="f-last">' + optionList(weeks, String(v.last)) + "</select>") + '</div><p class="hint" id="f-repeat"></p>' + levelPicks(v) +
      formField("f-room", "Room", '<input id="f-room" type="text" maxlength="60" value="' + escapeHTML(v.room) + '" aria-describedby="f-room-hint">', "Leave empty for a live video class.") + '<div class="gc-suggest" id="f-rooms"></div><div class="modal-foot"><div id="f-check" role="status"></div>' + dialogActions("Save") + "</div></form>");
    const every = d.querySelector("#f-every"), last = d.querySelector("#f-last");
    function sync() { last.disabled = every.value === "0"; }
    every.addEventListener("change", sync);
    sync();
    bindForm(d, v, s);
    d.addEventListener("close", function () { const el = s && eventEl(s.key); if (el && !document.querySelector("dialog[open]")) el.focus({ preventScroll: true }); });
  }
  /* Create button and shortcut: the day on screen, at a usual class time */
  function create(course) {
    let date = [day].concat(prefs.view === "week" ? days() : []).find(function (d) { return !dateProblem(d); });
    if (!date) { const t = TERMS.find(function (x) { return termState(x) !== "finished" && x.ends >= day && x.starts >= day; }) || TERMS.find(function (x) { return termState(x) !== "finished"; }); date = t ? (t.starts > todayISO() ? t.starts : todayISO()) : day; if (dayKey(date) === "Sun") date = addDays(date, 1); }
    if (date !== day) { day = mini = date; fill(); }
    const v = blank(date, "18:00", "20:00", course);
    /* For a known course, start at the nearest time without a clash */
    if (course) { const others = othersFor(null), c = clashList(datedClasses(rowOf(v, "try"), {}), others); if (c.hard || c.soft) Object.assign(v, suggestions(v, others)[0]); }
    editor(v, null);
  }

  /* ---------- 6. Copy and delete a timetable ---------- */
  function pickFields(withFrom) {
    const t = nowTerm();
    return (withFrom ? formField("y-from", "Copy from", '<select id="y-from">' + optionList(TERMS.filter(function (x) { return x.id !== t.id; }).map(function (x) { return [x.id, x.name]; }), "") + "</select>") : "") +
      '<div class="form-pair">' + formField("y-course", "Course", '<select id="y-course">' + optionList([["", "All courses"]].concat(COURSES.map(function (c) { return [c.id, c.code + " " + c.title]; })), "") + "</select>") + formField("y-level", "Study level", '<select id="y-level">' + optionList([["", "All levels"]].concat(LEVELS.map(function (l) { return [l.id, l.name]; })), "") + "</select>") + "</div>" + '<p class="alert alert--info" id="y-count" role="status"></p>';
  }
  function bulk(title, withFrom, action, plan) {
    const t = nowTerm();
    if (termState(t) === "finished") { toast(t.name + " has finished, so it can't be changed.", "error"); return; }
    const d = openDialog(title + t.name, '<form class="modal-form" novalidate>' + pickFields(withFrom) + dialogActions(action) + "</form>");
    const get = function (id) { const el = d.querySelector("#" + id); return el ? el.value : ""; };
    function now() { return plan(t, get("y-course"), get("y-level"), get("y-from")); }
    function count() { const p = now(); d.querySelector("#y-count").textContent = p.text; d.querySelector("[type=submit]").disabled = !p.n; }
    d.querySelector("form").addEventListener("input", count);
    d.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); const p = now(); d.close(); if (p.n) commit(p.next, p.done, "", true); });
    count();
    if (!withFrom) d.querySelector("[type=submit]").classList.add("btn--danger");
  }
  function copyPlan(t, course, level, from) {
    const list = Timetable.all();
    let done = 0, busy = 0;
    list.filter(function (r) { return r.term === from && (!course || r.course === course) && (!level || r.levels.indexOf(level) !== -1); }).forEach(function (r) {
      const levels = level ? [level] : r.levels;
      const twin = list.find(function (o) { return o.term === t.id && o.course === r.course && o.day === r.day && o.start === r.start && o.end === r.end && weeksOf(o).join() === weeksOf(r).join(); });
      if (twin) { /* the same class is here: add any level it lacks */
        const add = levels.filter(function (l) { return twin.levels.indexOf(l) === -1; });
        if (add.length) { list[list.indexOf(twin)] = Object.assign({}, twin, { levels: twin.levels.concat(add) }); done += 1; }
        return;
      }
      const x = Object.assign({}, r, { id: newId("c"), term: t.id, levels: levels });
      if (clashList(datedClasses(x, {}), datedAll(list.filter(function (o) { return o.term === t.id; }), {})).hard) { busy += 1; return; }
      list.push(x); done += 1;
    });
    const skipped = busy ? " " + plural(busy, "class", "classes") + " skipped: the teacher or room is busy, or the course has a class then." : "";
    return { n: done, text: (done ? plural(done, "weekly class", "weekly classes") + " to copy." : "Nothing to copy.") + skipped, done: plural(done, "weekly class", "weekly classes") + " copied to " + t.name + "." + skipped, next: { list: list, changes: Store.get("classChanges", {}), ids: [] } };
  }
  function clearPlan(t, course, level) {
    const changes = Store.get("classChanges", {});
    let n = 0, shared = 0;
    const list = Timetable.all().reduce(function (out, r) {
      if (r.term !== t.id || (course && r.course !== course) || (level && r.levels.indexOf(level) === -1)) return out.concat(r);
      n += 1;
      const rest = level ? r.levels.filter(function (l) { return l !== level; }) : [];
      if (rest.length) { shared += 1; return out.concat(Object.assign({}, r, { levels: rest })); }
      rekey(changes, r, null, 1);
      return out;
    }, []);
    const empty = COURSES.filter(function (c) { return Enrolments.inTerm(t.id).indexOf(c.id) !== -1 && !list.some(function (r) { return r.term === t.id && r.course === c.id; }); });
    return { n: n, text: (n ? plural(n, "weekly class", "weekly classes") + " to delete." : "Nothing to delete.") + (shared ? " " + plural(shared, "class", "classes") + " shared with other levels stay for them." : "") + (empty.length ? " Students are already in " + empty.map(function (c) { return c.code; }).join(", ") + "." : ""), done: plural(n, "weekly class", "weekly classes") + " deleted from " + t.name + ".", next: { list: list, changes: changes, ids: [] } };
  }

  /* ---------- 7. Mouse: create, move, resize. Touch: tap to create or open ---------- */
  function ghostIn(col, start, end, c) {
    const g = document.createElement("div");
    g.className = "gc-event gc-ghost " + (c ? catClass(c) : "");
    g.style.cssText = "top:" + top(start) + "px;height:" + ((toMinutes(end) - toMinutes(start)) / 60 * HOUR - 2) + "px;left:0;width:calc(100% - 3px)";
    g.innerHTML = "<strong>" + (c ? c.code : "New class") + "</strong><span>" + start + "–" + end + "</span>";
    col.appendChild(g);
    return g;
  }
  function minuteAt(col, y, snap) {
    const m = OPEN * 60 + (y - col.getBoundingClientRect().top) / HOUR * 60;
    return Math.max(OPEN * 60, Math.min(CLOSE * 60, Math.floor(m / snap) * snap));
  }
  function slotUnder(e, sel) { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest(sel); }
  function pickSlot(date, from, to, anchor) {
    const no = dateProblem(date);
    if (no) { toast(no, "error"); return; }
    quick(blank(date, clock(from), clock(to)), anchor);
  }
  root.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || e.pointerType === "touch") return;
    const ev = e.target.closest(".gc-event"), col = e.target.closest(".gc-col"), s = ev && find(ev.getAttribute("data-key"));
    if (s && (!canEdit(s) || ev.classList.contains("gc-line") || (s.change && s.change.cancelled))) return;
    if (s) drag = { mode: e.target.closest(".gc-resize") ? "resize" : ev.classList.contains("gc-chip") ? "day" : "move", s: s, el: ev, col: col, grab: col ? minuteAt(col, e.clientY, 1) - toMinutes(s.start) : 0 };
    else if (col && !e.target.closest("button")) { drag = { mode: "create", col: col, from: minuteAt(col, e.clientY, SNAP) }; e.preventDefault(); }
    else return;
    drag.x = e.clientX; drag.y = e.clientY;
  });
  document.addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (!drag.on) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return;
      if (drag.mode === "create" && dateProblem(drag.col.getAttribute("data-date"))) { drag = null; return; }
      drag.on = true;
      document.body.classList.add("gc-dragging", "gc-dragging--" + drag.mode);
      if (drag.el) drag.el.classList.add("is-dragged");
    }
    e.preventDefault();
    const box = document.getElementById("gc-scroll");
    if (box) { const b = box.getBoundingClientRect(); if (e.clientY > b.bottom - 28) box.scrollTop += 10; if (e.clientY < b.top + 80) box.scrollTop -= 10; }
    if (drag.mode === "day") {
      const cell = slotUnder(e, ".gc-cell");
      root.querySelectorAll(".gc-cell.is-target").forEach(function (c) { c.classList.remove("is-target"); });
      drag.date = cell && !dateProblem(cell.getAttribute("data-date")) && termOn(cell.getAttribute("data-date")).id === drag.s.row.term ? cell.getAttribute("data-date") : null;
      if (drag.date) cell.classList.add("is-target");
      return;
    }
    if (drag.mode === "move") {
      const col = slotUnder(e, ".gc-col");
      if (col && !dateProblem(col.getAttribute("data-date")) && termOn(col.getAttribute("data-date")).id === drag.s.row.term) drag.col = col;
      const length = toMinutes(drag.s.end) - toMinutes(drag.s.start);
      drag.a = Math.max(OPEN * 60, Math.min(CLOSE * 60 - length, Math.round((minuteAt(drag.col, e.clientY, 1) - drag.grab) / SNAP) * SNAP));
      drag.b = drag.a + length;
    } else {
      const at = minuteAt(drag.col, e.clientY + HOUR * SNAP / 120, SNAP);
      const from = drag.mode === "resize" ? toMinutes(drag.s.start) : drag.from;
      drag.a = drag.mode === "create" && at < from ? at : from;
      drag.b = drag.mode === "create" && at < from ? from : Math.max(from + 30, at);
      if (drag.b - drag.a < 30) drag.a = drag.b - 30;
    }
    if (drag.ghost) drag.ghost.remove();
    drag.ghost = ghostIn(drag.col, clock(drag.a), clock(drag.b), drag.s && drag.s.course);
  });
  function endDrag() {
    const x = drag;
    drag = null;
    document.body.classList.remove("gc-dragging", "gc-dragging--create", "gc-dragging--move", "gc-dragging--resize", "gc-dragging--day");
    if (x && x.ghost) x.ghost.remove();
    if (x && x.el) x.el.classList.remove("is-dragged");
    root.querySelectorAll(".is-target").forEach(function (c) { c.classList.remove("is-target"); });
    if (x && x.on) { justDragged = true; setTimeout(function () { justDragged = false; }, 0); }
    return x;
  }
  document.addEventListener("pointerup", function (e) {
    if (!drag) return;
    const x = endDrag();
    if (x.mode === "create") {
      /* A plain click gives a two-hour class from the half hour you clicked */
      const from = x.on ? x.a : Math.min(CLOSE * 60 - 120, Math.floor(x.from / 30) * 30), date = x.col.getAttribute("data-date");
      setTimeout(function () { pickSlot(date, from, x.on ? x.b : from + 120, x.col); }, 0);
      return;
    }
    if (!x.on) return; /* a click: opens the details */
    const s = x.s, v = { date: x.mode === "day" ? x.date : x.col.getAttribute("data-date"), start: x.mode === "day" ? s.start : clock(x.a), end: x.mode === "day" ? s.end : clock(x.b) };
    if (v.date && (v.date !== s.date || v.start !== s.start || v.end !== s.end)) setTimeout(function () { change(s, v); }, 0);
  });
  document.addEventListener("pointercancel", endDrag);

  /* ---------- 8. Clicks, filters and keyboard ---------- */
  const ACTIONS = {
    today: function () { scrolled = false; go(todayISO()); }, prev: function () { step(-1); }, next: function () { step(1); },
    create: function () { create(); }, undo: undo, keys: keysDialog,
    copy: function () { bulk("Copy classes to ", true, "Copy classes", copyPlan); }, clear: function () { bulk("Delete classes from ", false, "Delete classes", clearPlan); },
    side: function () { prefs.side = !prefs.side; savePrefs(); document.getElementById("gc").classList.toggle("has-side", prefs.side); root.querySelector('[data-do="side"]').setAttribute("aria-expanded", String(prefs.side)); },
    "all-courses": function () { prefs.off = prefs.off.length ? [] : COURSES.map(function (c) { return c.id; }); savePrefs(); fill(); },
    "clear-search": function () { query = document.getElementById("gc-q").value = ""; fill(); document.getElementById("gc-q").focus(); }
  };
  function syncLevels() { root.querySelectorAll("[data-show-level]").forEach(function (i) { i.checked = prefs.levels.indexOf(i.getAttribute("data-show-level")) !== -1; }); }
  function refocus(sel) { const el = root.querySelector(sel); if (el) el.focus({ preventScroll: true }); }
  root.addEventListener("click", function (e) {
    if (justDragged) return;
    const ev = e.target.closest(".gc-event[data-key]"), b = e.target.closest("button");
    if (ev) { openClass(ev.getAttribute("data-key")); return; }
    if (!b) {
      const cell = e.target.closest(".gc-cell"), col = e.target.closest(".gc-col");
      if (cell) pickSlot(cell.getAttribute("data-date"), 18 * 60, 20 * 60, cell);
      else if (col && e.pointerType === "touch") { const from = Math.min(CLOSE * 60 - 120, minuteAt(col, e.clientY, 30)); pickSlot(col.getAttribute("data-date"), from, from + 120, col); }
      return;
    }
    const get = function (k) { return b.getAttribute("data-" + k); };
    if (get("do")) ACTIONS[get("do")]();
    else if (get("view")) { query = document.getElementById("gc-q").value = ""; prefs.view = get("view"); savePrefs(); scrolled = false; fill(); }
    else if (get("open-day")) { scrolled = false; go(get("open-day"), "day"); refocus('[data-view="day"]'); }
    else if (get("day")) { go(get("day")); refocus('#gc-mini [data-day="' + get("day") + '"]'); }
    else if (get("mini-go")) { mini = Pickers.shiftMonth(mini, +get("mini-go")); document.getElementById("gc-mini").innerHTML = miniMonth(); refocus('[data-mini-go="' + get("mini-go") + '"]'); }
    else if (get("only")) { const others = COURSES.map(function (c) { return c.id; }).filter(function (id) { return id !== get("only"); }); prefs.off = others; savePrefs(); fill(); refocus('[data-only="' + get("only") + '"]'); }
    else if (get("new-course")) create(get("new-course"));
  });
  root.addEventListener("change", function (e) {
    const t = e.target, id = t.getAttribute("data-course"), level = t.getAttribute("data-show-level");
    if (id) { prefs.off = prefs.off.filter(function (x) { return x !== id; }).concat(t.checked ? [] : id); savePrefs(); fill(); refocus('[data-course="' + id + '"]'); }
    if (level) { prefs.levels = prefs.levels.filter(function (x) { return x !== level; }).concat(t.checked ? level : []); savePrefs(); fill(); }
    if (t.id === "gc-jump") { const x = findTerm(t.value); scrolled = false; go(termState(x) === "running" ? todayISO() : x.starts); }
  });
  root.addEventListener("input", function (e) { if (e.target.id === "gc-q") { query = e.target.value.trim(); fill(); } });
  root.addEventListener("keydown", function (e) {
    const ev = e.target.closest(".gc-event[data-key]"), m = e.target.closest("#gc-mini [data-day]");
    if (ev && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openClass(ev.getAttribute("data-key")); }
    if (ev && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); const s = find(ev.getAttribute("data-key")); if (canEdit(s)) remove(s); }
    const to = m && Pickers.dayForKey(e, m.getAttribute("data-day"));
    if (to) { e.preventDefault(); mini = to; document.getElementById("gc-mini").innerHTML = miniMonth(); refocus('#gc-mini [data-day="' + mini + '"]'); }
  });
  const KEYS = [["C", "Create a class", "create"], ["T", "Today", "today"], ["J", "Next", "next"], ["K", "Previous", "prev"], ["D", "Day view"], ["W", "Week view"], ["M", "Month view"], ["L", "List view"], ["/", "Search"], ["?", "Show shortcuts", "keys"]];
  function keysDialog() {
    const d = openDialog("Keyboard shortcuts", '<dl class="gc-keys">' + KEYS.map(function (k) { return "<dt><kbd>" + k[0] + "</kbd></dt><dd>" + k[1] + "</dd>"; }).join("") + "<dt><kbd>Ctrl</kbd> or <kbd>⌘</kbd> <kbd>Z</kbd></dt><dd>Undo</dd><dt><kbd>Enter</kbd></dt><dd>Open the selected class</dd><dt><kbd>Delete</kbd></dt><dd>Delete the selected class</dd><dt><kbd>Esc</kbd></dt><dd>Stop dragging, or close</dd></dl>" +
      '<div class="choice"><input type="checkbox" id="keys-on"' + (prefs.keys ? " checked" : "") + '><label for="keys-on">Use single-letter shortcuts</label></div>');
    d.querySelector("#keys-on").addEventListener("change", function (e) { prefs.keys = e.target.checked; savePrefs(); });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && drag) { endDrag(); return; }
    if (document.querySelector("dialog[open]") || e.target.matches("input:not([type=checkbox]), select, textarea")) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || !prefs.keys) return;
    const k = e.key.toLowerCase(), view = { d: "day", w: "week", m: "month", l: "list" }[k], hit = KEYS.find(function (x) { return x[0].toLowerCase() === k; });
    if (!hit) return;
    e.preventDefault();
    if (view) root.querySelector('[data-view="' + view + '"]').click();
    else if (k === "/") document.getElementById("gc-q").focus();
    else ACTIONS[hit[2]]();
  });
  setInterval(nowLine, 60000);

  if (window.matchMedia("(pointer: coarse)").matches) document.getElementById("dash-sub").textContent = "Tap a free time to create a class. Tap a class to change it.";
  startDashboard({ schedule: { html: shell, after: function () { fill(); } } });
  const fresh = new URLSearchParams(location.search).get("new");
  if (fresh) {
    try { history.replaceState(null, "", location.pathname); } catch (e) { /* not available from disk */ }
    create(findCourse(fresh) ? fresh : "");
  }
});
