/* eduEnroll – Take a quiz (quiz.html?id=...). Answers are saved as you go, and the clock keeps
   running if you leave. Teachers get a preview of their own quizzes; nothing is saved then. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root"), id = new URLSearchParams(location.search).get("id");
  const preview = ROLE === "teacher";
  let trial = null, result = null, timer = null, warned = false; /* trial: the teacher's unsaved run */

  function quiz() {
    const q = Quizzes.find(id);
    if (!q) return null;
    if (preview) return USER.leads.indexOf(q.course) !== -1 ? q : null;
    const e = enrolmentOf(q.course);
    return e && e.status === "Enrolled" && (quizShown(q) || Quizzes.run(id) || Quizzes.attempts(id).length) ? q : null;
  }
  function run() { return preview ? trial : Quizzes.run(id); }

  /* ---------- Before and after ---------- */
  function showsAnswers(q) { return preview || !q.assessment || (q.attempts > 0 && Quizzes.attempts(q.id).length >= q.attempts); }
  function intro(q) {
    const tries = Quizzes.attempts(id), blocked = preview ? (q.questions.length ? "" : "Add a question first.") : quizBlocked(q);
    const task = q.assessment && ASSESSMENT_PLANS[q.course][q.assessment.split("-")[1] - 1];
    return (q.about ? "<p>" + escapeHTML(q.about) + "</p>" : "") +
      panel("start-title", "Before you start", '<dl class="facts"><dt>Questions</dt><dd>' + q.questions.length + " (" + plural(quizPoints(q.questions), "point") + ")</dd><dt>Time</dt><dd>" + (q.minutes ? q.minutes + " minutes. The clock keeps running if you leave." : "No limit") + "</dd><dt>Attempts</dt><dd>" +
        (q.attempts ? (preview ? q.attempts : Math.max(0, q.attempts - tries.length) + " of " + q.attempts + " left") : "Unlimited") + "</dd><dt>Counts for</dt><dd>" + (task ? task[3] + "% of " + findCourse(q.course).code + ", best attempt" : "Practice only") + "</dd></dl>" +
        (blocked ? '<p class="alert alert--info">' + blocked + "</p>" : '<button type="button" class="btn" id="start">' + (preview ? "Start preview" : tries.length ? "Try again" : "Start quiz") + "</button>")) +
      (!preview && tries.length ? panel("tries-title", "Your attempts", dataTable(["Attempt", "Date", "Score", "Details"], tries.map(function (t, i) {
        return [String(i + 1), formatDate(t.date), t.score + " of " + t.total, '<button type="button" class="btn btn--sm btn--ghost" data-review="' + i + '">Review<span class="visually-hidden"> attempt ' + (i + 1) + "</span></button>"];
      }))) : "");
  }
  function given(x, a) {
    if (x.kind === "text") return a ? escapeHTML(a) : "No answer";
    return a && a.length ? a.map(function (i) { return escapeHTML(x.options[i]); }).join(", ") : "No answer";
  }
  function results(q, t) {
    const answers = showsAnswers(q), pct = Math.round(t.score / t.total * 100);
    return '<div class="mark-result"><strong>' + t.score + " / " + t.total + "</strong><div><b>" + pct + "%</b><p>" + (preview ? "Preview only. Nothing was saved." : q.assessment ? "Your best attempt is in Assessments." : "Practice quiz. This doesn't change your mark.") + "</p></div></div>" +
      (answers ? "" : '<p class="alert alert--info">Right answers show once you\'ve used all your attempts.</p>') +
      '<ol class="q-list">' + t.questions.map(function (x, i) {
        const ok = isRight(x, t.answers[x.id]);
        return '<li class="panel"><div class="q-head"><h2>' + (i + 1) + ". " + escapeHTML(x.text) + "</h2>" + badge(ok ? "Right, " + plural(x.points, "point") : "Wrong, 0 of " + x.points, ok ? "success" : "danger") + "</div><p>Your answer: <strong>" + given(x, t.answers[x.id]) + "</strong></p>" +
          (answers ? (ok ? "" : "<p>Right answer: <strong>" + (x.kind === "text" ? escapeHTML(x.accept[0]) : given(x, x.correct)) + "</strong></p>") + (x.why ? '<p class="hint">' + escapeHTML(x.why) + "</p>" : "") : "") + "</li>";
      }).join("") + '</ol><p class="row-actions"><button type="button" class="btn" id="back">' + (preview ? "Preview again" : "Back to quiz") + '</button><a class="btn btn--ghost" href="' + (preview ? "quizzes.html?id=" + id + '">Edit quiz' : 'quizzes.html">All quizzes') + "</a></p>";
  }

  /* ---------- During ---------- */
  function question(x, i, answer) {
    const points = ' <span class="hint">' + plural(x.points, "point") + "</span>";
    if (x.kind === "text") return '<li class="panel"><div class="field"><label for="a-' + x.id + '">' + (i + 1) + ". " + escapeHTML(x.text) + points + '</label><input id="a-' + x.id + '" type="text" maxlength="200" autocomplete="off" data-q="' + x.id + '" value="' + escapeHTML(answer || "") + '"></div></li>';
    return '<li class="panel"><fieldset><legend>' + (i + 1) + ". " + escapeHTML(x.text) + points + "</legend>" + (x.kind === "many" ? '<p class="hint">Choose every right answer.</p>' : "") + x.options.map(function (o, n) {
      const key = "a-" + x.id + "-" + n;
      return '<div class="choice choice--card"><input type="' + (x.kind === "many" ? "checkbox" : "radio") + '" id="' + key + '" name="a-' + x.id + '" data-q="' + x.id + '" value="' + n + '"' + ((answer || []).indexOf(n) !== -1 ? " checked" : "") + '><label for="' + key + '">' + escapeHTML(o) + "</label></div>";
    }).join("") + "</fieldset></li>";
  }
  function answered(r) { return r.questions.filter(function (x) { return r.answers[x.id] && r.answers[x.id].length; }).length; }
  function paper(r) {
    return (preview ? '<p class="alert alert--info">Preview. Nothing is saved.</p>' : "") +
      '<form id="quiz-form" novalidate><div class="quiz-bar"><span id="q-done"></span>' + (r.ends ? '<span class="quiz-time">' + icon("clock") + '<span class="visually-hidden">Time left: </span><b id="q-time"></b></span>' : "") + "</div>" +
      '<ol class="q-list">' + r.questions.map(function (x, i) { return question(x, i, r.answers[x.id]); }).join("") + '</ol><button type="submit" class="btn">Submit answers</button></form>';
  }
  function progress() { const r = run(), el = document.getElementById("q-done"); if (r && el) el.textContent = answered(r) + " of " + r.questions.length + " answered"; }
  function tick() {
    const r = run(), el = document.getElementById("q-time");
    if (!r || !el) return;
    const left = Math.max(0, Math.ceil((r.ends - Date.now()) / 1000));
    el.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
    el.parentNode.classList.toggle("is-low", left <= 60);
    if (left <= 60 && left > 0 && !warned) { warned = true; toast("Less than a minute left. Your answers are saved."); }
    if (!left) finish("Time's up. Your answers were submitted.");
  }
  function finish(message) {
    const q = quiz(), r = run();
    clearInterval(timer);
    if (!q || !r) { toast("This attempt is already finished.", "error"); draw(true); return; }
    result = preview ? { score: r.questions.reduce(function (n, x) { return n + (isRight(x, r.answers[x.id]) ? x.points : 0); }, 0), total: quizPoints(r.questions), answers: r.answers, questions: r.questions } : finishQuiz(q, r);
    trial = null;
    toast(message, "success");
    draw(true);
    window.scrollTo(0, 0);
  }

  function html() {
    const q = quiz();
    if (!q) return emptyState("This quiz isn't available", preview ? "It may have been deleted." : "Your teacher may have hidden or deleted it.", '<a class="btn" href="quizzes.html">All quizzes</a>');
    return result ? results(q, result) : run() ? paper(run()) : intro(q);
  }
  function after() {
    const q = quiz(), r = run();
    document.getElementById("dash-title").textContent = q ? q.title : "Quiz";
    document.getElementById("dash-sub").textContent = q ? findCourse(q.course).code + " " + findCourse(q.course).title : "";
    if (q) document.title = Brand.title(q.title);
    clearInterval(timer);
    if (!r || result || !q) return;
    progress();
    if (r.ends) { timer = setInterval(tick, 1000); setTimeout(tick, 0); }
  }

  root.addEventListener("click", function (e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "start") {
      const q = quiz();
      const stop = !q || (preview ? "" : quizBlocked(q));
      if (stop) { draw(true); return; }
      /* The attempt keeps its own copy of the questions, so later edits don't change it */
      const r = run() || { ends: q.minutes ? Date.now() + q.minutes * 60000 : 0, questions: q.questions, answers: {} };
      warned = false;
      if (preview) trial = r; else setEntry("quizRuns", id, r);
      draw(true);
      window.scrollTo(0, 0);
    }
    if (b.id === "back") { result = null; draw(true); }
    if (b.hasAttribute("data-review")) { result = Quizzes.attempts(id)[+b.getAttribute("data-review")]; draw(true); window.scrollTo(0, 0); }
  });
  root.addEventListener("input", function (e) {
    const key = e.target.getAttribute("data-q"), r = run();
    if (!key || !r) return;
    r.answers[key] = e.target.type === "text" ? e.target.value.trim() : Array.prototype.map.call(root.querySelectorAll('[data-q="' + key + '"]:checked'), function (i) { return +i.value; });
    if (!preview) setEntry("quizRuns", id, r);
    progress();
  });
  root.addEventListener("submit", function (e) {
    e.preventDefault();
    const r = run(), left = r ? r.questions.length - answered(r) : 0;
    if (!left) { finish("Answers submitted."); return; }
    confirmAction({ title: "Submit with " + plural(left, "question") + " unanswered?", body: "You can't change your answers after you submit.", cancel: "Keep working", action: "Submit anyway", onConfirm: function () { if (run()) finish("Answers submitted."); } });
  });

  const draw = startDashboard({ quiz: { html: html, after: after } });
});
