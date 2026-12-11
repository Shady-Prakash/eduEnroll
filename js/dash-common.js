/* eduEnroll – the dashboard toolkit, shared by every dashboard page.
   1. Shell: one sidebar, built from the NAV list below (to add a page, add a line)
   2. Building blocks: panel(), kpis(), dataTable(), emptyState() ...
   3. Shared data for the teacher views
   All roles read and write the same localStorage data, so an action in one
   dashboard shows up in the others. */
"use strict";

/* ---------- 1. Shell ---------- */
/* note: the small line under the label, count: a number shown while the sidebar is collapsed */
const NAV = {
  student: [
    { href: "student.html", label: "My learning", icon: "home", note: function () { return "Your week at a glance"; } },
    { href: "timetable.html", label: "Timetable", icon: "calendar", note: todayNote },
    { href: "assessments.html", label: "Assessments", icon: "quiz", count: function () { return myAssessments().filter(isOpenTask).length; }, note: function (n) { return n ? n + " to submit" : "Nothing to submit"; } },
    { href: "quizzes.html", label: "Quizzes", icon: "pencil", count: function () { return Quizzes.mine().filter(function (q) { return !Quizzes.attempts(q.id).length && !quizBlocked(q); }).length; }, note: function (n) { return n ? n + " to take" : "None to take"; } },
    { href: "program.html", label: "My program", icon: "award", count: function () { return PROGRAM.groups.reduce(function (n, g) { return n + groupProgress(g).missing; }, 0); }, note: function (n) { return n ? plural(n, "course") + " to choose" : nothingToChoose() ? "No courses yet" : "All courses chosen"; } },
    { href: "planner.html", label: "Study planner", icon: "board", note: function () { return Plan.all().length + " planned"; } },
    { href: "courses.html", label: "Find courses", icon: "search", note: function () { return enrolmentOpen() ? "Open for " + TERM.name : "Registration closed"; } },
    { href: "register.html", label: "Register", icon: "form", count: function () { return Cart.ids().length; }, note: function (n) { return !enrolmentOpen() ? "Registration closed" : n ? plural(n, "course") + " ready" : "No courses selected"; } },
    { href: "payments.html", label: "Payments", icon: "card", note: function () { const held = Payments.all().reduce(function (s, p) { return s + Payments.total(p, ["held"]); }, 0); return held ? money(held) + " on hold" : "Fees and receipts"; } }
  ],
  teacher: [
    { href: "teacher.html", label: "Home", icon: "home", note: function () { return "What needs you today"; } },
    { href: "mycourses.html", label: "My courses", icon: "book", note: function () { return USER.leads.length ? plural(USER.leads.length, "course") : "Create your first"; } },
    { href: "timetable.html", label: "Timetable", icon: "calendar", note: todayNote },
    { href: "assessments.html", label: "Marking", icon: "pencil", count: function () { return toMark().length; }, note: function (n) { return n ? n + " to mark" : "All marked"; } }
  ],
  admin: [
    { href: "admin.html", label: "Dashboard", icon: "chart", note: function () { return "Trends and figures"; } },
    { href: "requests.html", label: "Requests", icon: "inbox", count: function () { return Enrolments.waiting().length; }, note: function (n) { return n ? plural(n, "request") + " waiting" : "No requests waiting"; } },
    { href: "enrolment.html", label: "Enrolment", icon: "key", note: function () { return TERM.name + (enrolmentOpen() ? " is open" : " is closed"); } },
    { href: "students.html", label: "Students", icon: "award", count: function () { return Load.waiting().length; }, note: function (n) { return n ? plural(n, "request") + " for more courses" : "Course load and finish dates"; } },
    { href: "teachers.html", label: "Teachers", icon: "users", note: function () { return "Who teaches what"; } },
    { href: "schedule.html", label: "Timetable", icon: "calendar", note: function () { return classesToday(USER).length ? todayNote() : "Create and move classes"; } },
    { href: "demand.html", label: "Demand", icon: "board", note: function () { return "From study plans"; } },
    { href: "payments.html", label: "Payments", icon: "card", note: function () { const held = Payments.all().reduce(function (s, p) { return s + Payments.total(p, ["held"]); }, 0); return held ? money(held) + " held for approval" : "Fees received"; } },
    { href: "branding.html", label: "Branding", icon: "palette", note: function () { return "Logo, colours and font"; } }
  ]
};
const USER = Session.user();
const ROLE = USER ? USER.role : "";
function todayNote() { const n = classesToday(USER).length; return n ? plural(n, "class", "classes") + " today" : "No classes today"; }

/* A course page belongs to My learning once you've registered, otherwise to Find courses */
function parentOf(page) {
  if (ROLE === "teacher") return ["course", "learn", "quiz", "quizzes", "class", "announcements", "content", "coursework", "details"].indexOf(String(page).split(".")[0]) !== -1 ? "mycourses.html" : "";
  if (page === "quiz.html") return "quizzes.html";
  if (page === "learn.html") return "student.html";
  if (page !== "course.html") return "";
  return Enrolments.has(new URLSearchParams(location.search).get("id")) ? "student.html" : "courses.html";
}
function navLink(item, page) {
  return '<li><a href="' + item.href + '" data-tip="' + item.label + '"' + (item.href === page ? ' aria-current="page"' : item.href === parentOf(page) ? ' aria-current="true"' : "") + ">" + icon(item.icon) +
    '<span class="dash-label">' + item.label + (item.note ? '<small data-note="' + item.href + '"></small>' : "") + "</span>" + (item.count ? '<span class="nav-count" data-count="' + item.href + '" aria-hidden="true" hidden></span>' : "") + "</a></li>";
}

function renderShell() {
  const user = USER;
  if (!user) return; /* the page is already on its way to the login page */
  const page = location.pathname.split("/").pop();
  document.body.classList.add("role-" + ROLE); /* the role's colour */
  const side = document.createElement("header");
  side.className = "dash-side";
  side.innerHTML =
    '<div class="dash-bar"><a class="brand" href="' + NAV[ROLE][0].href + '" aria-label="' + escapeHTML(Brand.get().name) + ' Dashboard, home">' + Brand.lockup("Dashboard") + "</a>" +
    '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="bars" aria-hidden="true"></span> Menu</button>' +
    '<button class="icon-btn dash-collapse" type="button" aria-controls="site-nav" data-tip-always aria-label="Sidebar">' + icon("panel") + "</button></div>" +
    '<div id="site-nav" class="dash-drawer">' +
    '<nav class="dash-nav" aria-label="Dashboard"><ul>' + NAV[ROLE].map(function (i) { return navLink(i, page); }).join("") + "</ul>" +
    '<ul class="dash-nav-more">' + navLink({ href: "../index.html", label: "Visit website", icon: "globe" }) + "</ul></nav>" +
    '<div class="dash-user"><span class="avatar" aria-hidden="true">' + initials(user.name) + '</span><p class="dash-label"><strong>' + escapeHTML(user.name) + "</strong><span>" + ROLE[0].toUpperCase() + ROLE.slice(1) + "</span></p>" +
    '<button class="icon-btn" type="button" id="logout" data-tip="Log out" data-tip-always aria-label="Log out">' + icon("logout") + "</button></div></div>";
  document.body.insertBefore(side, document.getElementById("main"));
  /* Arriving from a course, or into one: the menu slides in from the side it left by */
  let anim = "";
  try { anim = sessionStorage.getItem("ee-side-anim") || ""; sessionStorage.removeItem("ee-side-anim"); } catch (e) { /* storage off */ }
  if (anim && !matchMedia("(prefers-reduced-motion: reduce)").matches) { document.documentElement.classList.add("side-enter-" + anim); setTimeout(function () { document.documentElement.classList.remove("side-enter-" + anim); }, 600); }

  document.getElementById("logout").addEventListener("click", function () { Session.logout(); location.replace("../login.html"); });
  bindCollapse(side.querySelector(".dash-collapse"));
  bindDrawer(side);
  bindTips(side);
  refreshNav();
}

/* The line and number on each link. Called again whenever a dashboard redraws. */
function refreshNav() {
  (NAV[ROLE] || []).forEach(function (item) {
    const n = item.count ? item.count() : 0;
    const note = document.querySelector('[data-note="' + item.href + '"]'), el = document.querySelector('[data-count="' + item.href + '"]');
    if (note) note.textContent = item.note(n);
    if (el) { el.hidden = n === 0; el.textContent = n; }
  });
}

/* Wide screens: full sidebar or icons only. The choice is remembered. */
function bindCollapse(btn) {
  const html = document.documentElement;
  function set(collapsed) {
    html.classList.toggle("nav-collapsed", collapsed);
    btn.setAttribute("aria-expanded", String(!collapsed));
    btn.setAttribute("data-tip", collapsed ? "Expand sidebar" : "Collapse sidebar");
  }
  set(Store.get("navCollapsed", window.innerWidth < 1100));
  btn.addEventListener("click", function () {
    const collapsed = !html.classList.contains("nav-collapsed");
    html.classList.add("nav-moving"); /* animate only when asked, never on page load */
    Store.set("navCollapsed", collapsed);
    set(collapsed);
    setTimeout(function () { html.classList.remove("nav-moving"); }, 250);
  });
}

/* Phones: main.js opens and closes the drawer; this closes it when you leave it */
function bindDrawer(side) {
  const drawer = document.getElementById("site-nav"), toggle = side.querySelector(".nav-toggle");
  function close() { drawer.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); }
  document.addEventListener("click", function (e) { if (!side.contains(e.target)) close(); });
  side.addEventListener("focusout", function (e) { if (e.relatedTarget && !side.contains(e.relatedTarget)) close(); });
}

/* Labels for icon-only controls, on hover and on keyboard focus */
function bindTips(side) {
  const tip = document.createElement("div");
  tip.className = "dash-tip";
  tip.setAttribute("aria-hidden", "true"); /* each control already has its own name */
  tip.hidden = true;
  document.body.appendChild(tip);
  function hide() { tip.hidden = true; }
  function show(e) {
    const el = e.target.closest("[data-tip]");
    const collapsed = document.documentElement.classList.contains("nav-collapsed");
    if (!el || window.innerWidth < 900 || !(collapsed || el.hasAttribute("data-tip-always"))) { hide(); return; }
    const box = el.getBoundingClientRect();
    tip.textContent = el.getAttribute("data-tip");
    tip.style.left = box.right + 12 + "px";
    tip.style.top = box.top + box.height / 2 + "px";
    tip.hidden = false;
  }
  side.addEventListener("mouseover", show);
  side.addEventListener("focusin", show);
  side.addEventListener("mouseleave", hide);
  side.addEventListener("focusout", hide);
  side.addEventListener("click", hide);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
}

/* ---------- 2. Building blocks (each returns HTML) ---------- */
/* action: optional HTML shown to the right of the heading */
function panel(id, title, body, action) {
  const h = '<h2 id="' + id + '">' + title + "</h2>";
  return '<section class="panel" aria-labelledby="' + id + '">' + (action ? '<div class="panel-head">' + h + action + "</div>" : h) + body + "</section>";
}
/* items: [value, label] pairs */
function kpis(items) {
  return '<div class="kpis">' + items.map(function (k) { return '<div class="kpi"><strong>' + k[0] + "</strong><span>" + k[1] + "</span></div>"; }).join("") + "</div>";
}
/* heads: column titles; rows: arrays of cell HTML */
function dataTable(heads, rows) {
  return '<div class="table-wrap"><table><thead><tr>' + heads.map(function (h) { return '<th scope="col">' + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
    rows.map(function (r) { return "<tr>" + r.map(function (cell) { return "<td>" + cell + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
}
function emptyState(title, text, actions) {
  return '<div class="empty-state"><h2>' + title + "</h2><p>" + text + "</p>" + (actions ? '<div class="actions actions--center">' + actions + "</div>" : "") + "</div>";
}
function badge(text, tone) { return '<span class="badge' + (tone ? " badge--" + tone : "") + '">' + text + "</span>"; }
function courseName(c) { return "<span><strong>" + c.code + "</strong> " + escapeHTML(c.title) + "</span>"; }
/* Search, drop-downs and sort for a list. fields: [id, label, [[value, text], ...]] */
function listFilters(searchLabel, fields) {
  return '<form class="list-filters" id="list-filters" role="search"><div class="field field--search"><label for="f-q">' + searchLabel + '</label><input id="f-q" type="search" autocomplete="off"></div>' +
    fields.map(function (f) {
      return '<div class="field"><label for="' + f[0] + '">' + f[1] + '</label><select id="' + f[0] + '">' + f[2].map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; }).join("") + "</select></div>";
    }).join("") + '</form><p class="results-line" id="list-count" role="status"></p><ul class="records" id="list-items"></ul>';
}
/* A message with an icon and an optional button. tone: "", "warn" or "ok" */
function notice(iconName, title, text, action, tone) {
  return '<div class="notice' + (tone ? " notice--" + tone : "") + '">' + icon(iconName) + "<div><strong>" + title + "</strong><span>" + text + "</span></div>" + (action || "") + "</div>";
}
/* "due tomorrow", "3 days ago" */
function inDays(iso, past) {
  const n = daysUntil(iso);
  return n < 0 ? (past || "Closed") + " " + plural(-n, "day") + " ago" : n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : "Due in " + n + " days";
}
function longDate(iso) { return formatDate(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
/* The next few classes, used on the student and teacher home pages */
function nextClasses(n) {
  const list = sessionsOf(USER).filter(function (s) { return s.date >= todayISO(); }).slice(0, n);
  if (!list.length) return '<p class="text-muted">No more classes scheduled.</p>';
  return '<ul class="timeline">' + list.map(function (s) {
    const off = s.change && s.change.cancelled;
    return '<li class="' + catClass(s.course) + '">' + dateChip(s.date, true) + "<div><strong>" + s.course.code + " " + escapeHTML(s.course.title) + '</strong><span class="hint">' + (s.date === todayISO() ? "Today" : formatDate(s.date, { weekday: "long" })) + " " + s.start + "–" + s.end + ", " + escapeHTML(s.place) + "</span>" +
      (s.change ? '<span class="plan-check is-warn">' + (off ? "Cancelled: " : "Note: ") + escapeHTML(s.change.note) + "</span>" : "") + "</div></li>";
  }).join("") + "</ul>";
}
/* Show or hide something for students. label says what; attrs carries the action */
function showSwitch(on, label, attrs) {
  return '<button type="button" class="switch" role="switch" aria-checked="' + !!on + '" aria-label="Show to students: ' + label + '" ' + attrs + '><i aria-hidden="true"></i><span aria-hidden="true">' + (on ? "Visible" : "Hidden") + "</span></button>";
}
/* Form pieces for dialogs. Errors go in #<id>-err, see checkFields */
function formField(id, label, control, hint) {
  return '<div class="field"><label for="' + id + '">' + label + "</label>" + control + (hint ? '<span class="hint" id="' + id + '-hint">' + hint + "</span>" : "") + '<span class="field-error" id="' + id + '-err"></span></div>';
}
function optionList(list, value) {
  return list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === value ? " selected" : "") + ">" + escapeHTML(o[1]) + "</option>"; }).join("");
}
function dialogActions(label) { return '<div class="modal-actions"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn" type="submit">' + label + "</button></div>"; }
/* errors: [id, message or ""] pairs. Shows them, moves to the first and returns true when there are none */
function checkFields(d, errors) {
  errors.forEach(function (x) {
    d.querySelector("#" + x[0] + "-err").textContent = x[1];
    const input = d.querySelector("#" + x[0]);
    if (input.matches("input, select, textarea")) input.setAttribute("aria-invalid", String(!!x[1]));
  });
  const bad = errors.find(function (x) { return x[1]; });
  if (!bad) return true;
  const el = d.querySelector("#" + bad[0]);
  (el.matches("input, select, textarea") ? el : el.querySelector("input")).focus();
  return false;
}
function dateChip(iso, course) {
  const d = new Date(iso + "T00:00:00");
  return '<span class="date-chip' + (course ? " date-chip--course" : "") + '">' + d.getDate() + "<small>" + d.toLocaleDateString("en-AU", { month: "short" }) + "</small></span>";
}
function announcementList(list) {
  return list.map(function (a) {
    return '<article class="announcement"><h3>' + escapeHTML(a.title) + '</h3><time datetime="' + a.date + '">' + findCourse(a.course).code + ", " + formatDate(a.date) + "</time><p>" + escapeHTML(a.body) + "</p></article>";
  }).join("");
}

/* Draws the view named on <body data-view="..."> and returns a function to draw it again.
   Pass true to move keyboard focus to the top after the button you used has gone. */
function startDashboard(views) {
  if (!USER) return function () {};
  const root = document.getElementById("dash-root");
  const view = views[document.body.getAttribute("data-view")];
  const needsCourse = ROLE === "teacher" && ["content", "class", "news", "quizzes", "details", "coursework"].indexOf(document.body.getAttribute("data-view")) !== -1;
  if (needsCourse && !USER.leads.length) { root.innerHTML = emptyState("You don't have a course yet", "Create one first. You can start by typing its chapters.", '<a class="btn" href="mycourses.html?new=1">' + icon("plus") + "Create a course</a>"); return function () {}; }
  function draw(moveFocus) {
    root.innerHTML = view.html();
    stackTables(root);
    if (view.after) view.after(root);
    refreshNav();
    if (moveFocus === true) document.getElementById("main").focus({ preventScroll: true });
  }
  draw();
  return draw;
}

/* A small menu of actions next to a button. items: [icon, label, what it does, off] (empty ones are skipped) */
function popMenu(button, items) {
  const old = document.querySelector(".pop-menu");
  if (old) { const same = old.button === button; old.shut(); if (same) return; }
  const m = document.createElement("div");
  items = items.filter(Boolean);
  m.className = "pop-menu";
  m.button = button;
  m.setAttribute("role", "menu");
  m.setAttribute("aria-label", button.getAttribute("aria-label"));
  m.innerHTML = items.map(function (x, i) { return '<button type="button" role="menuitem" tabindex="-1" data-i="' + i + '"' + (x[3] ? " disabled" : "") + ">" + icon(x[0]) + x[1] + "</button>"; }).join("");
  document.body.appendChild(m);
  const list = Array.prototype.slice.call(m.querySelectorAll("button:not([disabled])"));
  function place() { /* stays next to its button while the page scrolls */
    const r = button.getBoundingClientRect();
    if (!button.isConnected || r.bottom < 0 || r.top > innerHeight) { m.shut(); return; }
    m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + "px";
    m.style.top = Math.max(8, r.bottom + 4 + m.offsetHeight > innerHeight ? r.top - m.offsetHeight - 4 : r.bottom + 4) + "px";
  }
  button.setAttribute("aria-expanded", "true");
  m.shut = function (back) {
    m.remove();
    button.removeAttribute("aria-expanded");
    document.removeEventListener("pointerdown", away, true);
    window.removeEventListener("scroll", place, true);
    if (back) button.focus({ preventScroll: true });
  };
  function away(e) { if (!m.contains(e.target) && !button.contains(e.target)) m.shut(); }
  document.addEventListener("pointerdown", away, true);
  window.addEventListener("scroll", place, true);
  place();
  m.addEventListener("click", function (e) { const b = e.target.closest("button"); if (!b) return; m.shut(true); items[+b.getAttribute("data-i")][2](); });
  m.addEventListener("keydown", function (e) {
    const i = list.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.preventDefault(); m.shut(true); }
    if (to === undefined) return;
    e.preventDefault();
    list[(to + list.length) % list.length].focus();
  });
  list[0].focus({ preventScroll: true });
}

/* ---------- 3. Shared data for the teacher views ---------- */
/* Work from this browser's student, in the courses the teacher leads */
function taughtWork() { return myAssessments().filter(function (a) { return USER.leads.indexOf(a.course.id) !== -1; }); }
/* The course a teacher is working on, remembered between pages */
function teacherCourse() { const id = Store.get("teacherCourse", ""); return findCourse(USER.leads.indexOf(id) !== -1 ? id : USER.leads[0]); }
function toMark() { return taughtWork().filter(function (a) { return a.status === "submitted"; }); }
function extensionRequests() { return taughtWork().filter(function (a) { return a.extension && a.extension.status === "Requested"; }); }
function learnerName() { return escapeHTML(ACCOUNTS[0].name); }
function announcementsFor(test) { return Store.get("announcements", []).filter(function (a) { return test(a.course); }); }


/* ---------- 4. Course load (students) ----------
   How many courses a student has in a term, and the way to ask an admin for more. */
function loadCard(term) {
  const t = findTerm(term), n = termIds(term).length, max = Load.limit(term), raised = Load.of(term), last = Load.lastFor(term), plan = finishPlan();
  const pct = Math.min(100, Math.round(n / max * 100));
  let foot = "";
  if (last && last.status === "waiting") foot = '<p class="load-state">' + icon("clock") + "<span>You asked for " + last.want + " courses on " + formatDate(isoOf(new Date(last.at)), { day: "numeric", month: "short" }) + ". An admin will decide soon.</span></p>" + '<button type="button" class="btn btn--sm btn--quiet" data-load="withdraw" data-id="' + last.id + '">Withdraw request</button>';
  else if (raised) foot = '<p class="load-state is-ok">' + icon("check") + "<span>Raised to " + max + " by " + escapeHTML(raised.by || "an admin") + ": " + escapeHTML(reasonName(raised.reason).toLowerCase()) + ".</span></p>";
  else if (last && last.status === "declined") foot = '<p class="load-state is-bad">' + icon("alert") + "<span>Your request for " + last.want + " wasn't approved" + (last.answer ? ": “" + escapeHTML(last.answer) + "”" : ".") + "</span></p>";
  if (!raised && !(last && last.status === "waiting") && max < LOAD.most && termState(t) !== "finished" && termState(t) !== "running") foot += '<button type="button" class="btn btn--sm btn--ghost" data-load="ask" data-term="' + term + '">' + (last && last.status === "declined" ? "Ask again" : "Need more? Ask for a higher limit") + "</button>";
  return '<div class="load-card"><div class="load-top"><span><b>' + n + " of " + max + "</b> courses in " + t.name + '</span><span class="hint">' + (raised ? "Raised limit" : "Usual limit") + "</span></div>" +
    '<div class="progress' + (n >= max ? " is-full" : "") + '" role="progressbar" aria-label="Courses used in ' + t.name + '" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + n + '"><span style="width:' + pct + '%"></span></div>' +
    (plan.short && term === TERM.id && !raised ? '<p class="load-state is-bad">' + icon("alert") + "<span>To finish by " + plan.finishBy.name + " you have " + plan.left + " program courses left, but room for " + plan.places + " at your current limit.</span></p>" : "") + foot + "</div>";
}
/* The request form. done() redraws the page */
function askForMore(term, done) {
  const t = findTerm(term), plan = finishPlan(), n = termIds(term).length;
  const d = openDialog("Ask to take more courses", '<form class="modal-form" novalidate><p>The usual limit is ' + LOAD.usual + " courses a term. An admin can raise it to " + LOAD.most + " for " + t.name + " only.</p>" +
    formField("l-want", "How many courses do you need in " + t.name + "?", '<select id="l-want">' + optionList([[String(LOAD.usual + 1), String(LOAD.usual + 1) + " courses"], [String(LOAD.most), LOAD.most + " courses"]], String(Math.min(LOAD.most, Math.max(LOAD.usual + 1, plan.perTerm, n + 1)))) + "</select>") +
    '<fieldset><legend>Why do you need more?</legend><div class="reason-list">' + LOAD_REASONS.map(function (r, i) { return '<div class="choice"><input type="radio" name="l-why" id="l-' + r[0] + '" value="' + r[0] + '"' + ((plan.short ? r[0] === "finish" : i === 0) ? " checked" : "") + '><label for="l-' + r[0] + '">' + r[1] + "</label></div>"; }).join("") + "</div></fieldset>" +
    formField("l-note", "Tell the admin a little more", '<textarea id="l-note" rows="3" maxlength="400" aria-describedby="l-note-hint l-note-err" placeholder="For example: I failed DATA210 last term and need to repeat it alongside my final courses."></textarea>', "Name the course you're repeating, or the term you have to finish by.") +
    (plan.left ? '<p class="hint">' + plan.left + " program courses left. To finish by " + plan.finishBy.name + " that's about " + plan.perTerm + " a term.</p>" : "") + dialogActions("Send request") + "</form>");
  d.querySelector("form").addEventListener("submit", function (e) {
    e.preventDefault();
    const note = d.querySelector("#l-note").value.trim(), why = d.querySelector("[name=l-why]:checked").value, want = +d.querySelector("#l-want").value;
    if (!checkFields(d, [["l-note", note.length < 10 ? "Write a sentence or two, so the admin can decide." : ""]])) return;
    Load.ask(term, want, why, note);
    Activity.tell("admin", { key: "load-" + term, icon: "users", title: accountOf("student").name + " asks to take " + want + " courses", text: t.name + ". " + reasonName(why) + ".", href: "students.html" });
    d.close();
    toast("Request sent. You'll get a notification when an admin decides.", "success");
    if (done) done();
  });
}
document.addEventListener("click", function (e) {
  const b = e.target.closest("[data-load]");
  if (!b || ROLE !== "student") return;
  const redraw = function () { document.querySelectorAll("[data-load-card]").forEach(function (el) { el.innerHTML = loadCard(el.getAttribute("data-load-card") || TERM.id); }); document.dispatchEvent(new CustomEvent("loadchange")); };
  if (b.getAttribute("data-load") === "ask") askForMore(b.getAttribute("data-term"), redraw);
  if (b.getAttribute("data-load") === "withdraw") { Load.withdraw(b.getAttribute("data-id")); Activity.forget("load-" + TERM.id); redraw(); toast("Request withdrawn."); }
});

/* Opening a course swaps the menu for the course's contents, and Back swaps it again.
   The side that's leaving slides away first, so the change reads as one movement. */
document.addEventListener("click", function (e) {
  const a = e.target.closest && e.target.closest("a[href]");
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  const html = document.documentElement, back = a.hasAttribute("data-back"), into = /^learn\.html\?/.test(a.getAttribute("href")) && !html.classList.contains("course-mode");
  if (!back && !into) return;
  try { sessionStorage.setItem("ee-side-anim", back ? "back" : "course"); } catch (err) { /* storage off */ }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  e.preventDefault();
  html.classList.add(back ? "side-leaving-back" : "side-leaving");
  setTimeout(function () { location.href = a.href; }, 170);
});
/* Coming back with the browser's Back button: don't stay mid-slide */
window.addEventListener("pageshow", function (e) { if (e.persisted) document.documentElement.classList.remove("side-leaving", "side-leaving-back"); });

if (USER) settleQuizzes();
renderShell();
