/* eduEnroll – course page. On the website it describes the course; in the student
   dashboard it is also where you add it, follow lessons and read announcements. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const root = document.getElementById("course-root");
  const id = new URLSearchParams(location.search).get("id");
  const c = findCourse(id);

  /* Drafts are only for the people working on them, and for students already in the course */
  const who = IN_DASH && Session.user() ? Session.user().role : "";
  if (!c || (!isListed(c) && who !== "teacher" && !(who === "student" && Enrolments.has(id)))) {
    root.innerHTML = '<section class="page-banner"><div class="container"><h1>Course not found</h1>' +
      '<p>That course doesn\'t exist or has been removed.</p></div></section>' +
      '<div class="container section"><a class="btn" href="courses.html">Back to the catalogue</a></div>';
    return;
  }

  document.title = Brand.title(c.code + " " + c.title);
  const user = Session.user();
  const preview = IN_DASH && !!user && user.role === "teacher"; /* a teacher checking what students see */

  function enrolment() {
    if (preview) return { id: c.id, term: teachingTerm(c).id, status: "Enrolled", completed: [] };
    return IN_DASH ? enrolmentOf(c.id) : null;
  }

  /* The curriculum, as on Udemy: chapters with their lessons, lengths and free previews.
     Enrolled students see what they've done and open lessons in the course player. */
  function minutesOf(x) { if (x.type === "video") return videoSeconds(x) / 60; const n = RichText.minutes(x.text, x.rich); return n.words > 60 ? n.minutes : 0; }
  function duration(min) { const m = Math.round(min); return m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : "") : m ? m + " min" : ""; }
  function weekList() {
    const enr = enrolment(), weeks = visibleContent(c);
    const unlocked = !!enr && !isWaiting(enr), mine = enr ? progressOf(enr) : { done: [], next: null };
    const later = contentOf(c).map(function (w, i) { return Object.assign({ number: i + 1 }, w); }).filter(function (w) { return w.visible && w.from && w.from > todayISO(); });
    if (!weeks.length) return '<p class="text-muted">Your teacher hasn\'t opened any chapters yet.</p>';
    const current = mine.next || weeks[0]; /* open the chapter you're up to */
    const files = weeks.reduce(function (n, w) { return n + w.items.reduce(function (k, x) { return k + (x.files ? x.files.length : 0); }, 0); }, 0), lessons = weeks.reduce(function (n, w) { return n + w.items.length; }, 0), total = weeks.reduce(function (s, w) { return s + w.items.reduce(function (t, x) { return t + minutesOf(x); }, 0); }, 0), free = weeks.reduce(function (n, w) { return n + w.items.filter(function (x) { return x.free; }).length; }, 0);
    const head = '<div class="curri-head"><p class="hint">' + plural(weeks.length, "chapter") + " · " + plural(lessons, "lesson") + (total ? " · " + duration(total) + " in all" : "") + (files ? " · " + plural(files, "downloadable resource") : "") + (free && !unlocked ? " · " + plural(free, "free preview") : "") + '</p><button type="button" class="btn btn--sm btn--quiet" data-fold-all>Expand all</button></div>';
    return head + weeks.map(function (w) {
      const done = mine.done.indexOf(w.id) !== -1, lock = unlocked && !preview ? Learning.lock(c, w, enr) : "", open = unlocked && !lock;
      const count = w.items.filter(function (x) { return Learning.isDone(enr, x.id); }).length, min = w.items.reduce(function (t, x) { return t + minutesOf(x); }, 0);
      const items = w.items.map(function (x) {
        const t = CONTENT_TYPES[x.type], len = lessonLength(x), ok = open && Learning.isDone(enr, x.id);
        const name = "<span>" + escapeHTML(x.title) + "<small>" + t.label + (len ? " · " + len : "") + (x.files && x.files.length ? " · " + plural(x.files.length, "resource") : "") + "</small></span>";
        if (open) return '<a class="activity' + (ok ? " is-done" : "") + '" href="learn.html?id=' + c.id + "&amp;item=" + x.id + '">' + icon(ok ? "check" : t.icon) + name + (ok ? '<span class="visually-hidden">, done</span>' : "") + "</a>";
        if (x.free) return '<button type="button" class="activity activity--free" data-preview="' + x.id + '">' + icon(t.icon) + name + '<span class="badge badge--success">Preview</span></button>';
        return '<div class="activity is-closed">' + icon(t.icon) + name + icon("lock") + "</div>";
      }).join("") + Quizzes.all().filter(function (q) { return q.course === c.id && q.week === w.id && q.visible; }).map(function (q) {
        const name = "<span>" + escapeHTML(q.title) + "<small>Quiz" + (q.assessment ? " · counts toward your mark" : "") + "</small></span>";
        return open ? '<a class="activity" href="quiz.html?id=' + q.id + '">' + icon("quiz") + name + "</a>" : '<div class="activity is-closed">' + icon("quiz") + name + icon("lock") + "</div>";
      }).join("");
      const toggle = preview || lock ? "" : enr && enr.status === "Enrolled"
        ? (w.items.length ? "" : '<div class="choice"><input type="checkbox" id="wk-' + w.id + '" data-chapter="' + w.id + '"' + (done ? " checked" : "") + '><label for="wk-' + w.id + '">Mark chapter ' + w.number + " as complete</label></div>")
        : unlocked ? "" : '<p class="locked">' + icon("lock") + (enr ? "Lessons unlock once your registration is approved." : (IN_DASH ? "Register" : "Log in and register") + " to unlock this chapter.") + "</p>";
      const side = lock ? icon("lock") + escapeHTML(lock) : (unlocked && w.items.length ? count + " / " + w.items.length : plural(w.items.length, "lesson")) + (min ? " · " + duration(min) : "");
      return "<details" + (w.id === current.id ? " open" : "") + '><summary><span class="curri-title">Chapter ' + w.number + ": " + escapeHTML(w.title) + (done ? ' <span class="badge badge--success">Done</span>' : "") + '</span><small class="curri-side">' + side + "</small></summary>" +
        '<div class="acc-body">' + (w.about ? "<p>" + escapeHTML(w.about) + "</p>" : "") + (lock ? '<p class="locked">' + icon("lock") + "Your teacher opens chapters in order. " + escapeHTML(lock) + ".</p>" : "") + (items || '<p class="text-muted">Nothing here yet.</p>') + toggle + "</div></details>";
    }).join("") + later.map(function (w) {
      return '<details class="is-later"><summary><span class="curri-title">Chapter ' + w.number + ": " + escapeHTML(w.title) + '</span><small class="curri-side">' + icon("lock") + "Opens " + formatDate(w.from, { day: "numeric", month: "short" }) + '</small></summary><div class="acc-body"><p class="text-muted">' + (w.about ? escapeHTML(w.about) : "This chapter opens on " + formatDate(w.from) + ".") + "</p></div></details>";
    }).join("");
  }

  function assessments() {
    const enr = enrolment();
    return '<div class="table-wrap"><table><caption>Assessment plan</caption><thead><tr><th scope="col">Task</th><th scope="col">Type</th><th scope="col">Due</th><th scope="col">Weight</th></tr></thead><tbody>' +
      ASSESSMENT_PLANS[c.id].map(function (a) { return "<tr><td>" + escapeHTML(a[0]) + "</td><td>" + a[1] + "</td><td>Week " + a[2] + "</td><td>" + a[3] + "%</td></tr>"; }).join("") +
      "</tbody></table></div>" + (enr && !preview && enr.status === "Enrolled" ? '<p><a class="btn btn--ghost" href="assessments.html?course=' + c.id + '">Submit work and see marks</a></p>' : "");
  }

  function announcements() {
    const list = announcementsFor(function (id) { return id === c.id; });
    if (!list.length) return '<p class="text-muted">No announcements yet. Teachers post news here during the term.</p>';
    return announcementList(list);
  }

  function enrolBox() {
    const status = courseStatus(c, !IN_DASH);
    const enr = enrolment();
    const problems = enr || !IN_DASH ? [] : checkRules(c, Cart.ids().filter(function (x) { return x !== c.id; }));
    let action;
    if (preview) {
      action = '<p class="mb-0"><strong>Student view</strong><br>Hidden chapters and drafts are left out.</p><a class="btn" href="learn.html?id=' + c.id + '">' + icon("play") + 'Try the course player</a><a class="btn btn--ghost" href="content.html?course=' + c.id + '">Open the editor</a>';
    } else if (enr) {
      const prog = progressOf(enr), pct = prog.percent, at = enr.status === "Enrolled" && (Learning.last(c) || prog.nextItem);
      const msg = { "Enrolled": "You're enrolled", "Pending approval": "Request sent – awaiting approval", "Waitlisted": "You're on the waitlist", "Completed": "Completed with " + enr.mark + "%" }[enr.status];
      const when = findTerm(enr.term).name;
      action = '<p class="mb-0"><strong>' + msg + "</strong><br>" + when + "</p>" +
        '<div class="progress" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span style="width:' + pct + '%"></span></div>' +
        '<p class="hint mb-0">' + (prog.total ? prog.lessons + " of " + plural(prog.total, "lesson") + " done, " : "") + pct + "% complete</p>" +
        (at ? '<a class="btn" href="learn.html?id=' + c.id + '">' + icon("play") + (prog.lessons ? "Resume learning" : "Start learning") + '</a><p class="hint mb-0">' + (Learning.last(c) ? "You were on: " : prog.lessons ? "Up next: " : "First: ") + escapeHTML(at.title) + "</p>" : '<a class="btn btn--ghost" href="student.html">Back to my learning</a>');
    } else if (status.key === "closed") {
      action = '<button class="btn" type="button" disabled>' + (c.fee === null ? "Opening soon" : "Registration closed") + "</button>";
    } else if (!IN_DASH) {
      action = user && user.role !== "student" ? '<p class="mb-0">Log in with a student account to register.</p>'
        : '<a class="btn" href="dashboard/course.html?id=' + c.id + '">' + (user ? "Open in my dashboard" : "Log in to register") + "</a>";
    } else {
      const inCart = Cart.has(c.id);
      action = '<button class="btn' + (inCart ? " btn--picked" : "") + '" type="button" data-cart="' + c.id + '" aria-pressed="' + inCart + '">' +
        (inCart ? icon("check") + "Added (select to remove)" : status.key === "full" ? "Join the waitlist" : "Add this course") + "</button>";
    }
    const left = c.capacity - c.enrolled;
    return '<img src="' + courseArt(c) + '" alt="" width="640" height="360">' +
      '<div class="inner"><div class="enrol-top"><span class="price">' + money(c.fee) + "</span>" +
      '<span class="badge badge--' + status.tone + '">' + (status.key === "full" ? "Full" : status.label) + "</span></div>" +
      (problems.length && status.key !== "closed" ? '<div class="alert alert--error mb-0"><strong>Check before registering</strong><ul>' + problems.map(function (p) { return "<li>" + escapeHTML(p) + "</li>"; }).join("") + "</ul></div>" : "") +
      action +
      '<dl class="facts"><dt>Class</dt><dd>' + classTime(c, enr ? enr.term : TERM.id) + " (Sydney)</dd>" +
      "<dt>Where</dt><dd>" + escapeHTML(placeOf(c, enr ? enr.term : TERM.id)) + "</dd>" +
      "<dt>Starts</dt><dd>" + formatDate(findTerm(enr ? enr.term : TERM.id).starts) + "</dd>" +
      "<dt>Length</dt><dd>" + plural(c.weeks, "week") + ", " + c.credits + " credit points</dd>" +
      (enr || c.fee === null ? "" : "<dt>Seats</dt><dd>" + (left > 0 ? left + " of " + c.capacity + " left" : "Waitlist only") + "</dd>" +
      "<dt>Register by</dt><dd>" + formatDate(c.closes) + "</dd>") + "</dl></div>";
  }

  function ratingLine() { const r = Reviews.summary(c.id); return r.count ? '<a class="rating-link" href="#reviews">' + starsHTML(r.average, "Rated " + r.average.toFixed(1) + " out of 5") + "<b>" + r.average.toFixed(1) + "</b> (" + plural(r.count, "review") + ")</a>" : "New course"; }
  const me = !IN_DASH || !user ? "" : preview ? (USER.leads.indexOf(c.id) !== -1 ? "teacher" : "") : user.role === "student" ? "student" : "";

  const prereqText = c.prereq.length
    ? c.prereq.map(function (p) { const pc = findCourse(p); return '<a href="course.html?id=' + pc.id + '">' + pc.code + " " + escapeHTML(pc.title) + "</a>"; }).join(", ")
    : "None. Open to everyone.";

  root.innerHTML =
    '<section class="page-banner course-banner ' + catClass(c) + '"><div class="container">' +
    '<nav class="breadcrumb" aria-label="Breadcrumb"><ol>' + (preview ? '<li><a href="content.html?course=' + c.id + '">' + c.code + "</a></li>" : enrolment() ? '<li><a href="student.html">My learning</a></li>' : IN_DASH ? '<li><a href="courses.html">Find courses</a></li>' : '<li><a href="index.html">Home</a></li><li><a href="courses.html">Courses</a></li>') + '<li aria-current="page">' + (preview ? "Student view" : c.code) + "</li></ol></nav>" +
    '<img class="course-banner-art" src="' + courseArt(c) + '" alt="" width="640" height="360">' +
    '<h1>' + escapeHTML(c.title) + "</h1><p>" + escapeHTML(c.summary) + "</p>" +
    '<ul class="meta-list"><li>' + c.category + "</li><li>" + c.level + "</li><li>" + c.mode + "</li><li>" + ratingLine() + "</li><li>Taught by " + c.teacher + "</li></ul>" +
    "</div></section>" +
    '<section class="section section--first ' + catClass(c) + '"><div class="container detail-layout">' +
    '<aside class="enrol-box" id="enrol-box" aria-label="Registration">' + enrolBox() + '</aside><div class="tabs">' +
    '<div role="tablist" aria-label="Course sections">' +
    '<button role="tab" id="t-over" aria-controls="p-over" aria-selected="true">Overview</button>' +
    '<button role="tab" id="t-content" aria-controls="p-content" aria-selected="false" tabindex="-1">Course content</button>' +
    '<button role="tab" id="t-assess" aria-controls="p-assess" aria-selected="false" tabindex="-1">Assessments</button>' +
    '<button role="tab" id="t-rev" aria-controls="p-rev" aria-selected="false" tabindex="-1">Reviews</button>' +
    (IN_DASH ? '<button role="tab" id="t-news" aria-controls="p-news" aria-selected="false" tabindex="-1">Announcements</button>' : "") +
    "</div>" +
    '<div role="tabpanel" id="p-over" aria-labelledby="t-over" tabindex="0">' +
    "<h2>What you'll learn</h2><ul class=\"outcomes\">" + c.outcomes.map(function (o) { return "<li>" + escapeHTML(o) + "</li>"; }).join("") + "</ul>" +
    "<h3>Prerequisites</h3><p>" + prereqText + "</p>" +
    '<h3>Your teacher</h3><div class="teacher"><span class="avatar" aria-hidden="true">' + initials(c.teacher) + "</span><div><strong>" + c.teacher + "</strong><br><span class=\"text-muted\">" + c.category + " teacher</span></div></div>" +
    "</div>" +
    '<div role="tabpanel" id="p-content" aria-labelledby="t-content" tabindex="0" hidden><h2>Chapters</h2><div class="accordion" id="weeks">' + weekList() + "</div></div>" +
    '<div role="tabpanel" id="p-assess" aria-labelledby="t-assess" tabindex="0" hidden><h2>How you\'ll be assessed</h2>' + assessments() + "</div>" +
    '<div role="tabpanel" id="p-rev" aria-labelledby="t-rev" tabindex="0" hidden><h2 id="reviews">What students say</h2>' + ReviewsUI.html(c, { me: me }) + "</div>" +
    (IN_DASH ? '<div role="tabpanel" id="p-news" aria-labelledby="t-news" tabindex="0" hidden><h2>Announcements</h2>' + announcements() + "</div>" : "") +
    "</div></div></section>";

  stackTables(root);
  initTabs(root.querySelector(".tabs"));
  const mine = enrolment();
  if (mine && mine.status === "Enrolled") document.getElementById("t-content").click();
  function openReviews() { if (location.hash === "#reviews") { document.getElementById("t-rev").click(); document.getElementById("reviews").scrollIntoView(); } }
  openReviews();
  window.addEventListener("hashchange", openReviews);
  ReviewsUI.bind(root, c, { me: me }, function () { root.querySelector(".meta-list li:nth-child(4)").innerHTML = ratingLine(); });

  const box = document.getElementById("enrol-box");
  bindCartButtons(box, function () { box.innerHTML = enrolBox(); });

  /* Free previews for anyone, and Expand all */
  document.getElementById("weeks").addEventListener("click", function (e) {
    const all = e.target.closest("[data-fold-all]");
    if (all) { const list = root.querySelectorAll("#weeks details"), shut = Array.prototype.some.call(list, function (d) { return !d.open; }); list.forEach(function (d) { d.open = shut; }); all.textContent = shut ? "Collapse all" : "Expand all"; return; }
    const b = e.target.closest("[data-preview]");
    if (!b) return;
    const f = visibleContent(c).reduce(function (list, w) { return list.concat(w.items.map(function (x) { return { x: x, w: w }; })); }, []).find(function (a) { return a.x.id === b.getAttribute("data-preview"); });
    if (!f || !f.x.free) { toast("This preview isn't available any more.", "error"); return; }
    openLesson(f.x, "Free preview from chapter " + f.w.number, null);
  });
  /* From a notification about a lesson: open it in the course player */
  const wanted = new URLSearchParams(location.search).get("item");
  if (wanted && mine && !isWaiting(mine)) location.replace("learn.html?id=" + c.id + "&item=" + encodeURIComponent(wanted));

  /* Progress tracking for enrolled learners */
  document.getElementById("weeks").addEventListener("change", function (e) {
    const wk = e.target.getAttribute("data-chapter");
    if (wk === null) return;
    const list = Enrolments.all();
    const enr = list.find(function (x) { return x.id === c.id; });
    enr.completed = progressOf(enr).done.filter(function (x) { return x !== wk; }).concat(e.target.checked ? wk : []);
    Enrolments.save(list);
    box.innerHTML = enrolBox();
    toast("Progress saved.", "success");
  });
});
