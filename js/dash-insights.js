/* eduEnroll – Admin dashboard (admin.html): trends and figures for one term.
   Registrations and enrolments over time, fees collected, where the money stands, seats filled,
   registrations by study area and course ratings. Every chart has a tooltip and a table of its numbers.

   The figures come from the registrations, payments, seats and reviews that are saved. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");
  const RANGES = [[7, "7 days"], [30, "30 days"], [90, "90 days"]];
  let days = 30, term = TERM.id, data = null;

  /* ---------- Dates ---------- */
  function short(iso) { return formatDate(iso, { day: "numeric", month: "short" }); }
  /* Daily up to 30 days, weekly for 90 */
  function buckets(n, end) {
    end = end || todayISO();
    if (n <= 30) { const out = []; for (let i = n - 1; i >= 0; i--) { const d = addDays(end, -i); out.push({ from: d, to: d, label: short(d) }); } return out; }
    const out = []; for (let k = Math.ceil(n / 7) - 1; k >= 0; k--) { const to = addDays(end, -k * 7), from = addDays(to, -6); out.push({ from: from, to: to, label: short(from) }); } return out;
  }
  function inside(iso, from, to) { return !!iso && iso >= from && iso <= to; }

  /* ---------- The data: one list of registrations and one of fees, for the chosen term ----------
     registration: { course, asked: date, done: date enrolled or null, status: enrolled | waiting }
     fee: { course, status (PAY_STATUS key), amount, at: date of the last change } */
  function realData() {
    const regs = Enrolments.all().filter(function (e) { return e.term === term; }).map(function (e) {
      const pay = Payments.lineOf(e.id), on = e.status === "Enrolled" || e.status === "Completed";
      const paid = pay && pay.line.status === "paid" && pay.line.at ? isoOf(new Date(pay.line.at)) : "";
      return { course: e.id, asked: e.date || todayISO(), done: on ? paid || e.date || todayISO() : null, status: on ? "enrolled" : "waiting" };
    });
    const fees = [];
    Payments.all().forEach(function (p) { p.lines.forEach(function (l) { if (l.term === term) fees.push({ course: l.course, status: l.status, amount: l.fee || 0, at: isoOf(new Date(l.at || p.at)) }); }); });
    const ratings = listedCourses().map(function (c) { const s = Reviews.summary(c.id); return { course: c.id, average: s.average, count: s.count }; });
    return { regs: regs, fees: fees, ratings: ratings };
  }
  function load() { data = realData(); }

  /* ---------- Figures ---------- */
  function money$(n) { return "$" + Charts.compact(Math.round(n)); }
  function count(list, key, from, to) { return list.filter(function (r) { return inside(r[key], from, to); }).length; }
  function paid(from, to) { return data.fees.filter(function (f) { return f.status === "paid" && inside(f.at, from, to); }).reduce(function (s, f) { return s + f.amount; }, 0); }
  function series(fn) { return buckets(days).map(function (b) { return fn(b.from, b.to); }); }
  function window2() { const to = todayISO(), from = addDays(to, -(days - 1)); return { from: from, to: to, pfrom: addDays(from, -days), pto: addDays(from, -1) }; }
  function delta(now, before) {
    if (!now && !before) return '<span class="kpi-delta">' + icon("minus") + "No change</span>";
    if (!before) return '<span class="kpi-delta is-up">' + icon("up") + "New this period</span>";
    const pct = Math.round((now - before) / before * 100);
    return '<span class="kpi-delta ' + (pct > 0 ? "is-up" : pct < 0 ? "is-down" : "") + '">' + icon(pct > 0 ? "up" : pct < 0 ? "down" : "minus") + '<span class="visually-hidden">' + (pct > 0 ? "Up " : pct < 0 ? "Down " : "") + "</span>" + Math.abs(pct) + "% vs previous " + days + " days</span>";
  }
  function tile(iconName, label, value, extra, spark) {
    return '<div class="kpi-tile"><div class="kpi-top"><span class="kpi-icon" aria-hidden="true">' + icon(iconName) + "</span><span>" + label + '</span></div><strong class="kpi-value">' + value + "</strong>" + (extra || "") + (spark || "") + "</div>";
  }
  function seats() {
    return listedCourses().map(function (c) { return { id: c.id, code: c.code, name: c.code + " " + c.title, value: data.regs.filter(function (r) { return r.course === c.id && r.status === "enrolled"; }).length, max: c.capacity || 0 }; }).sort(function (a, b) { return (b.max ? b.value / b.max : -1) - (a.max ? a.value / a.max : -1); });
  }
  /* Every figure the page talks about, worked out once per draw */
  function figures() {
    const w = window2(), st = seats(), cap = st.reduce(function (s, r) { return s + r.max; }, 0), taken = st.reduce(function (s, r) { return s + r.value; }, 0);
    const rated = data.ratings.filter(function (r) { return r.count; }), n = rated.reduce(function (s, r) { return s + r.count; }, 0);
    return {
      regs: count(data.regs, "asked", w.from, w.to), regsBefore: count(data.regs, "asked", w.pfrom, w.pto),
      ins: count(data.regs, "done", w.from, w.to), insBefore: count(data.regs, "done", w.pfrom, w.pto),
      cash: paid(w.from, w.to), cashBefore: paid(w.pfrom, w.pto),
      held: data.fees.filter(function (f) { return f.status === "held"; }).reduce(function (s, f) { return s + f.amount; }, 0), waiting: data.regs.filter(function (r) { return r.status === "waiting"; }).length,
      seats: st, cap: cap, taken: taken, fill: cap ? Math.round(taken / cap * 100) : 0,
      reviews: n, avg: n ? Math.round(rated.reduce(function (s, r) { return s + r.average * r.count; }, 0) / n * 10) / 10 : 0
    };
  }
  function pctChange(now, before) { return before ? Math.round((now - before) / before * 100) : null; }

  /* ---------- 1. The headline: one big number, its trend, and what it means in words ---------- */
  function story(F) {
    const p = "last " + days + " days";
    if (!F.regs && !F.ins && !F.cash) return "No registrations in the " + p + ". This page fills in as students register.";
    const ch = pctChange(F.regs, F.regsBefore);
    return plural(F.regs, "registration") + " in the " + p + (ch === null ? "" : ch > 0 ? ", up " + ch + "% on the " + days + " days before" : ch < 0 ? ", down " + Math.abs(ch) + "% on the " + days + " days before" : ", the same as the " + days + " days before") +
      ". " + plural(F.ins, "student was", "students were") + " enrolled and " + money$(F.cash) + " in fees was collected.";
  }
  function hero(F) {
    return '<section class="hero-card viz-card panel" aria-labelledby="hero-h"><div class="hero-head"><div><h2 id="hero-h" class="hero-label">' + icon("form") + "Registrations</h2>" +
      '<p class="hero-figure"><strong class="hero-value">' + F.regs.toLocaleString("en-AU") + "</strong>" + delta(F.regs, F.regsBefore) + "</p></div></div>" +
      '<p class="hero-story">' + escapeHTML(story(F)) + '</p><div class="viz-body" data-chart="trend"></div></section>';
  }

  /* ---------- 2. Needs you: a short to-do list, most urgent first, each row one big target ---------- */
  function todo() {
    const list = [], waiting = Enrolments.waiting().length, more = Load.waiting().length, unset = listedCourses().filter(function (c) { return c.fee === null; }).length, bare = listedCourses().filter(function (c) { return noClasses(c, TERM.id); }).length, full = listedCourses().filter(function (c) { return !closedReason(c) && c.enrolled >= c.capacity; }).length;
    if (waiting) list.push(["inbox", waiting, waiting === 1 ? "registration request" : "registration requests", "Approving takes the held fee", "requests.html", "Review"]);
    if (more) list.push(["award", more, more === 1 ? "request for more courses" : "requests for more courses", "A student wants more than " + LOAD.usual + " this term", "students.html", "Decide"]);
    if (!enrolmentOpen()) list.push(["lock", "", "Enrolment is closed", "Students can plan but can't register", "enrolment.html", "Open"]);
    if (unset) list.push(["key", unset, unset === 1 ? "course to set up" : "courses to set up", "Set seats and a fee so students can register", "enrolment.html", "Set up"]);
    if (bare) list.push(["calendar", bare, bare === 1 ? "course without classes" : "courses without classes", "Add class times to the timetable", "schedule.html?term=" + TERM.id, "Add"]);
    if (full) list.push(["users", full, full === 1 ? "course full" : "courses full", "New students join the waitlist", "enrolment.html", "Seats"]);
    return '<section class="needs todo panel" aria-labelledby="needs-h"><div class="todo-head"><h2 id="needs-h">Needs you</h2>' + (list.length ? '<span class="todo-count">' + list.length + "</span>" : "") + "</div>" +
      (list.length ? '<ul class="todo-list">' + list.map(function (x) {
        return '<li><a href="' + x[4] + '"><span class="needs-icon" aria-hidden="true">' + icon(x[0]) + '</span><span class="todo-text"><b>' + (x[1] !== "" ? x[1] + " " : "") + x[2] + "</b><span>" + x[3] + '</span></span><span class="todo-go">' + x[5] + icon("right") + "</span></a></li>";
      }).join("") + "</ul>" : '<div class="todo-done">' + icon("check") + "<b>You're all caught up</b><span>Nothing needs a decision right now.</span></div>") + termFacts() + "</section>";
  }

  /* The term at a glance, under the to-do list: recognition, not recall */
  function termFacts() {
    const t = TERM, today = todayISO(), toStart = daysBetween(today, t.starts), toEnd = daysBetween(today, t.ends);
    const when = toStart > 0 ? "Starts in " + plural(toStart, "day") : toEnd >= 0 ? "Ends in " + plural(toEnd, "day") : "Finished";
    return '<dl class="todo-term"><div><dt>Term</dt><dd>' + escapeHTML(t.name) + "</dd></div><div><dt>Enrolment</dt><dd>" + (enrolmentOpen() ? '<span class="dot is-on" aria-hidden="true"></span>Open' : '<span class="dot" aria-hidden="true"></span>Closed') + "</dd></div>" +
      "<div><dt>Dates</dt><dd>" + formatDate(t.starts, { day: "numeric", month: "short" }) + " to " + formatDate(t.ends, { day: "numeric", month: "short" }) + "</dd></div><div><dt>Countdown</dt><dd>" + when + "</dd></div></dl>";
  }

  /* ---------- 3. Four supporting figures (registrations is the headline above) ---------- */
  function kpiRow(F) {
    return '<div class="kpi-grid">' +
      tile("check", "New enrolments", F.ins.toLocaleString("en-AU"), delta(F.ins, F.insBefore), Charts.spark(series(function (a, b) { return count(data.regs, "done", a, b); }))) +
      tile("card", "Fees collected", money$(F.cash), delta(F.cash, F.cashBefore), Charts.spark(series(paid))) +
      tile("users", "Seats filled", F.fill + "%", '<span class="viz-meter viz-meter--kpi' + (F.fill >= 100 ? " is-full" : F.fill >= 85 ? " is-high" : "") + '" aria-hidden="true"><i style="width:' + Math.min(100, F.fill) + '%"></i></span><span class="kpi-delta">' + F.taken + " of " + F.cap + " seats</span>") +
      tile("star", "Average rating", F.reviews ? F.avg.toFixed(1) : "None yet", F.reviews ? '<span class="kpi-delta">' + starsHTML(F.avg) + " " + plural(F.reviews, "review") + "</span>" : '<span class="kpi-delta">No reviews yet</span>') + "</div>";
  }

  /* ---------- 4. What stands out: the figures turned into sentences, each with a next step ---------- */
  function areaRows() {
    const w = window2();
    return CATEGORIES.map(function (cat) { return { name: cat, value: data.regs.filter(function (r) { const c = findCourse(r.course); return c && c.category === cat && inside(r.asked, w.from, w.to); }).length }; }).filter(function (r) { return r.value || listedCourses().some(function (c) { return c.category === r.name; }); }).sort(function (a, b) { return b.value - a.value; });
  }
  function codes(list) { const c = list.map(function (r) { return r.code; }); return c.length <= 2 ? c.join(" and ") : c.slice(0, 2).join(", ") + " and " + plural(c.length - 2, "more", "more"); }
  function insights(F) {
    const out = [], full = F.seats.filter(function (r) { return r.max && r.value >= r.max; }), low = F.seats.filter(function (r) { return r.max && r.value / r.max < 0.5; }), areas = areaRows();
    const rated = data.ratings.filter(function (r) { return r.count; }).map(function (r) { return Object.assign({ c: findCourse(r.course) }, r); }).filter(function (r) { return r.c; }).sort(function (a, b) { return b.average - a.average || b.count - a.count; });
    const unrated = data.ratings.filter(function (r) { return !r.count; }).length;
    if (full.length) out.push(["users", "warn", codes(full) + (full.length === 1 ? " is" : " are") + " full", "Add seats to take more students, or they join the waitlist.", "enrolment.html", "Change seats"]);
    if (F.waiting) out.push(["clock", "", money$(F.held) + " is on hold", "Fees for " + plural(F.waiting, "request") + " are held until you approve or reject.", "requests.html", "See requests"]);
    if (areas.length && areas[0].value) out.push(["chart", "", areas[0].name + " is the busiest area", plural(areas[0].value, "registration") + " in the last " + days + " days" + (areas[1] ? ", then " + areas[1].name + " with " + areas[1].value + "." : "."), "demand.html", "See demand"]);
    if (low.length) out.push(["bell", "", codes(low) + (low.length === 1 ? " is" : " are") + " under half full", "Worth promoting before enrolment closes.", "enrolment.html", "See courses"]);
    if (rated.length) out.push(["star", "", rated[0].c.code + " is the top rated course", rated[0].average.toFixed(1) + " stars from " + plural(rated[0].count, "review") + ".", "../course.html?id=" + rated[0].c.id + "#reviews", "Read reviews"]);
    if (unrated && out.length < 4) out.push(["chat", "", plural(unrated, "course has", "courses have") + " no reviews", "Students review a course from its course player.", "", ""]);
    if (!out.length) return "";
    return '<section class="dash-sec" aria-labelledby="sec-ins"><h2 class="sec-title" id="sec-ins">What stands out</h2><ul class="insights">' + out.slice(0, 4).map(function (x) {
      return '<li class="insight' + (x[1] ? " is-" + x[1] : "") + '"><span class="insight-icon" aria-hidden="true">' + icon(x[0]) + '</span><div><b>' + escapeHTML(x[2]) + "</b><p>" + escapeHTML(x[3]) + "</p>" + (x[4] ? '<a href="' + x[4] + '">' + x[5] + icon("right") + "</a>" : "") + "</div></li>";
    }).join("") + "</ul></section>";
  }

  /* ---------- Page ---------- */
  function card(id, title, sub, wide) { return '<section class="viz-card panel' + (wide ? " viz-card--wide" : "") + '" aria-labelledby="' + id + '-h"><div class="viz-head"><h3 id="' + id + '-h">' + title + "</h3>" + (sub ? '<p class="hint">' + sub + "</p>" : "") + '</div><div class="viz-body" data-chart="' + id + '"></div></section>'; }
  function section(id, title, sub, body) { return '<section class="dash-sec" aria-labelledby="sec-' + id + '"><div class="sec-head"><h2 class="sec-title" id="sec-' + id + '">' + title + "</h2>" + (sub ? '<p class="hint">' + sub + "</p>" : "") + '</div><div class="viz-grid">' + body + "</div></section>"; }
  function toolbar() {
    const terms = TERMS.filter(function (t) { return termState(t) !== "finished" || Enrolments.all().some(function (e) { return e.term === t.id; }); });
    return '<div class="viz-filters" role="group" aria-label="What the figures cover"><div class="field field--inline"><label for="in-term">Term</label><select id="in-term">' + optionList(terms.map(function (t) { return [t.id, t.name]; }), term) + "</select></div>" +
      '<div class="segmented" role="group" aria-label="Period">' + RANGES.map(function (r) { return '<button type="button" data-range="' + r[0] + '" aria-pressed="' + (r[0] === days) + '">' + r[1] + "</button>"; }).join("") + "</div>" + "</div>";
  }
  function html() {
    load();
    const step = days > 30 ? "Each week" : "Each day", tn = findTerm(term).name;
    if (!listedCourses().length) return todo() + emptyState("No published courses yet", "Charts appear once teachers publish courses and students register.", '<a class="btn" href="teachers.html">See teachers</a>');
    const F = figures();
    return toolbar() +
      '<div class="viz-dash"><div class="ov-top">' + hero(F) + todo() + "</div>" + kpiRow(F) + insights(F) +
        section("money", "Money", "Fees for " + tn, card("cash", "Fees collected", step + ", card payments taken") + card("money", "Where the money stands", (F.waiting ? money$(F.held) + " on hold for " + plural(F.waiting, "request") : "Nothing on hold"))) +
        section("courses", "Courses and seats", tn, card("seats", "Seats filled", "Fullest first") + card("areas", "Registrations by study area", "Last " + days + " days")) +
        section("feedback", "Student feedback", F.reviews ? plural(F.reviews, "review") + ", " + F.avg.toFixed(1) + " stars on average" : "No reviews yet", card("ratings", "Course ratings", "Highest and lowest rated", true)) + "</div>";
  }
  let allSeats = false;
  function drawCharts() {
    if (!data || !root.querySelector(".viz-dash")) return;
    const b = buckets(days), f = function (id) { return root.querySelector('[data-chart="' + id + '"]'); };
    const put = function (id, fn) { const el = f(id); if (el) el.innerHTML = fn(el.clientWidth); };
    put("trend", function (width) {
      return Charts.line({ height: 220, caption: "Registrations and enrolments, last " + days + " days", labelHead: days > 30 ? "Week of" : "Date", labels: b.map(function (x) { return x.label; }), series: [
        { name: "Registrations", slot: 1, values: b.map(function (x) { return count(data.regs, "asked", x.from, x.to); }) },
        { name: "Enrolled", slot: 2, values: b.map(function (x) { return count(data.regs, "done", x.from, x.to); }) }] }, width);
    });
    put("cash", function (width) { return Charts.columns({ caption: "Fees collected, last " + days + " days", name: "Collected", labelHead: days > 30 ? "Week of" : "Date", labels: b.map(function (x) { return x.label; }), values: b.map(function (x) { return paid(x.from, x.to); }), format: money$ }, width); });
    put("money", function () {
      const sum = function (keys) { return data.fees.filter(function (x) { return keys.indexOf(x.status) !== -1; }).reduce(function (s, x) { return s + x.amount; }, 0); };
      return Charts.split({ caption: "Fees by status", format: money$, empty: "No fees yet for this term.", parts: [{ name: "Paid", value: sum(["paid"]), slot: 1 }, { name: "On hold", value: sum(["held"]), slot: 2 }, { name: "Returned", value: sum(["released", "refunded"]), slot: 3 }, { name: "To invoice", value: sum(["invoiced"]), slot: 4 }, { name: "Waived", value: sum(["waived"]), slot: 5 }] });
    });
    /* Progressive disclosure: the six fullest first, the rest one click away */
    put("seats", function () {
      const rows = seats(), TOP = 6;
      if (!rows.length) return '<p class="text-muted">No courses.</p>';
      const out = Charts.meters({ caption: "Seats filled by course", rows: rows });
      return rows.length <= TOP ? out : out.replace('<ul class="viz-meters">', '<ul class="viz-meters' + (allSeats ? "" : " is-clipped") + '" id="seat-list">').replace("</ul>", '</ul><button type="button" class="btn btn--sm btn--quiet viz-more" data-do="all-seats" aria-expanded="' + allSeats + '" aria-controls="seat-list">' + (allSeats ? "Show the six fullest" : "Show all " + rows.length + " courses") + "</button>");
    });
    put("areas", function () { const rows = areaRows(); return rows.length ? Charts.ranked({ caption: "Registrations by study area", head: "Study area", unit: "registrations", rows: rows }) : '<p class="text-muted">No registrations in this period.</p>'; });
    put("ratings", function () {
      const rows = data.ratings.map(function (r) { return Object.assign({ c: findCourse(r.course) }, r); }).filter(function (r) { return r.c; }).sort(function (a, b2) { return b2.average - a.average || b2.count - a.count; });
      const rated = rows.filter(function (r) { return r.count; }), none = rows.filter(function (r) { return !r.count; });
      if (!rated.length) return '<p class="text-muted">No reviews yet. Students review courses from the course player.</p>';
      const li = function (r) { return '<li><a href="../course.html?id=' + r.c.id + '#reviews"><span class="viz-rate-name"><b>' + escapeHTML(r.c.code) + "</b> " + escapeHTML(r.c.title) + "</span></a>" + starsHTML(r.average, "Rated " + r.average.toFixed(1) + " out of 5") + '<span class="viz-rate-num"><b>' + r.average.toFixed(1) + "</b> " + plural(r.count, "review") + "</span></li>"; };
      const n = Math.min(3, Math.ceil(rated.length / 2)), top = rated.slice(0, n), low = rated.slice(n).slice(-3).reverse();
      return '<div class="rate-cols"><div><h4 class="rate-h">' + icon("up") + 'Highest rated</h4><ul class="viz-ratings">' + top.map(li).join("") + "</ul></div>" +
        (low.length ? '<div><h4 class="rate-h">' + icon("down") + 'Lowest rated</h4><ul class="viz-ratings">' + low.map(li).join("") + "</ul></div>" : "") + "</div>" +
        (none.length ? '<p class="hint rate-none">No reviews yet: ' + none.map(function (r) { return escapeHTML(r.c.code); }).join(", ") + "</p>" : "") +
        Charts.table("Every course's rating", ["Course", "Stars", "Reviews"], rows.map(function (r) { return [r.c.code + " " + r.c.title, r.count ? r.average.toFixed(1) : "None", r.count]; }));
    });
  }

  root.addEventListener("click", function (e) {
    const r = e.target.closest("[data-range]");
    if (e.target.closest('[data-do="all-seats"]')) { allSeats = !allSeats; drawCharts(); root.querySelector('[data-do="all-seats"]').focus(); return; }
    if (r) { days = +r.getAttribute("data-range"); draw(); root.querySelector('[data-range="' + days + '"]').focus(); return; }
  });
  root.addEventListener("change", function (e) { if (e.target.id === "in-term") { term = e.target.value; draw(); document.getElementById("in-term").focus(); } });
  Charts.bind(root);
  let width = 0;
  if (window.ResizeObserver) new ResizeObserver(function () { if (Math.abs(root.clientWidth - width) > 8) { width = root.clientWidth; drawCharts(); } }).observe(root);
  window.addEventListener("storage", function (e) { if ([DATA_PREFIX + "enrolments", DATA_PREFIX + "payments", DATA_PREFIX + "reviews", DATA_PREFIX + "loadRequests"].indexOf(e.key) !== -1) draw(); });
  const draw = startDashboard({ insights: { html: html, after: drawCharts } });
});
