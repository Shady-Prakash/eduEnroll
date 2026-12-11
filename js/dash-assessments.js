/* eduEnroll – Assessments (assessments.html), shared by the student and teacher portals.
   Students submit work, ask for extra time and read feedback. Teachers see the same list
   for the courses they lead, mark the work and answer the requests. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");
  const teacher = ROLE === "teacher";
  const STATUS = {
    todo: ["Not submitted", ""], draft: ["Draft saved", "accent"], late: ["Overdue", "danger"],
    submitted: [teacher ? "To mark" : "Submitted", teacher ? "accent" : "info"], marked: ["Marked", "success"]
  };
  const filters = { q: "", course: new URLSearchParams(location.search).get("course") || "", status: teacher ? "submitted" : "", sort: "due" };
  if (!findCourse(filters.course)) filters.course = "";
  function items() { return teacher ? taughtWork() : myAssessments(); }
  function find(id) { return items().find(function (a) { return a.id === id; }); }
  function percent(a) { return Math.round(a.mark.mark / a.weight * 100); }

  /* ---------- Page ---------- */
  /* One card per course: marks so far, and how much of the course is assessed */
  const GOALS = [["50", "Pass (50%)"], ["65", "Credit (65%)"], ["75", "Distinction (75%)"], ["85", "High Distinction (85%)"]];
  /* What the remaining work needs to score to reach the goal */
  function needed(got, of) {
    const goal = +Store.get("goal", "65"), name = GOALS.find(function (g) { return +g[0] === goal; })[1].replace(/ \(.*/, ""), left = 100 - of, want = Math.round((goal - got) * 10) / 10;
    if (want <= 0) return '<p class="goal is-ok">' + icon("check") + "<span>You have enough marks for a " + name + "</span></p>";
    if (want > left) return '<p class="goal is-bad">' + icon("alert") + "<span>A " + name + " is out of reach. The most you can get is " + (got + left) + "%</span></p>";
    return '<p class="goal">' + icon("award") + "<span>For a " + name + " you need <b>" + want + " of the " + left + " marks left</b> (" + Math.round(want / left * 100) + "%)</span></p>";
  }
  function courseCards(list) {
    return '<div class="field goal-pick"><label for="goal">My goal</label><select id="goal">' + optionList(GOALS, Store.get("goal", "65")) + '</select></div><ul class="mark-cards">' + COURSES.filter(function (c) { return list.some(function (a) { return a.course.id === c.id; }); }).map(function (c) {
      const done = list.filter(function (a) { return a.course.id === c.id && a.mark; });
      const got = done.reduce(function (s, a) { return s + a.mark.mark; }, 0), of = done.reduce(function (s, a) { return s + a.weight; }, 0);
      return '<li class="' + catClass(c) + '"><strong>' + c.code + "</strong><span>" + escapeHTML(c.title) + "</span>" +
        "<p>" + (of ? "<b>" + got + "</b> of " + of + " marks so far (" + Math.round(got / of * 100) + "%)" : "No marks released yet") + "</p>" +
        '<div class="progress" aria-hidden="true"><span style="width:' + of + '%"></span></div><span class="hint">' + of + "% of the course assessed</span>" + needed(got, of) + "</li>";
    }).join("") + "</ul>";
  }

  function row(a) {
    const st = STATUS[a.status], soon = isOpenTask(a) && daysUntil(a.due) <= 7;
    return '<li class="record' + (a.status === "late" ? " is-late" : soon ? " is-soon" : "") + '"><div class="record-main"><span class="hint">' + a.course.code + " " + escapeHTML(a.course.title) + (teacher ? ", " + learnerName() : "") + "</span><h3>" + escapeHTML(a.title) + "</h3>" +
      '<p class="record-due">' + icon("clock") + "<span>" + longDate(a.due) + ", 11:00pm</span>" + (isOpenTask(a) ? "<b>" + inDays(a.due) + "</b>" : "") + "</p>" +
      (a.extension ? '<p class="hint">Extension ' + a.extension.status.toLowerCase() + " (" + a.extension.days + " days)</p>" : "") + "</div>" +
      '<div class="record-weight"><span>Weighting <b>' + a.weight + '%</b></span><div class="progress" aria-hidden="true"><span style="width:' + a.weight + '%"></span></div></div>' +
      '<div class="record-end"><div>' + badge(st[0], st[1]) + (a.mark ? "<span><b>" + a.mark.mark + " / " + a.weight + "</b> (" + percent(a) + "%)</span>" : "") + "</div>" +
      '<button class="btn btn--sm' + ((teacher ? a.status === "submitted" : soon || a.status === "late") ? "" : " btn--ghost") + '" type="button" data-open="' + a.id + '">' + (teacher ? (a.status === "submitted" ? "Mark" : "View") : isOpenTask(a) ? "Open" : "View") + '<span class="visually-hidden">: ' + escapeHTML(a.title) + "</span></button></div></li>";
  }

  function fill() {
    const q = filters.q.trim().toLowerCase();
    const list = items().filter(function (a) {
      return (!q || (a.title + " " + a.course.code + " " + a.course.title + " " + a.type).toLowerCase().indexOf(q) !== -1) &&
        (!filters.course || a.course.id === filters.course) &&
        (!filters.status || (filters.status === "open" ? isOpenTask(a) : a.status === filters.status));
    });
    if (filters.sort === "due-desc") list.reverse();
    if (filters.sort === "weight") list.sort(function (a, b) { return b.weight - a.weight; });
    document.getElementById("list-count").textContent = plural(list.length, "assessment");
    document.getElementById("list-items").innerHTML = list.map(row).join("") ||
      '<li class="empty-state"><h3>' + (teacher && filters.status === "submitted" && !q && !filters.course ? "Nothing to mark" : "Nothing matches these filters") + "</h3>" + '<p><button class="btn btn--ghost" type="button" id="clear-filters">Show all assessments</button></p></li>';
    refreshNav();
  }

  function html() {
    const list = items();
    if (!list.length) return emptyState("No assessments yet", teacher ? "They appear here once a student is approved for a course you lead." : "They appear here once you're approved for a course.", teacher ? "" : '<a class="btn" href="courses.html">Find courses</a>');
    const courses = COURSES.filter(function (c) { return list.some(function (a) { return a.course.id === c.id; }); });
    const asks = teacher ? extensionRequests() : [];
    return (asks.length ? panel("ext-title", "Extension requests", asks.map(function (a) {
      return notice("clock", learnerName() + " asks for " + a.extension.days + " more days", a.course.code + " " + escapeHTML(a.title) + ", due " + longDate(a.due) + ". Reason: " + escapeHTML(a.extension.reason),
        '<span class="row-actions"><button class="btn btn--sm" type="button" data-extend="' + a.id + '">Approve</button><button class="btn btn--sm btn--quiet" type="button" data-decline="' + a.id + '">Decline</button></span>');
    }).join("")) : "") + (teacher ? "" : courseCards(list)) +
      listFilters("Search by course or task", [
        ["f-course", "Course", [["", "All courses"]].concat(courses.map(function (c) { return [c.id, c.code]; }))],
        ["f-status", "Status", [["", "All"], ["open", "Not submitted"], ["submitted", teacher ? "To mark" : "Submitted"], ["marked", "Marked"]]],
        ["f-sort", "Sort by", [["due", "Due date, earliest"], ["due-desc", "Due date, latest"], ["weight", "Weighting"]]]
      ]);
  }
  function after() {
    if (!document.getElementById("list-filters")) return;
    [["f-q", "q"], ["f-course", "course"], ["f-status", "status"], ["f-sort", "sort"]].forEach(function (f) { document.getElementById(f[0]).value = filters[f[1]]; });
    fill();
  }

  /* ---------- One assessment ---------- */
  function submissionHTML(a) {
    return a.submission ? '<h3>' + (teacher ? "Submitted work" : "Your submission") + '</h3><p class="hint">Sent ' + longDate(a.submission.date) + (a.submission.late ? ", late" : "") + '</p><div class="work">' + escapeHTML(a.submission.text) + "</div>" +
      (a.submission.file ? '<p class="work-file">' + icon("file") + escapeHTML(a.submission.file) + ' <span class="hint">(file name only in this prototype)</span></p>' : "") : "";
  }
  function facts(a) {
    return '<dl class="facts"><dt>Course</dt><dd>' + a.course.code + "</dd><dt>Type</dt><dd>" + a.type + "</dd><dt>Due</dt><dd>" + longDate(a.due) + ", 11:00pm</dd><dt>Weighting</dt><dd>" + a.weight + "%</dd></dl>";
  }
  function finish(d, message) { d.close(); toast(message, "success"); draw(); }
  function backTo(id) { const b = root.querySelector('[data-open="' + id + '"]'); if (b) b.focus({ preventScroll: true }); else document.getElementById("main").focus({ preventScroll: true }); }

  /* Quizzes are taken online, not handed in */
  function quizPart(a) {
    const q = Quizzes.forAssessment(a.id), ready = q && quizShown(q);
    return '<div id="work-form" class="modal-form"><h3>Take the quiz</h3><p>' + (ready ? escapeHTML(q.title) + " is open. Your mark appears here as soon as you finish." : "Your teacher hasn't opened this quiz yet.") + '</p><div class="modal-actions">' +
      (!a.extension && a.status !== "late" ? '<button class="btn btn--ghost" type="button" id="ask-more">Ask for more time</button>' : "") + (ready ? '<a class="btn" href="quiz.html?id=' + q.id + '">' + (Quizzes.run(q.id) ? "Continue quiz" : "Go to quiz") + "</a>" : "") + "</div></div>";
  }

  function openStudent(a) {
    const d = openDialog(escapeHTML(a.title),
      (a.mark ? '<div class="mark-result"><strong>' + a.mark.mark + " / " + a.weight + "</strong><div><b>" + percent(a) + "%</b><p>" + escapeHTML(a.mark.feedback || "No written feedback.") + "</p></div></div>" : "") + facts(a) +
      "<h3>What to do</h3><p>" + escapeHTML(a.brief).replace(/\n/g, "<br>") + "</p><h3>You're marked on how well you can</h3><ul>" + (a.course.outcomes.length >= a.part * 2 + 2 ? a.course.outcomes.slice(a.part * 2, a.part * 2 + 2) : a.course.outcomes.slice(-2)).map(function (o) { return "<li>" + escapeHTML(o) + "</li>"; }).join("") + "</ul>" + submissionHTML(a) +
      (isOpenTask(a) && a.type === "Quiz" ? quizPart(a) : isOpenTask(a) ? '<form id="work-form" class="modal-form" novalidate><h3>Hand in your work</h3>' + (a.status === "late" ? '<p class="alert alert--error">This was due ' + longDate(a.due) + ". You can still send it, but it will be marked as late.</p>" : "") +
        '<div class="field"><label for="w-text">Your answer, or a link to your work <span class="req" aria-hidden="true">*</span></label><textarea id="w-text" required maxlength="2000" aria-describedby="w-hint w-err">' + escapeHTML(a.draft) + '</textarea><span class="hint" id="w-hint" role="status">' + (a.draft ? "Draft saved in this browser." : "Saved as a draft while you type.") + '</span><span class="field-error" id="w-err"></span></div>' +
        '<div class="field"><label for="w-file">Attach a file <span class="optional">(optional, only its name is kept)</span></label><input id="w-file" type="file"></div><div class="modal-actions">' +
        (!a.extension && a.status !== "late" ? '<button class="btn btn--ghost" type="button" id="ask-more">Ask for more time</button>' : "") + '<button class="btn" type="submit">Submit</button></div></form>' : "") +
      (isOpenTask(a) && !a.extension && a.status !== "late" ? '<form id="ext-form" class="modal-form" novalidate hidden><h3>Ask for more time</h3><div class="field"><label for="x-days">How long?</label><select id="x-days"><option value="3">3 days</option><option value="7">7 days</option></select></div><div class="field"><label for="x-why">Reason <span class="req" aria-hidden="true">*</span></label><textarea id="x-why" maxlength="300" aria-describedby="x-err"></textarea><span class="field-error" id="x-err"></span></div><div class="modal-actions"><button class="btn btn--ghost" type="button" id="ask-back">Back</button><button class="btn" type="submit">Send request</button></div></form>' : ""));
    d.addEventListener("close", function () { draw(); backTo(a.id); });
    const form = d.querySelector("#work-form");
    if (!form) return;
    const text = d.querySelector("#w-text"), err = d.querySelector("#w-err"), ext = d.querySelector("#ext-form");
    if (text) text.addEventListener("input", function () {
      setEntry("drafts", a.id, text.value.trim() ? text.value : null);
      d.querySelector("#w-hint").textContent = text.value.trim() ? "Draft saved in this browser." : "Saved as a draft while you type.";
      err.textContent = ""; text.setAttribute("aria-invalid", "false");
    });
    if (text) form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (text.value.trim().length < 10) { err.textContent = "Write at least 10 characters, or paste a link."; text.setAttribute("aria-invalid", "true"); text.focus(); return; }
      const file = d.querySelector("#w-file").files[0];
      setEntry("submissions", a.id, { date: todayISO(), text: text.value.trim(), file: file ? file.name : "", late: a.status === "late" });
      setEntry("drafts", a.id, null);
      tellTeacher(a.course.id, { key: "work-" + a.id, icon: "file", title: a.title + " submitted", text: USER.name + ", " + a.course.code + ". Ready to mark.", href: "assessments.html?open=" + a.id });
      finish(d, a.title + " submitted. Your teacher can see it now.");
    });
    if (!ext) return;
    d.querySelector("#ask-more").addEventListener("click", function () { form.hidden = true; ext.hidden = false; d.querySelector("#x-days").focus(); });
    d.querySelector("#ask-back").addEventListener("click", function () { form.hidden = false; ext.hidden = true; d.querySelector("#ask-more").focus(); });
    ext.addEventListener("submit", function (e) {
      e.preventDefault();
      const why = d.querySelector("#x-why");
      if (why.value.trim().length < 5) { d.querySelector("#x-err").textContent = "Give a short reason."; why.setAttribute("aria-invalid", "true"); why.focus(); return; }
      setEntry("extensions", a.id, { days: +d.querySelector("#x-days").value, reason: why.value.trim(), status: "Requested" });
      tellTeacher(a.course.id, { key: "ext-" + a.id, icon: "clock", title: USER.name + " asks for more time", text: a.course.code + " " + a.title + ", " + d.querySelector("#x-days").value + " days.", href: "assessments.html" });
      finish(d, "Request sent to your teacher.");
    });
  }

  function openTeacher(a) {
    const next = a.status === "submitted" && toMark().find(function (x) { return x.id !== a.id; });
    const d = openDialog(escapeHTML(a.title), facts(a) + (a.submission ? submissionHTML(a) +
      '<form id="mark-form" class="modal-form" novalidate><h3>Mark</h3><div class="field"><label for="m-mark">Mark out of ' + a.weight + ' <span class="req" aria-hidden="true">*</span></label><input id="m-mark" class="grade-input" type="number" min="0" max="' + a.weight + '" step="0.5" inputmode="decimal" aria-describedby="m-err" value="' + (a.mark ? a.mark.mark : "") + '"><span class="field-error" id="m-err"></span></div>' +
      '<div class="field"><label for="m-text">Feedback <span class="optional">(optional)</span></label><textarea id="m-text" maxlength="600">' + escapeHTML(a.mark ? a.mark.feedback : "") + '</textarea></div><div class="modal-actions">' + (next ? '<button class="btn btn--ghost" type="submit">Release mark</button><button class="btn" type="submit" value="next">Release and open next</button>' : '<button class="btn" type="submit">' + (a.mark ? "Update mark" : "Release mark") + "</button>") + "</div></form>"
      : '<p class="text-muted">' + learnerName() + " hasn't submitted this yet.</p>"));
    d.addEventListener("close", function () { backTo(a.id); });
    const form = d.querySelector("#mark-form");
    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      const m = d.querySelector("#m-mark");
      if (m.value === "" || !m.validity.valid) { d.querySelector("#m-err").textContent = "Enter a mark from 0 to " + a.weight + ", in steps of 0.5."; m.setAttribute("aria-invalid", "true"); m.focus(); return; }
      setEntry("marks", a.id, { mark: Number(m.value), feedback: d.querySelector("#m-text").value.trim(), date: todayISO() });
      tellStudent(a.course.id, { key: "mark-" + a.id, icon: "award", title: a.title + " marked", text: a.course.code + ", " + Number(m.value) + " out of " + a.weight + "." + (d.querySelector("#m-text").value.trim() ? " Read your feedback." : ""), href: "assessments.html?open=" + a.id });
      finish(d, "Mark released. The student can see it now.");
      if (next && e.submitter && e.submitter.value === "next") setTimeout(function () { openTeacher(next); }, 0);
    });
  }

  root.addEventListener("click", function (e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-open")) { const a = find(b.getAttribute("data-open")); if (teacher) openTeacher(a); else openStudent(a); return; }
    if (b.id === "clear-filters") { filters.q = filters.course = filters.status = ""; after(); document.getElementById("f-q").focus(); return; }
    const id = b.getAttribute("data-extend") || b.getAttribute("data-decline");
    if (!id) return;
    const yes = b.hasAttribute("data-extend");
    const a = find(id);
    undoable(["extensions"], function () {
      setEntry("extensions", id, Object.assign({}, a.extension, { status: yes ? "Approved" : "Declined" }));
      tellStudent(a.course.id, { key: "ext-" + id, icon: "clock", title: yes ? "You have more time for " + a.title : "No extra time for " + a.title, text: yes ? a.course.code + ". Now due " + longDate(find(id).due) + "." : a.course.code + ". Still due " + longDate(a.due) + ".", href: "assessments.html?open=" + id });
    }, yes ? "Extension approved. The due date has moved." : "Extension declined.", function () { draw(true); }, yes ? "success" : "");
  });
  root.addEventListener("input", function (e) {
    const key = { "f-q": "q", "f-course": "course", "f-status": "status", "f-sort": "sort" }[e.target.id];
    if (key) { filters[key] = e.target.value; fill(); }
  });
  root.addEventListener("change", function (e) { if (e.target.id === "goal") { Store.set("goal", e.target.value); draw(); document.getElementById("goal").focus(); } });
  root.addEventListener("submit", function (e) { e.preventDefault(); });

  if (teacher) {
    document.title = Brand.title("Marking");
    document.getElementById("dash-title").textContent = "Marking";
    document.getElementById("dash-sub").textContent = "Work from the courses you lead: " + USER.leads.map(function (id) { return findCourse(id).code; }).join(", ") + ".";
  }
  const draw = startDashboard({ assessments: { html: html, after: after } });
  /* Links from notifications and Quick find open one assessment */
  const asked = find(new URLSearchParams(location.search).get("open"));
  if (asked) { if (teacher) openTeacher(asked); else openStudent(asked); }
});
