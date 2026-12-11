/* eduEnroll – Teacher portal: My courses and creating one (mycourses.html),
   and two tabs of a course: Assessments (coursework.html) and Details (details.html).
   What you type is kept in this browser until you save, so nothing is lost by leaving. */
"use strict";

/* Students in a course: those studying it in the term running now, and those registered for the term that's open */
function studentsLine(c) {
  const today = todayISO(), now = TERMS.find(function (t) { return t.starts <= today && today <= t.ends; });
  const studying = now ? Enrolments.all().filter(function (e) { return e.id === c.id && e.term === now.id && e.status === "Enrolled"; }).length : 0;
  if (!now || now.id === TERM.id) return plural(c.enrolled, "student");
  return plural(studying, "student") + " now, " + c.enrolled + " for " + TERM.name;
}

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  courseFromAddress();
  const root = document.getElementById("dash-root"), params = new URLSearchParams(location.search), view = document.body.getAttribute("data-view");
  const creating = view === "mycourses" && params.has("new"), course = !creating && view !== "mycourses" && USER.leads.length ? teacherCourse() : null;
  const formKey = creating ? "new" : course ? (view === "details" ? "details-" : "plan-") + course.id : "";
  const kept = formKey && Store.get("builderForm", {})[formKey];
  let v = null, draw = null;

  function same(x) { return [x, x]; }
  function lines(text) { return text.split("\n").map(function (x) { return x.trim(); }).filter(Boolean); }
  function remember() { setEntry("builderForm", formKey, v); }
  function forget() { setEntry("builderForm", formKey, null); }
  function keptNotice() { return kept ? notice("clock", "Your unsaved changes are still here", "They're kept in this browser until you save.", '<button type="button" class="btn btn--sm btn--ghost" data-do="discard">Discard them</button>', "warn") : ""; }
  function input(name, attrs) { return '<input id="b-' + name + '" data-name="' + name + '" value="' + escapeHTML(v[name]) + '" aria-describedby="b-' + name + '-err" ' + (attrs || 'type="text"') + ">"; }
  function select(name, list, attrs) { return '<select id="b-' + name + '" data-name="' + name + '" aria-describedby="b-' + name + '-err" ' + (attrs || "") + ">" + optionList(list, v[name]) + "</select>"; }
  function area(name, rows, attrs) { return '<textarea id="b-' + name + '" data-name="' + name + '" rows="' + rows + '" aria-describedby="b-' + name + "-hint b-" + name + '-err" ' + (attrs || "") + ">" + escapeHTML(v[name]) + "</textarea>"; }
  /* Shows the first problem of each field. problems: { name: text } */
  function check(problems, names) {
    if (checkFields(root, names.map(function (n) { return ["b-" + n, problems[n] || ""]; }))) return true;
    toast("Not saved. " + plural(Object.keys(problems).length, "thing needs", "things need") + " fixing.", "error");
    return false;
  }
  function codeProblem(code, mine) {
    return !/^[A-Z]{3}\d{3}$/.test(code) ? "Use three letters and three numbers, like HIS101." : COURSES.some(function (c) { return c.code === code && c !== mine; }) ? code + " is already used." : "";
  }

  /* ---------- My courses ---------- */
  function libraryView() {
    const list = USER.leads.map(findCourse);
    if (!list.length) return emptyState("Create your first course", "Type its chapters, and you have a course to fill in. Students see nothing until you publish it.", '<a class="btn" href="mycourses.html?new=1">' + icon("plus") + "Create a course</a>");
    return '<div class="content-bar"><p class="results-line">' + plural(list.length, "course") + ", " + list.filter(isListed).length + ' on the website</p><a class="btn" href="mycourses.html?new=1">' + icon("plus") + 'Create a course</a></div><ul class="shelf">' + list.map(function (c) {
      const chapters = contentOf(c), lessons = chapters.reduce(function (a, w) { return a.concat(w.items); }, []), ready = lessons.filter(function (x) { return x.visible; }).length, left = CourseInfo.checklist(c).filter(function (x) { return !x[0]; }).length;
      return '<li class="' + catClass(c) + '"><div class="shelf-top"><span>' + c.code + "</span>" + badge(isListed(c) ? "On the website" : "Draft", isListed(c) ? "success" : "") + '<button type="button" class="icon-btn" aria-haspopup="menu" aria-label="More for ' + c.code + '" title="More" data-course-do="menu" data-id="' + c.id + '">' + icon("dots") + "</button></div>" +
        '<h2><a href="content.html?course=' + c.id + '">' + escapeHTML(c.title) + '</a></h2><p class="hint">' + plural(chapters.length, "chapter") + ", " + plural(lessons.length, "lesson") + '</p><div class="progress" aria-hidden="true"><span style="width:' + (lessons.length ? ready / lessons.length * 100 : 0) + '%"></span></div>' +
        "<p>" + (lessons.length ? ready + " of " + plural(lessons.length, "lesson") + " published" : "No lessons yet") + "</p><p class=\"shelf-foot\">" + (isListed(c) ? icon("users") + studentsLine(c) : left ? icon("alert") + plural(left, "thing") + " to do before publishing" : icon("check") + "Ready to publish") + "</p></li>";
    }).join("") + "</ul>";
  }

  /* ---------- Create a course ---------- */
  function freeCode(title) {
    const letters = (title.toUpperCase().replace(/[^A-Z]/g, "") + "XXX").slice(0, 3);
    for (let n = 101; n < 1000; n++) if (!COURSES.some(function (c) { return c.code === letters + n; })) return letters + n;
    return "";
  }
  function createView() {
    document.getElementById("dash-title").textContent = "Create a course";
    document.getElementById("dash-sub").textContent = "Start with the name and the chapters. You can change everything later.";
    document.title = Brand.title("Create a course");
    return '<p><a class="cb-back" href="mycourses.html">' + icon("left") + "My courses</a></p>" + keptNotice() + '<form id="create" class="builder" novalidate><div class="panel b-new">' +
      formField("b-title", "What is the course called?", input("title", 'type="text" maxlength="50" autocomplete="off" class="b-big"')) +
      '<div class="form-pair">' + formField("b-category", "Study area", select("category", (v.category ? [] : [["", "Choose one"]]).concat(CATEGORIES.map(same)))) + formField("b-code", "Course code", input("code", 'type="text" maxlength="6" autocomplete="off"'), "Filled in from the name. Change it if you like.") + "</div>" +
      (USER.leads.length ? formField("b-from", "Start from", select("from", [["", "A new outline"]].concat(USER.leads.map(findCourse).map(function (c) { return [c.id, "A copy of " + c.code + " " + c.title]; })))) : "") +
      '<div class="b-outline">' + outlineField("b-text", v.text) + "</div></div>" +
      '<aside class="b-side panel" aria-labelledby="b-tree-title"><h2 id="b-tree-title">Your course</h2><p class="outline-count" role="status"></p><ol class="tree"></ol><button type="submit" class="btn btn--block">Create course</button><p class="hint">It starts as a draft that only you can see.</p></aside></form>';
  }
  function plannedChapters() { return v.from ? contentOf(findCourse(v.from)) : readOutline(v.text); }
  function showTree() {
    const list = plannedChapters();
    root.querySelector(".b-outline").hidden = !!v.from;
    root.querySelector(".outline-count").textContent = list.length ? outlineCount(list) + (v.from ? ", with their text, quizzes and assessments" : "") : "Your chapters appear here as you type.";
    root.querySelector(".tree").innerHTML = list.map(function (w) {
      return "<li><b>" + escapeHTML(w.title) + "</b>" + (w.items.length ? "<ul>" + w.items.map(function (x) { return "<li>" + icon(CONTENT_TYPES[x.type].icon) + escapeHTML(x.title || "Untitled") + "</li>"; }).join("") + "</ul>" : "") + "</li>";
    }).join("");
  }
  function create() {
    const problems = {}, from = findCourse(v.from), title = v.title.trim();
    if (title.length < 4) problems.title = "Enter a name of at least 4 letters.";
    if (!v.category) problems.category = "Choose a study area.";
    if (codeProblem(v.code)) problems.code = codeProblem(v.code);
    if (!check(problems, ["title", "category", "code"])) return;
    const id = CourseInfo.newKey(v.code), me = Teachers.names().find(function (n) { return plainName(n) === USER.name; }) || USER.name;
    const basics = from ? { level: from.level, mode: from.mode, summary: from.summary, outcomes: from.outcomes.slice(), prereq: from.prereq.slice(), weeks: from.weeks } : { level: "Beginner", mode: "Online", summary: "", outcomes: [], prereq: [], weeks: 10 };
    CourseInfo.save(id, { group: from ? groupOf(from.id).id : "open", plan: from ? JSON.parse(JSON.stringify(ASSESSMENT_PLANS[from.id])) : [], course: Object.assign(basics, { code: v.code, title: title, category: v.category, teacher: me, fee: null, listed: false }) });
    const chapters = JSON.parse(JSON.stringify(plannedChapters()));
    if (from) {
      chapters.forEach(function (w) { w.from = ""; w.items.forEach(function (x) { Object.assign(x, x.draft, { id: newId("i") }); delete x.draft; delete x.past; }); });
      Quizzes.all().filter(function (q) { return q.course === from.id; }).forEach(function (q) { Quizzes.save(Object.assign({}, q, { id: newId("qz"), course: id, visible: false, assessment: q.assessment ? id + "-" + q.assessment.split("-")[1] : "" })); });
    }
    setEntry("content", id, chapters);
    if (JSON.stringify(Store.get("content", {})[id]) !== JSON.stringify(chapters)) { CourseInfo.remove(id); toast("Not created: this browser has no room left. Remove some pictures from other lessons.", "error"); return; }
    forget();
    Store.set("teacherCourse", id);
    sessionNote("success", v.code + " is created. Open a lesson to start writing.");
    location.href = "content.html?course=" + id;
  }

  /* ---------- Details ---------- */
  function savedDetails(c) {
    return { title: c.title, code: c.code, summary: c.summary, category: c.category, group: groupOf(c.id).id, level: c.level, mode: c.mode, weeks: String(c.weeks), prereq: c.prereq[0] || "", outcomes: c.outcomes.join("\n") };
  }
  function detailsView() {
    const c = course, before = listedCourses().concat(USER.leads.map(findCourse)).filter(function (x, i, a) { return x !== c && a.indexOf(x) === i && x.prereq.indexOf(c.id) === -1; }), taken = Enrolments.has(c.id);
    return courseBar("details") + keptNotice() + '<form id="details" class="builder" novalidate><div>' +
      panel("d-about", "About the course", '<div class="b-fields">' + formField("b-title", "Name", input("title", 'type="text" maxlength="50" autocomplete="off"')) + formField("b-summary", "Short description", area("summary", 2, 'maxlength="140"'), "One sentence for the course card on the website.") +
        formField("b-outcomes", "Skills students learn", area("outcomes", 5), "One per line, 3 to 8 of them.") + "</div>") +
      panel("d-place", "How it's taught", '<div class="b-fields"><div class="form-pair">' + formField("b-category", "Study area", select("category", CATEGORIES.map(same))) + formField("b-group", "Counts as", select("group", PROGRAM.groups.map(function (g) { return [g.id, g.label]; }))) +
        formField("b-level", "Difficulty", select("level", ["Beginner", "Intermediate", "Advanced"].map(same))) + formField("b-mode", "Where", select("mode", ["Online", "Blended"].map(same))) +
        formField("b-weeks", "Teaching weeks", select("weeks", Array.from({ length: TERM_WEEKS }, function (_, i) { return [String(i + 1), plural(i + 1, "week")]; })), "Your chapters are spread over these weeks.") + formField("b-prereq", "Needs this course first", select("prereq", [["", "None"]].concat(before.map(function (x) { return [x.id, x.code + " " + x.title]; })))) +
        formField("b-code", "Course code", input("code", 'type="text" maxlength="6" autocomplete="off"' + (taken ? " readonly" : "")), taken ? "A student is registered, so the code can't change." : "") + "</div></div>") +
      '</div><aside class="b-side" aria-label="Preview and save"><div class="b-card" inert></div><div class="b-actions"><button type="submit" class="btn btn--block">Save details</button></div>' +
      panel("d-enrol", "Enrolment", '<p class="hint">Set by an administrator.</p><dl class="facts"><dt>Fee</dt><dd>' + money(c.fee) + "</dd><dt>Seats</dt><dd>" + (c.fee === null ? "To be set" : c.enrolled + " of " + c.capacity + " taken") + "</dd><dt>Closes</dt><dd>" + (c.fee === null ? "To be set" : formatDate(c.closes)) + "</dd><dt>Classes</dt><dd>" + classTime(c, TERM.id) + "</dd></dl>") + "</aside></form>";
  }
  function detailProblems() {
    const out = {}, n = lines(v.outcomes).length, live = isListed(course), late = ASSESSMENT_PLANS[course.id].find(function (a) { return a[2] > +v.weeks; });
    if (v.title.trim().length < 4) out.title = "Enter a name of at least 4 letters.";
    if (codeProblem(v.code, course)) out.code = codeProblem(v.code, course);
    if ((live || v.summary.trim()) && v.summary.trim().length < 20) out.summary = "Write a sentence of at least 20 letters.";
    if (n > 8 || ((live || n) && n < 3)) out.outcomes = "Write 3 to 8 skills, one per line. You have " + n + ".";
    if (late) out.weeks = late[0] + " is due in week " + late[2] + ". Move it first.";
    return out;
  }
  function showCard() {
    root.querySelector(".b-card").innerHTML = courseCard({ preview: true, id: course.id, code: v.code || course.code, title: v.title || "Course name", category: v.category, level: v.level, mode: v.mode, weeks: +v.weeks, fee: course.fee, rating: course.rating, capacity: course.capacity, enrolled: course.enrolled, summary: v.summary || "Your short description appears here.", prereq: [] });
  }
  function saveDetails() {
    if (!check(detailProblems(), ["title", "summary", "outcomes", "weeks", "code"])) return;
    CourseInfo.update(course.id, { title: v.title.trim(), code: v.code, summary: v.summary.trim(), category: v.category, level: v.level, mode: v.mode, weeks: +v.weeks, prereq: v.prereq ? [v.prereq] : [], outcomes: lines(v.outcomes) }, { group: v.group });
    finish("Details saved." + (isListed(course) ? " The website shows them now." : ""));
  }
  function finish(message) { forget(); sessionNote("success", message); location.reload(); }

  /* ---------- Assessments ---------- */
  const TYPES = ["Assignment", "Project", "Presentation", "Quiz"];
  function savedPlan(c) { return ASSESSMENT_PLANS[c.id].map(function (a, i) { return { was: i, title: a[0], type: a[1], week: String(a[2]), weight: String(a[3]), brief: a[4] || "" }; }); }
  function quizOf(t) { return t.was === undefined ? null : Quizzes.all().find(function (q) { return q.assessment === course.id + "-" + (t.was + 1); }) || null; }
  function dueText(week) {
    const t = teachingTerm(course), w = chapterIn(course, +week);
    return "Sunday " + formatDate(addDays(t.starts, (week - 1) * 7 + 6)) + (w ? ", after “" + escapeHTML(w.title) + "”" : "");
  }
  function planView() {
    const locked = Enrolments.has(course.id);
    function field(i, name, label, control, hint) { return formField("b-" + name + "-" + i, label, control, hint); }
    function attrs(i, name) { return 'id="b-' + name + "-" + i + '" data-task="' + i + '" data-part="' + name + '" aria-describedby="b-' + name + "-" + i + "-hint b-" + name + "-" + i + '-err"'; }
    return courseBar("coursework") + keptNotice() + '<form id="plan" novalidate>' + (locked ? '<p class="alert alert--info">A student is registered, so the number of assessments, their types and their weights stay as they are. You can still change names, due weeks and instructions.</p>' : "") +
      '<div class="weigh"><p class="results-line" role="status"></p><div class="weigh-bar" aria-hidden="true"></div></div>' +
      (v.length ? '<ol class="tasks">' + v.map(function (t, i) {
        const q = quizOf(t);
        return '<li class="panel"><div class="task-top"><h2>Assessment ' + (i + 1) + "</h2>" + (locked ? "" : '<button type="button" class="icon-btn" data-drop-task="' + i + '" title="Remove" aria-label="Remove assessment ' + (i + 1) + '">' + icon("trash") + "</button>") + "</div>" +
          '<div class="task-fields">' + field(i, "title", "Name", "<input " + attrs(i, "title") + ' type="text" maxlength="60" autocomplete="off" value="' + escapeHTML(t.title) + '">') + field(i, "type", "Type", "<select " + attrs(i, "type") + (locked ? " disabled" : "") + ">" + optionList(TYPES.map(same), t.type) + "</select>") +
          field(i, "week", "Due at the end of", "<select " + attrs(i, "week") + ">" + optionList(Array.from({ length: course.weeks }, function (_, n) { return [String(n + 1), "Week " + (n + 1)]; }), t.week) + "</select>", dueText(t.week)) +
          field(i, "weight", "Weight (%)", "<input " + attrs(i, "weight") + ' type="number" min="1" max="100" inputmode="numeric" value="' + escapeHTML(t.weight) + '"' + (locked ? " readonly" : "") + ">") + "</div>" +
          (t.type === "Quiz" ? '<p class="hint">' + (q ? 'Students take “' + escapeHTML(q.title) + '”. <a href="quizzes.html?id=' + q.id + '">Open the quiz</a>' : 'Save, then <a href="quizzes.html?course=' + course.id + '&amp;new=1">create an online quiz</a> and link it to this assessment.') + "</p>"
            : field(i, "brief", 'Instructions <span class="optional">(optional)</span>', "<textarea " + attrs(i, "brief") + ' rows="3" maxlength="1500" placeholder="' + ASSESSMENT_BRIEFS[t.type] + '">' + escapeHTML(t.brief) + "</textarea>")) + "</li>";
      }).join("") + "</ol>" : emptyState("No assessments yet", "Add what students hand in or take. Together they make 100% of the mark.", "")) +
      '<div class="task-do">' + (locked ? "" : '<button type="button" class="btn btn--ghost" data-do="add-task">' + icon("plus") + "Add an assessment</button>") + '<button type="submit" class="btn"' + (v.length || ASSESSMENT_PLANS[course.id].length ? "" : " hidden") + ">Save assessments</button></div></form>";
  }
  function planTotal() { return v.reduce(function (n, t) { return n + (+t.weight || 0); }, 0); }
  function showWeights() {
    const total = planTotal();
    root.querySelector(".weigh").hidden = !v.length;
    root.querySelector(".weigh .results-line").textContent = total === 100 ? "100%, just right" : total < 100 ? total + "%, " + (100 - total) + "% left to give" : total + "%, " + (total - 100) + "% too much";
    root.querySelector(".weigh").classList.toggle("is-ok", total === 100);
    root.querySelector(".weigh-bar").innerHTML = v.map(function (t) { return '<span style="width:' + Math.min(100, (+t.weight || 0) / Math.max(100, total) * 100) + '%"></span>'; }).join("");
  }
  function savePlan() {
    const errors = [];
    v.forEach(function (t, i) {
      errors.push(["b-title-" + i, t.title.trim() ? "" : "Give it a name."]);
      errors.push(["b-weight-" + i, /^\d+$/.test(t.weight) && +t.weight > 0 && +t.weight <= 100 ? "" : "Enter a number from 1 to 100."]);
    });
    if (!checkFields(root, errors)) { toast("Not saved. Check the marked fields.", "error"); return; }
    const total = planTotal();
    if (isListed(course) && total !== 100) { toast("Not saved. This course is on the website, so the weights must add up to 100%.", "error"); return; }
    /* Linked quizzes follow their assessment, or become practice when it's gone */
    Quizzes.all().filter(function (q) { return q.course === course.id && q.assessment; }).forEach(function (q) {
      const i = v.findIndex(function (t) { return t.was === q.assessment.split("-")[1] - 1; });
      Quizzes.save(Object.assign(q, { assessment: i === -1 || v[i].type !== "Quiz" ? "" : course.id + "-" + (i + 1) }));
    });
    const old = ASSESSMENT_PLANS[course.id], moved = v.find(function (t) { return t.was !== undefined && old[t.was][2] !== +t.week; });
    CourseInfo.update(course.id, {}, { plan: v.map(function (t) { return [t.title.trim(), t.type, +t.week, +t.weight, t.brief.trim()]; }) });
    if (moved) tellStudent(course.id, { key: "due-" + course.id, icon: "calendar", title: moved.title.trim() + " has a new due date", text: course.code + " " + course.title, href: "assessments.html?course=" + course.id });
    finish("Assessments saved." + (total === 100 ? "" : " They add up to " + total + "%, so there's still some to share out."));
  }

  /* ---------- Typing and buttons ---------- */
  if (creating) v = kept || { title: "", code: "", category: "", from: USER.leads.indexOf(params.get("copy")) !== -1 ? params.get("copy") : "", text: "" };
  if (creating && params.get("copy") && findCourse(params.get("copy"))) { v.from = USER.leads.indexOf(params.get("copy")) !== -1 ? params.get("copy") : ""; if (!v.category && v.from) v.category = findCourse(v.from).category; }
  if (creating && v.from && USER.leads.indexOf(v.from) === -1) v.from = "";
  if (course) v = view === "details" ? Object.assign(savedDetails(course), kept) : kept || savedPlan(course);

  root.addEventListener("input", function (e) {
    const t = e.target, name = t.getAttribute("data-name"), i = t.getAttribute("data-task");
    if (t.id === "b-text") v.text = t.value;
    else if (name) {
      if (name === "code") { const at = t.selectionStart; t.value = t.value.toUpperCase(); t.setSelectionRange(at, at); v.ownCode = true; }
      v[name] = t.value;
      if (creating && name === "title" && !v.ownCode) { v.code = v.title.trim().length > 2 ? freeCode(v.title) : ""; const box = document.getElementById("b-code"); box.value = v.code; if (!codeProblem(v.code)) { box.setAttribute("aria-invalid", "false"); document.getElementById("b-code-err").textContent = ""; } }
    } else if (i !== null) v[i][t.getAttribute("data-part")] = t.value;
    else return;
    const err = t.closest(".field") && t.closest(".field").querySelector(".field-error");
    if (err && err.textContent) { err.textContent = ""; t.setAttribute("aria-invalid", "false"); }
    remember();
    if (creating) showTree(); else if (view === "details") showCard(); else showWeights();
  });
  root.addEventListener("change", function (e) {
    const t = e.target, i = t.getAttribute("data-task");
    if (t.id === "t-course") { location.href = location.pathname.split("/").pop() + "?course=" + t.value; return; }
    if (i !== null && t.getAttribute("data-part") === "week") document.getElementById(t.id + "-hint").innerHTML = dueText(t.value);
    if (i !== null && t.getAttribute("data-part") === "type") { draw(); document.getElementById(t.id).focus(); }
  });
  root.addEventListener("submit", function (e) { e.preventDefault(); if (creating) create(); else if (view === "details") saveDetails(); else savePlan(); });
  root.addEventListener("click", function (e) {
    const b = e.target.closest("[data-do], [data-drop-task]");
    if (!b) return;
    if (b.hasAttribute("data-drop-task")) { v.splice(+b.getAttribute("data-drop-task"), 1); remember(); draw(); root.querySelector('[data-do="add-task"]').focus(); return; }
    if (b.getAttribute("data-do") === "discard") { forget(); location.reload(); }
    if (b.getAttribute("data-do") === "add-task") {
      v.push({ title: "", type: "Assignment", week: String(course.weeks), weight: String(Math.max(0, 100 - planTotal()) || ""), brief: "" });
      remember(); draw();
      document.getElementById("b-title-" + (v.length - 1)).focus();
    }
  });

  draw = startDashboard({
    mycourses: { html: creating ? createView : libraryView, after: function () { if (creating) { bindOutline(document.getElementById("b-text"), showTree); if (!kept) document.getElementById("b-title").focus(); } } },
    details: { html: detailsView, after: showCard },
    coursework: { html: planView, after: showWeights }
  });
});
