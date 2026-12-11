/* eduEnroll – Admin: Teachers (teachers.html). One teacher can have any number of courses. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root"), me = accountOf("teacher");
  const term = teachingTerm();

  function hours(list) { /* taught each week, this term */
    const min = list.reduce(function (n, c) { return n + classesOf(c, term.id).reduce(function (k, r) { const a = r.start.split(":"), b = r.end.split(":"); return k + (b[0] - a[0]) * 60 + (b[1] - a[1]); }, 0); }, 0);
    return Math.round(min / 30) / 2;
  }
  function html() {
    const names = Teachers.names(), busy = names.filter(function (n) { return Teachers.coursesOf(n).length; }).length, clash = names.map(function (n) { return [n, Teachers.clash(Teachers.coursesOf(n))]; }).find(function (x) { return x[1]; });
    return '<div class="content-bar"><p class="results-line">Teachers with courses: ' + busy + " of " + names.length + "</p>" + '<button type="button" class="btn" data-do="add">' + icon("plus") + "Add a teacher</button></div>" +
      (COURSES.length ? "" : notice("book", "No courses yet", "Teachers create their own courses. Here you can hand a course over to somebody else.")) +
      (clash ? notice("alert", escapeHTML(clash[0]) + " has two classes at once", clash[1].a.code + " and " + clash[1].b.code + " in " + clash[1].term.name + ".", '<a class="btn btn--sm" href="schedule.html?term=' + clash[1].term.id + '">Open timetable</a>', "warn") : "") +
      '<ul class="staff">' + names.map(function (n) {
        const list = Teachers.coursesOf(n), h = hours(list), added = Store.get("staff", []).indexOf(n) !== -1, name = escapeHTML(n);
        return '<li><div class="staff-who"><span class="avatar" aria-hidden="true">' + escapeHTML(initials(plainName(n))) + "</span><div><h2>" + name + '</h2><p class="hint">' + (list.length ? plural(list.length, "course") + ", " + h + (h === 1 ? " hour" : " hours") + " a week" : "No courses yet") + "</p></div></div>" +
          '<ul class="staff-courses">' + list.map(function (c) { return '<li class="' + catClass(c) + '">' + courseName(c) + "</li>"; }).join("") + "</ul>" +
          '<div class="staff-do">' + (list.length === COURSES.length ? "" : '<button type="button" class="btn btn--sm btn--ghost" data-do="give" data-name="' + name + '">Give courses<span class="visually-hidden"> to ' + name + "</span></button>") + (added && !list.length ? '<button type="button" class="btn btn--sm btn--quiet" data-do="remove" data-name="' + name + '">Remove<span class="visually-hidden"> ' + name + "</span></button>" : "") + "</div></li>";
      }).join("") + "</ul>" + '<p class="hint">To take a course away from somebody, give it to another teacher. Lessons, quizzes and marks stay with the course.</p>';
  }

  /* name "" = a new teacher */
  function giveDialog(name) {
    const mine = Teachers.coursesOf(name), others = COURSES.filter(function (c) { return c.teacher !== name; });
    const d = openDialog(name ? "Give courses to " + escapeHTML(name) : "Add a teacher", '<form class="modal-form" novalidate>' + (name ? "" : formField("s-name", "Name", '<input id="s-name" type="text" maxlength="50" autocomplete="off" placeholder="Dr. Sam Lee" aria-describedby="s-name-err">')) +
      '<fieldset id="s-list"' + (others.length ? "" : " hidden") + '><legend>' + (name ? "Choose one or more" : "Courses (you can do this later)") + '</legend><div class="give">' + others.map(function (c) {
        return '<div class="choice"><input type="checkbox" id="s-' + c.id + '" value="' + c.id + '"><label for="s-' + c.id + '">' + courseName(c) + "<small>" + classTime(c, term.id) + ". Now with " + escapeHTML(c.teacher) + "</small></label></div>";
      }).join("") + '</div></fieldset><p class="field-error" id="s-list-err" role="alert"></p>' + dialogActions(name ? "Give courses" : "Add teacher") + "</form>");
    if (!name) d.querySelector("#s-name").focus();
    function picked() { return others.filter(function (c) { return d.querySelector("#s-" + c.id).checked; }); }
    function trouble() { const x = Teachers.clash(mine.concat(picked())); return x ? x.a.code + " and " + x.b.code + " have classes at the same time in " + x.term.name + ", so one person can't teach both." : ""; }
    d.addEventListener("change", function () { d.querySelector("#s-list-err").textContent = trouble(); });
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const list = picked(), who = name || d.querySelector("#s-name").value.trim().replace(/\s+/g, " ");
      const same = !name && Teachers.names().some(function (n) { return plainName(n).toLowerCase() === plainName(who).toLowerCase(); });
      const errors = (name ? [] : [["s-name", plainName(who).length < 3 ? "Enter the teacher's name." : same ? "This teacher is already in the list." : ""]]).concat([["s-list", trouble() || (name && !list.length ? "Choose at least one course." : "")]]);
      if (!checkFields(d, errors)) return;
      d.close();
      undoable(["courseInfo", "staff"], function () {
        if (!name) Store.set("staff", Store.get("staff", []).concat(who));
        list.forEach(function (c) {
          const was = c.teacher;
          Teachers.assign(c, who);
          if (plainName(who) === me.name) Activity.tell("teacher", { key: "lead-" + c.id, icon: "book", title: "You now teach " + c.code, text: c.title + ". Open it under My courses.", href: "content.html?course=" + c.id });
          if (plainName(was) === me.name) Activity.tell("teacher", { key: "lead-" + c.id, icon: "book", title: c.code + " has a new teacher", text: who + " teaches it now.", href: "teacher.html" });
          tellStudent(c.id, { key: "teacher-" + c.id, icon: "users", title: c.code + " has a new teacher", text: who + " teaches it now.", href: "course.html?id=" + c.id });
        });
      }, (name ? "" : who + " added. ") + (list.length ? who + " now teaches " + list.map(function (c) { return c.code; }).join(", ") + "." : ""), function () { CourseInfo.refresh(); draw(true); });
    });
  }

  root.addEventListener("click", function (e) {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    const what = b.getAttribute("data-do"), name = b.getAttribute("data-name");
    if (what === "add") giveDialog("");
    if (what === "give") giveDialog(name);
    if (what === "remove") undoable(["staff"], function () { Store.set("staff", Store.get("staff", []).filter(function (n) { return n !== name; })); }, name + " removed.", function () { draw(true); });
  });
  const draw = startDashboard({ teachers: { html: html } });
});
