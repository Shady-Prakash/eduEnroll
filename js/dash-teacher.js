/* eduEnroll – Teacher portal: Home (teacher.html), Students (class.html)
   and Announcements (announcements.html). Marking is in dash-assessments.js. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const LEADS = USER.leads.map(findCourse); /* only the courses this teacher leads */
  const root = document.getElementById("dash-root");
  /* The students who are in a course: this browser has one student account */
  function roster(c) {
    const e = enrolmentOf(c.id), s = accountOf("student");
    return e && e.status === "Enrolled" ? [{ name: s.name, id: s.studentId, e: e }] : [];
  }

  /* ---------- Views ---------- */
  function homeView() {
    const mark = toMark(), asks = extensionRequests();
    const link = '<a class="btn btn--sm" href="assessments.html">Open marking</a>';
    return '<div class="notices">' + notice(mark.length ? "pencil" : "check", mark.length ? mark.length + " to mark" : "All work is marked", mark.length ? "Oldest sent " + formatDate(mark.map(function (a) { return a.submission.date; }).sort()[0]) : "New submissions appear here.", mark.length ? link : "", mark.length ? "warn" : "ok") +
      notice(asks.length ? "clock" : "check", asks.length ? plural(asks.length, "extension request") : "No extension requests", asks.length ? "Students are waiting for an answer." : "Nothing to decide.", asks.length ? link : "", asks.length ? "warn" : "ok") + "</div>" +
      '<div class="dash-grid"><div>' + panel("lead-title", LEADS.length === 1 ? "Your course" : "Your courses", LEADS.length ? '<ul class="teach-cards">' + LEADS.map(teachCard).join("") + "</ul>" : '<p>You don\'t have a course yet. Create one by typing its chapters.</p>', '<a class="btn btn--sm" href="mycourses.html?new=1">' + icon("plus") + "Create a course</a>") +
      "</div><div>" + panel("class-title", "Next classes", nextClasses(4), '<a href="timetable.html">Timetable</a>') + "</div></div>";
  }
  function teachCard(c) {
    const weeks = contentOf(c), out = weeks.filter(chapterOut).length, n = toMark().filter(function (a) { return a.course.id === c.id; }).length;
    const unfinished = weeks.reduce(function (k, w) { return k + w.items.filter(function (x) { return !x.visible || x.draft; }).length; }, 0);
    return '<li class="' + catClass(c) + '"><h3><a href="content.html?course=' + c.id + '">' + courseName(c) + '</a></h3><p class="hint">' + classTime(c, teachingTerm(c).id) + ", " + plural(c.enrolled, "student") + "</p>" +
      '<div class="progress" aria-hidden="true"><span style="width:' + (weeks.length ? out / weeks.length * 100 : 0) + '%"></span></div><p class="teach-facts">' + (isListed(c) ? out + " of " + plural(weeks.length, "chapter") + " open" : badge("Draft") + " " + plural(weeks.length, "chapter")) + (unfinished ? ", " + plural(unfinished, "draft") : "") + (n ? ', <b>' + n + " to mark</b>" : "") + "</p>" +
      '<div class="row-actions"><a class="btn btn--sm btn--ghost" href="content.html?course=' + c.id + '">Open<span class="visually-hidden"> ' + c.code + '</span></a><a href="class.html?course=' + c.id + '">Students<span class="visually-hidden"> of ' + c.code + "</span></a></div></li>";
  }

  function classView() {
    const c = teacherCourse(), students = roster(c);
    return courseBar("class") + kpis([[students.length, students.length === 1 ? "student" : "students"], [c.capacity - c.enrolled, "seats left"], [classTime(c, teachingTerm(c).id), "class time"]]) +
      panel("roster-title", "Students", students.length ? dataTable(["Student", "ID", "Progress", "Marks so far", "Work"], students.map(function (s) {
        const work = assessmentsFor(s.e), marked = work.filter(function (a) { return a.mark; }), sum = function (f) { return marked.reduce(function (n, a) { return n + f(a); }, 0); };
        return [escapeHTML(s.name), s.id, progressOf(s.e).percent + "%", marked.length ? sum(function (a) { return a.mark.mark; }) + " of " + sum(function (a) { return a.weight; }) : "None yet", '<a href="assessments.html?course=' + c.id + '">Open marking</a>'];
      })) : '<p class="text-muted">Nobody yet. Students appear here once an administrator approves their registration.</p>');
  }

  function newsView() {
    const c = teacherCourse(), list = announcementsFor(function (id) { return id === c.id; });
    return courseBar("news") + '<div class="dash-grid"><div>' +
      panel("post-title", "New announcement", '<form id="post-form" novalidate><div class="field"><label for="a-title">Title <span class="req" aria-hidden="true">*</span></label><input id="a-title" type="text" required maxlength="80" aria-describedby="a-title-err"><span class="field-error" id="a-title-err"></span></div>' +
        '<div class="field"><label for="a-body">Message <span class="req" aria-hidden="true">*</span></label><textarea id="a-body" required minlength="10" maxlength="400" aria-describedby="a-body-err"></textarea><span class="field-error" id="a-body-err"></span></div>' +
        (LEADS.length > 1 ? '<fieldset class="also"><legend>Post to</legend>' + LEADS.map(function (x) { return '<div class="choice"><input type="checkbox" id="to-' + x.id + '" value="' + x.id + '"' + (x === c ? " checked" : "") + '><label for="to-' + x.id + '">' + courseName(x) + "</label></div>"; }).join("") + '</fieldset><span class="field-error" id="a-to-err"></span>' : "") +
        '<button class="btn" type="submit">Post announcement</button></form>') + "</div><div>" +
      panel("posted-title", "Posted to " + c.code, list.length ? announcementList(list) : '<p class="text-muted">Nothing posted yet.</p>') + "</div></div>";
  }

  /* ---------- Actions ---------- */
  root.addEventListener("change", function (e) {
    if (e.target.id === "t-course") {
      Store.set("teacherCourse", e.target.value);
      draw();
      document.getElementById("t-course").focus();
    }
  });

  root.addEventListener("submit", function (e) {
    e.preventDefault();
    const t = document.getElementById("a-title"), b = document.getElementById("a-body");
    const errors = [[t, t.value.trim() ? "" : "Add a title."], [b, b.value.trim().length >= 10 ? "" : "Write at least 10 characters."]];
    errors.forEach(function (x) { document.getElementById(x[0].id + "-err").textContent = x[1]; x[0].setAttribute("aria-invalid", String(!!x[1])); });
    const bad = errors.find(function (x) { return x[1]; });
    if (bad) { bad[0].focus(); return; }
    const to = LEADS.length > 1 ? LEADS.filter(function (x) { return document.getElementById("to-" + x.id).checked; }) : [teacherCourse()];
    if (!to.length) { document.getElementById("a-to-err").textContent = "Choose at least one course."; root.querySelector(".also input").focus(); return; }
    Store.set("announcements", to.map(function (c) { return { course: c.id, title: t.value.trim(), body: b.value.trim(), date: todayISO() }; }).concat(Store.get("announcements", [])));
    to.forEach(function (c) { tellStudent(c.id, { icon: "bell", title: t.value.trim(), text: "New announcement in " + c.code + ".", href: "course.html?id=" + c.id }); });
    toast("Posted to " + to.map(function (c) { return c.code; }).join(", ") + ". Students will see it on their dashboard.", "success");
    draw();
    document.getElementById("a-title").focus();
  });

  if (document.body.getAttribute("data-view") !== "home") courseFromAddress();
  const draw = startDashboard({ home: { html: homeView }, "class": { html: classView }, news: { html: newsView } });
});
