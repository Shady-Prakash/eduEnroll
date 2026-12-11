/* eduEnroll – Quizzes (quizzes.html), shared by the student and teacher portals.
   Students see the quizzes they can take. Teachers create quizzes, write the questions,
   show or hide them and read the results (quizzes.html?id=...). Taking one is quiz.html. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root"), teacher = ROLE === "teacher";
  const editing = teacher ? new URLSearchParams(location.search).get("id") : null;
  function quiz() { const q = Quizzes.find(editing); return q && USER.leads.indexOf(q.course) !== -1 ? q : null; }
  function taskOf(q) { const n = q.assessment.split("-")[1]; return q.assessment ? ASSESSMENT_PLANS[q.course][n - 1] : null; }
  function facts(q) {
    const task = taskOf(q);
    return [plural(q.questions.length, "question"), q.minutes ? q.minutes + " minutes" : "no time limit", q.attempts ? plural(q.attempts, "attempt") : "unlimited attempts", task ? "counts for " + task[3] + "%" : "practice only"].join(", ");
  }
  function chapterName(q) {
    const i = contentOf(findCourse(q.course)).findIndex(function (w) { return w.id === q.week; });
    return i === -1 ? "" : "Chapter " + (i + 1);
  }

  /* ---------- Student: list ---------- */
  function studentRow(q) {
    const c = findCourse(q.course), best = Quizzes.best(q.id), blocked = quizBlocked(q), running = Quizzes.run(q.id);
    const task = q.assessment && myAssessments().find(function (a) { return a.id === q.assessment; });
    return '<li class="record record--quiz"><div class="record-main"><span class="hint">' + c.code + " " + escapeHTML(c.title) + (chapterName(q) ? ", " + chapterName(q).toLowerCase() : "") + "</span><h3>" + escapeHTML(q.title) + '</h3><p class="hint">' + facts(q) + "</p>" +
      (task && isOpenTask(task) ? '<p class="record-due">' + icon("clock") + "<span>" + longDate(task.due) + ", 11:00pm</span><b>" + inDays(task.due) + "</b></p>" : "") + "</div>" +
      '<div class="record-end"><div>' + (running ? badge("In progress", "accent") : best ? badge("Best " + best.score + " of " + best.total, "success") : badge("Not started")) + "</div>" +
      '<a class="btn btn--sm' + (blocked || best && !running ? " btn--ghost" : "") + '" href="quiz.html?id=' + q.id + '">' + (running ? "Continue" : blocked ? "View" : best ? "Open" : "Start") + '<span class="visually-hidden">: ' + escapeHTML(q.title) + "</span></a></div></li>";
  }
  function studentList() {
    const list = Quizzes.mine();
    if (!list.length) return emptyState("No quizzes open", "Quizzes appear here when your teachers release them.", '<a class="btn btn--ghost" href="student.html">Back to my learning</a>');
    return '<ul class="records">' + list.map(studentRow).join("") + "</ul>";
  }

  /* ---------- Teacher: list ---------- */
  function teacherList() {
    const c = teacherCourse(), list = Quizzes.all().filter(function (q) { return q.course === c.id; });
    return courseBar("quizzes") + '<div class="content-bar"><p class="results-line">' + plural(list.length, "quiz", "quizzes") + '</p><button type="button" class="btn" data-do="new">' + icon("plus") + "New quiz</button></div>" +
      (list.length ? '<ul class="records">' + list.map(function (q) {
        const n = Quizzes.attempts(q.id).length;
        return '<li class="record record--quiz"><div class="record-main"><span class="hint">' + (chapterName(q) || "No chapter") + "</span><h3>" + escapeHTML(q.title) + '</h3><p class="hint">' + facts(q) + (n ? ", taken " + plural(n, "time") : "") + '</p></div><div class="record-end"><div>' + showSwitch(q.visible, escapeHTML(q.title), 'data-do="show" data-id="' + q.id + '"') +
          '</div><a class="btn btn--sm btn--ghost" href="quizzes.html?id=' + q.id + '">' + (q.questions.length ? "Edit" : "Add questions") + '<span class="visually-hidden">: ' + escapeHTML(q.title) + '</span></a><button type="button" class="icon-btn" title="Delete quiz" aria-label="Delete quiz: ' + escapeHTML(q.title) + '" data-do="delete" data-id="' + q.id + '">' + icon("trash") + "</button></div></li>";
      }).join("") + "</ul>" : emptyState("No quizzes for " + c.code, "Create one, add your questions, then show it to students.", ""));
  }

  /* ---------- Teacher: one quiz ---------- */
  function answerKey(q) {
    if (q.kind === "text") return '<p class="hint">Accepted: ' + q.accept.map(escapeHTML).join(" / ") + "</p>";
    return '<ul class="q-options">' + q.options.map(function (o, i) { const right = q.correct.indexOf(i) !== -1; return "<li" + (right ? ' class="is-right"' : "") + ">" + (right ? icon("check") : "<span></span>") + escapeHTML(o) + (right ? '<span class="visually-hidden"> (right answer)</span>' : "") + "</li>"; }).join("") + "</ul>";
  }
  function editor() {
    const q = quiz();
    if (!q) return emptyState("Quiz not found", "It may have been deleted.", '<a class="btn" href="quizzes.html">All quizzes</a>');
    const tries = Quizzes.attempts(q.id);
    const tool = function (what, name, label, i, off) { return '<button type="button" class="icon-btn" title="' + label + '" aria-label="' + label + " question " + (i + 1) + '" data-do="' + what + '" data-q="' + q.questions[i].id + '"' + (off ? " disabled" : "") + ">" + icon(name) + "</button>"; };
    return courseBar("quizzes") + '<p><a href="quizzes.html">All quizzes</a></p>' +
      panel("set-title", escapeHTML(q.title), '<p class="mb-0">' + findCourse(q.course).code + (chapterName(q) ? ", " + chapterName(q).toLowerCase() : "") + ". " + facts(q) + ".</p>" + (q.about ? '<p class="hint">' + escapeHTML(q.about) + "</p>" : "") + '<div class="quiz-tools">' + showSwitch(q.visible, escapeHTML(q.title), 'data-do="show" data-id="' + q.id + '"') +
        (q.questions.length ? '<a class="btn btn--sm btn--ghost" href="quiz.html?id=' + q.id + '">Preview</a>' : "") + '<button type="button" class="btn btn--sm btn--ghost" data-do="settings">Edit settings</button></div>') +
      panel("q-title", plural(q.questions.length, "question") + ", " + plural(quizPoints(q.questions), "point"), (tries.length ? '<p class="hint">Students have already taken this quiz. Changes apply to new attempts only.</p>' : "") +
        (q.questions.length ? '<ol class="q-list">' + q.questions.map(function (x, i) {
          return '<li><div class="q-head"><h3>' + (i + 1) + ". " + escapeHTML(x.text) + '</h3><div class="content-tools">' + tool("up", "up", "Move up", i, i === 0) + tool("down", "down", "Move down", i, i === q.questions.length - 1) + tool("edit-q", "pencil", "Edit", i) + tool("delete-q", "trash", "Delete", i) + '</div></div><span class="hint">' + KINDS[kindOf(x)] + ", " + plural(x.points, "point") + "</span>" + answerKey(x) + "</li>";
        }).join("") + "</ol>" : '<p class="text-muted">No questions yet. Students can\'t see the quiz until it has at least one.</p>') +
        '<button type="button" class="btn" data-do="add-q">' + icon("plus") + "Add question</button>") +
      panel("res-title", "Results", tries.length ? dataTable(["Student", "Attempt", "Date", "Score"].concat(tries.some(function (t) { return t.late; }) ? ["Note"] : []), tries.map(function (t, i) {
        return [learnerName(), String(i + 1), formatDate(t.date), t.score + " of " + t.total + " (" + Math.round(t.score / t.total * 100) + "%)"].concat(tries.some(function (y) { return y.late; }) ? [t.late ? "Late" : ""] : []);
      })) : '<p class="text-muted">No one has taken this quiz yet.</p>');
  }

  function settingsDialog(q) {
    const c = q ? findCourse(q.course) : teacherCourse();
    const tasks = assessmentChoices(c, q);
    const d = openDialog(q ? "Quiz settings" : "New quiz for " + c.code, '<form class="modal-form" novalidate>' +
      formField("z-title", "Title", '<input id="z-title" type="text" maxlength="80" required value="' + escapeHTML(q ? q.title : "") + '" aria-describedby="z-title-err">') +
      formField("z-about", "Instructions", '<textarea id="z-about" maxlength="500" rows="3">' + escapeHTML(q ? q.about : "") + "</textarea>", "Optional. Students read this before they start.") +
      '<div class="form-pair">' + formField("z-week", "Chapter", '<select id="z-week">' + optionList([["", "No chapter"]].concat(contentOf(c).map(function (w, i) { return [w.id, "Chapter " + (i + 1)]; })), q ? q.week : "") + "</select>") +
      formField("z-min", "Time limit in minutes", '<input id="z-min" type="number" min="0" max="180" step="1" inputmode="numeric" value="' + (q ? q.minutes : 10) + '" aria-describedby="z-min-hint z-min-err">', "0 means no limit.") + "</div>" +
      '<div class="form-pair">' + formField("z-task", "Counts toward", '<select id="z-task">' + optionList(tasks, q ? q.assessment : "") + "</select>", tasks.length === 1 ? "This course has no free quiz in its assessment plan." : "") +
      formField("z-tries", "Attempts", '<select id="z-tries" aria-describedby="z-tries-err">' + optionList([["1", "1"], ["2", "2"], ["3", "3"], ["0", "Unlimited"]], String(q ? q.attempts : 1)) + "</select>", "The best attempt counts.") + "</div>" +
      dialogActions(q ? "Save" : "Create and add questions") + "</form>");
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const val = function (id) { return d.querySelector("#" + id).value.trim(); };
      const min = d.querySelector("#z-min");
      if (!checkFields(d, [["z-title", val("z-title") ? "" : "Add a title."], ["z-min", min.value !== "" && min.validity.valid ? "" : "Enter a whole number from 0 to 180."], ["z-tries", val("z-task") && val("z-tries") === "0" ? "A quiz that counts needs a limit." : ""]])) return;
      const saved = Object.assign({ id: newId("qz"), course: c.id, visible: false, questions: [] }, q ? quiz() : {}, { title: val("z-title"), about: val("z-about"), week: val("z-week"), minutes: +val("z-min"), attempts: +val("z-tries"), assessment: val("z-task") });
      Quizzes.save(saved);
      d.close();
      if (!q) { location.href = "quizzes.html?id=" + saved.id; return; }
      toast("Settings saved.", "success");
      redraw('[data-do="settings"]');
    });
  }
  /* "Practice" and the course's quizzes that no other online quiz is used for */
  function assessmentChoices(c, q) {
    return [["", "Practice only"]].concat(ASSESSMENT_PLANS[c.id].map(function (a, i) { return { id: c.id + "-" + (i + 1), a: a }; }).filter(function (x) {
      const used = Quizzes.forAssessment(x.id);
      return x.a[1] === "Quiz" && (!used || (q && used.id === q.id));
    }).map(function (x) { return [x.id, x.a[0] + " (" + x.a[3] + "%)"]; }));
  }

  const KINDS = { one: "One right answer", many: "Several right answers", tf: "True or false", text: "Short answer" };
  function kindOf(x) { return x.kind === "one" && x.options.join() === "True,False" ? "tf" : x.kind; }
  function questionDialog(x) {
    let options = x && x.options ? x.options.slice() : ["", "", "", ""], correct = x && x.correct ? x.correct.slice() : [];
    const d = openDialog(x ? "Edit question" : "Add question", '<form class="modal-form" novalidate><div class="form-pair">' +
      formField("q-kind", "Type", '<select id="q-kind">' + optionList(Object.keys(KINDS).map(function (k) { return [k, KINDS[k]]; }), x ? kindOf(x) : "one") + "</select>") +
      formField("q-points", "Points", '<input id="q-points" type="number" min="1" max="20" step="1" inputmode="numeric" value="' + (x ? x.points : 1) + '" aria-describedby="q-points-err">') + "</div>" +
      formField("q-text", "Question", '<textarea id="q-text" maxlength="500" rows="2" required aria-describedby="q-text-err">' + escapeHTML(x ? x.text : "") + "</textarea>") +
      '<div id="q-answers"></div>' +
      formField("q-why", "Explanation", '<textarea id="q-why" maxlength="500" rows="2">' + escapeHTML(x ? x.why : "") + "</textarea>", "Optional. Shown with the right answer.") + dialogActions(x ? "Save" : "Add question") + "</form>");
    const box = d.querySelector("#q-answers"), kind = d.querySelector("#q-kind");
    function read() {
      if (!box.querySelector("[data-opt]") || box.getAttribute("data-kind") === "tf") return;
      options = Array.prototype.map.call(box.querySelectorAll("[data-opt]"), function (i) { return i.value; });
    }
    function readPicked() { correct = Array.prototype.filter.call(box.querySelectorAll("[data-pick]"), function (i) { return i.checked; }).map(function (i) { return +i.getAttribute("data-pick"); }); }
    function drawAnswers() {
      const k = kind.value, tf = k === "tf", list = tf ? ["True", "False"] : options;
      box.setAttribute("data-kind", k);
      if (k === "text") {
        box.innerHTML = formField("q-accept", "Accepted answers", '<textarea id="q-accept" rows="3" maxlength="500" aria-describedby="q-accept-hint q-accept-err">' + escapeHTML(x && x.accept ? x.accept.join("\n") : "") + "</textarea>", "One per line. Capital letters and extra spaces don't matter.");
        return;
      }
      box.innerHTML = '<fieldset class="field q-edit"><legend>Answers</legend><span class="hint">' + (k === "many" ? "Tick every right answer." : "Select the right answer.") + "</span>" + list.map(function (o, i) {
        return '<div class="q-edit-row"><input type="' + (k === "many" ? "checkbox" : "radio") + '" name="q-right" data-pick="' + i + '" aria-label="Answer ' + (i + 1) + ' is right"' + (correct.indexOf(i) !== -1 ? " checked" : "") + '><input type="text" data-opt maxlength="200" aria-label="Answer ' + (i + 1) + '" value="' + escapeHTML(o) + '"' + (tf ? " readonly" : "") + ">" +
          (!tf && list.length > 2 ? '<button type="button" class="icon-btn" data-drop="' + i + '" aria-label="Remove answer ' + (i + 1) + '">' + icon("close") + "</button>" : "") + "</div>";
      }).join("") + (!tf && list.length < 6 ? '<button type="button" class="btn btn--sm btn--ghost" data-more>' + icon("plus") + "Add answer</button>" : "") + '<span class="field-error" id="q-answers-err" role="alert"></span></fieldset>';
    }
    drawAnswers();
    kind.addEventListener("change", function () { read(); readPicked(); if (kind.value !== "many") correct = correct.slice(0, 1); if (kind.value === "tf") correct = correct.filter(function (i) { return i < 2; }); drawAnswers(); });
    box.addEventListener("click", function (e) {
      const drop = e.target.closest("[data-drop]"), more = e.target.closest("[data-more]");
      if (!drop && !more) return;
      read(); readPicked();
      if (more) options.push("");
      else { const n = +drop.getAttribute("data-drop"); options.splice(n, 1); correct = correct.filter(function (i) { return i !== n; }).map(function (i) { return i > n ? i - 1 : i; }); }
      drawAnswers();
      const rows = box.querySelectorAll("[data-opt]");
      rows[more ? rows.length - 1 : 0].focus();
    });
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const k = kind.value, points = d.querySelector("#q-points"), text = d.querySelector("#q-text").value.trim();
      const item = { id: x ? x.id : newId("q"), kind: k === "tf" ? "one" : k, text: text, points: +points.value, why: d.querySelector("#q-why").value.trim() };
      const errors = [["q-points", points.value !== "" && points.validity.valid ? "" : "Enter a whole number from 1 to 20."], ["q-text", text ? "" : "Write the question."]];
      if (k === "text") {
        item.accept = d.querySelector("#q-accept").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
        errors.push(["q-accept", item.accept.length ? "" : "Add at least one accepted answer."]);
      } else {
        read(); readPicked();
        /* Blank rows are dropped, so the right answers need their new positions */
        const all = (k === "tf" ? ["True", "False"] : options).map(function (o, i) { return { text: o.trim(), right: correct.indexOf(i) !== -1 }; });
        const kept = all.filter(function (o) { return o.text; });
        item.options = kept.map(function (o) { return o.text; });
        item.correct = kept.map(function (o, i) { return o.right ? i : -1; }).filter(function (i) { return i !== -1; });
        const twice = item.options.some(function (o, i) { return item.options.map(plainAnswer).indexOf(plainAnswer(o)) !== i; });
        errors.push(["q-answers", kept.length < 2 ? "Write at least two answers." : twice ? "Two answers are the same." : all.some(function (o) { return o.right && !o.text; }) ? "The right answer is blank." : !item.correct.length ? "Mark the right answer." : ""]);
      }
      if (!checkFields(d, errors)) return;
      const q = quiz();
      q.questions = x ? q.questions.map(function (y) { return y.id === x.id ? item : y; }) : q.questions.concat(item);
      Quizzes.save(q);
      d.close();
      toast(x ? "Question saved." : "Question added.", "success");
      redraw(x ? '[data-do="edit-q"][data-q="' + item.id + '"]' : '[data-do="add-q"]');
    });
  }

  /* ---------- Actions ---------- */
  function redraw(focus) {
    draw();
    const el = focus && root.querySelector(focus);
    (el || document.getElementById("main")).focus({ preventScroll: true });
  }
  root.addEventListener("change", function (e) { if (e.target.id === "t-course") { Store.set("teacherCourse", e.target.value); redraw("#t-course"); } });
  root.addEventListener("click", function (e) {
    const b = e.target.closest("[data-do]");
    if (!b || !teacher) return;
    const what = b.getAttribute("data-do"), q = Quizzes.find(b.getAttribute("data-id") || editing);
    const x = q && q.questions.find(function (y) { return y.id === b.getAttribute("data-q"); });
    if (what === "new") settingsDialog(null);
    if (what === "settings") settingsDialog(q);
    if (what === "add-q") questionDialog(null);
    if (what === "edit-q") questionDialog(x);
    if (what === "show") {
      if (!q.visible && !q.questions.length) { toast("Add a question before you show this quiz.", "error"); return; }
      q.visible = !q.visible;
      Quizzes.save(q);
      if (quizShown(q)) tellStudent(q.course, { key: "quiz-" + q.id, icon: "quiz", title: "New quiz: " + q.title, text: findCourse(q.course).code + (q.assessment ? ". It counts toward your mark." : ". For practice."), href: "quiz.html?id=" + q.id }); else Activity.forget("quiz-" + q.id);
      toast(!q.visible ? "Quiz hidden from students." : chapterHidden(q) ? "Quiz is on, but its chapter is still hidden." : "Students can now see this quiz.", "success");
      redraw('[data-do="show"][data-id="' + q.id + '"]');
    }
    if (what === "up" || what === "down") {
      const i = q.questions.indexOf(x), to = i + (what === "up" ? -1 : 1);
      q.questions.splice(to, 0, q.questions.splice(i, 1)[0]);
      Quizzes.save(q);
      redraw('[data-do="' + (to === 0 ? "down" : to === q.questions.length - 1 ? "up" : what) + '"][data-q="' + x.id + '"]');
    }
    if (what === "delete-q") undoable(["quizzes"], function () {
      q.questions = q.questions.filter(function (y) { return y !== x; });
      if (!q.questions.length) q.visible = false;
      Quizzes.save(q);
    }, "Question deleted." + (q.visible && q.questions.length === 1 ? " The quiz has no questions left, so it's hidden." : ""), function () { redraw('[data-do="add-q"]'); });
    if (what === "delete") confirmAction({
      title: "Delete this quiz?", body: "“" + q.title + "”, its questions and " + plural(Quizzes.attempts(q.id).length, "attempt") + " will be deleted. Marks already released stay.", cancel: "Keep it", action: "Delete quiz",
      onConfirm: function () { undoable(["quizzes", "quizAttempts", "quizRuns"], function () { Quizzes.remove(q.id); Activity.forget("quiz-" + q.id); }, "Quiz deleted.", function () { redraw('[data-do="new"]'); }); }
    });
  });

  if (teacher) courseFromAddress();
  if (teacher && quiz() && USER.leads.indexOf(quiz().course) !== -1) Store.set("teacherCourse", quiz().course);
  const draw = startDashboard({ quizzes: { html: teacher ? (editing ? editor : teacherList) : studentList } });
  if (teacher && new URLSearchParams(location.search).get("new")) settingsDialog(null); /* from Quick find */
});
