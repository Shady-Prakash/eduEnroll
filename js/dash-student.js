/* eduEnroll – Student home: My learning (student.html) */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const root = document.getElementById("dash-root");

  function dueList(tasks) {
    return '<ul class="timeline">' + tasks.map(function (t) {
      return "<li>" + dateChip(t.due) + "<div><strong>" + escapeHTML(t.title) + '</strong><span class="hint">' + t.course.code + ", " + inDays(t.due).toLowerCase() + ", worth " + t.weight + "%</span></div></li>";
    }).join("") + "</ul>";
  }

  /* ---------- My learning ---------- */
  /* One clear next action at the top of the page */
  function banner(title, text, action) {
    return '<section class="next-up" aria-labelledby="next-title"><div><h2 id="next-title">' + title + "</h2><p>" + text + "</p></div>" + (action || "") + "</section>";
  }
  function nextUp(due, enrolments) {
    if (due.length) return banner(escapeHTML(due[0].title), due[0].course.code + ", " + inDays(due[0].due).toLowerCase() + " at 11:00pm, worth " + due[0].weight + "%", '<a class="btn btn--accent" href="assessments.html?course=' + due[0].course.id + '">Open assessment</a>');
    const waiting = Enrolments.waiting().length;
    if (waiting === enrolments.length) {
      return banner("Waiting for approval", "An administrator is checking " + plural(waiting, "request") + ". Lessons unlock once you're approved. To approve it in this demo, log out and log in as Admin.");
    }
    const e = enrolments.find(function (x) { return x.status === "Enrolled" && progressOf(x).percent < 100; });
    if (!e) return "";
    const p = progressOf(e), was = Learning.last(findCourse(e.id)), at = was || p.nextItem;
    return banner("Continue " + escapeHTML(findCourse(e.id).title), "Nothing to hand in. You're " + p.percent + "% through this course." + (at ? (was ? " You were on: " : " Up next: ") + escapeHTML(at.title) + "." : ""), '<a class="btn btn--accent" href="' + (at ? "learn.html?id=" + e.id : "course.html?id=" + e.id) + '">' + (at ? icon("play") + "Resume learning" : "Open course") + "</a>");
  }

  function learnCard(e) {
    const c = findCourse(e.id), prog = progressOf(e), p = prog.percent, approved = e.status === "Enrolled";
    const next = prog.next, lessons = prog.total && visibleContent(c).some(function (w) { return w.items.length; });
    return '<li class="learn-card ' + catClass(c) + '"><img src="' + courseArt(c) + '" alt=""><div class="learn-body">' +
      '<h3><a href="course.html?id=' + c.id + '">' + escapeHTML(c.title) + "</a></h3><p class=\"hint\">" + c.code + ", " + findTerm(e.term).name + "<br>" + classTime(c, e.term) + "</p>" +
      (approved
        ? '<div class="progress" role="progressbar" aria-label="' + c.code + ' progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><span style="width:' + p + '%"></span></div>' +
          "<p>" + (!next ? "All chapters complete" : "<strong>" + p + "%</strong> Next: " + (prog.nextItem ? escapeHTML(prog.nextItem.title) : "chapter " + next.number + ", " + escapeHTML(next.title))) + "</p>"
        : "<p>" + badge(enrolLabel(e.status), "accent") + "</p>") +
      '<div class="learn-foot"><a class="btn btn--sm btn--ghost" href="' + (approved && lessons ? "learn.html?id=" : "course.html?id=") + c.id + '">' + (approved ? "Continue" : "View course") + '<span class="visually-hidden"> ' + c.code + "</span></a>" +
      '<button class="btn btn--sm btn--quiet" type="button" data-drop="' + c.id + '">' + (approved ? "Unenrol" : "Withdraw") + '<span class="visually-hidden"> ' + c.code + "</span></button></div></div></li>";
  }

  function learningView() {
    const enrolments = Enrolments.all().filter(function (e) { return e.status !== "Completed"; });
    const open = Cart.ids().length;
    const ready = open && !enrolmentOpen() ? notice("alert", "Registration for " + TERM.name + " is closed", plural(open, "planned course") + " saved in your study planner.", '<a class="btn btn--sm btn--ghost" href="planner.html">Open planner</a>', "warn") : open ? notice("form", plural(open, "course") + " ready for " + TERM.name, "Register by " + formatDate(Cart.ids().map(function (id) { return findCourse(id).closes; }).sort()[0]) + ". Registration is a separate step from planning.", '<a class="btn btn--sm" href="register.html">Register</a>') : "";
    if (!enrolments.length && !listedCourses().length) return ready + emptyState("No courses to choose yet", "Your school hasn't published any courses. When it does, you can choose and register here.", "");
    if (!enrolments.length) {
      return ready + emptyState("Start by choosing your courses", "Pick up to four that fit your week, or plan your whole program term by term.",
        '<a class="btn" href="courses.html">Find courses</a><a class="btn btn--ghost" href="planner.html">Open study planner</a>');
    }
    const due = myAssessments().filter(isOpenTask);
    const news = announcementsFor(function (id) { const e = enrolmentOf(id); return !!e && e.status === "Enrolled"; });
    return nextUp(due, enrolments) + ready + '<div class="dash-grid"><div>' +
      panel("my-courses", "My courses", '<ul class="learn-grid">' + enrolments.map(learnCard).join("") + "</ul>", '<a href="program.html">See my program</a>') +
      panel("news-title", "Announcements", news.length ? announcementList(news.slice(0, 4)) : '<p class="text-muted">No announcements yet.</p>') +
      "</div><div>" +
      panel("class-title", "Next classes", nextClasses(3), '<a href="timetable.html">Timetable</a>') +
      panel("due-title", "Due next", due.length ? dueList(due.slice(0, 3)) : '<p class="text-muted">Nothing due. You\'re up to date.</p>', '<a href="assessments.html">All assessments</a>') +
      "</div></div>";
  }

  /* ---------- Actions ---------- */
  function unenrol(c) {
    const was = enrolmentOf(c.id).status, name = accountOf("student").name, pay = (Payments.lineOf(c.id) || { line: {} }).line.status;
    const back = pay === "held" ? " and the held fee returned" : pay === "paid" && todayISO() < TERM.starts ? " and your fee refunded" : "";
    undoable(["enrolments", "submissions", "marks", "drafts", "extensions", "quizAttempts", "quizRuns", "payments"], function () {
      leave(c);
      Payments.release(c.id);
      Activity.tell("admin", { icon: "logout", title: name + " left " + c.code, text: was === "Enrolled" ? "Their seat is free again." : "They withdrew their request.", href: "enrolment.html" });
      if (was === "Enrolled") tellTeacher(c.id, { icon: "logout", title: name + " left " + c.code, text: "Their work is no longer in Marking.", href: "class.html" });
    }, "You've left " + c.code + ". Your seat has been released" + back + ".", function () { draw(true); }, "");
  }
  function refundText(c) {
    const p = Payments.lineOf(c.id), s = p && p.line.status;
    return s === "held" ? " The " + money(p.line.fee) + " held on your card is released." : s === "paid" ? (todayISO() < TERM.starts ? " Your " + money(p.line.fee) + " fee is refunded, because term hasn't started." : " Term has started, so the fee isn't refunded.") : "";
  }
  function leave(c) {
    Enrolments.save(Enrolments.all().filter(function (x) { return x.id !== c.id; }));
    /* Forget this course's work so registering again starts fresh */
    ASSESSMENT_PLANS[c.id].forEach(function (a, i) {
      ["submissions", "marks", "drafts", "extensions"].forEach(function (store) { setEntry(store, c.id + "-" + (i + 1), null); });
    });
    Quizzes.all().filter(function (q) { return q.course === c.id; }).forEach(function (q) { setEntry("quizAttempts", q.id, null); setEntry("quizRuns", q.id, null); });
  }

  root.addEventListener("click", function (e) {
    const drop = e.target.closest("[data-drop]");
    if (drop) {
      const c = findCourse(drop.getAttribute("data-drop"));
      const approved = enrolmentOf(c.id).status === "Enrolled";
      confirmAction({
        title: (approved ? "Unenrol from " : "Withdraw from ") + c.code + "?",
        body: "Your seat in " + c.title + " is released" + (approved ? " and your progress, submissions and grades for it are deleted" : "") + "." + refundText(c) + (courseStatus(c, true).key === "closed" ? "" : " You can register again until " + formatDate(c.closes) + " for " + TERM.name + "."),
        cancel: "Keep my place",
        action: approved ? "Unenrol" : "Withdraw",
        onConfirm: function () { unenrol(c); }
      });
    }
  });

  if (USER) document.getElementById("dash-title").textContent = "Welcome back, " + USER.name.split(" ")[0];
  const draw = startDashboard({ learning: { html: learningView } });
});
