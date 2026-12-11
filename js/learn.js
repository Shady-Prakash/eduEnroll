/* eduEnroll – the course player (learn.html?id=…&item=…)
   Opening a course swaps the dashboard menu for the course itself, like Udemy: a Back link to where you
   came from, then the numbered chapters with their lessons, quizzes and downloadable resources.
   The lesson fills the rest, with Overview, Notebook and Reviews tabs under it.
   Videos remember where you stopped and tick themselves off once watched; other lessons
   are ticked by hand. A teacher sees the same page as a preview, and nothing is saved.
   Moodle-style rules come from the teacher: opening dates, and chapters that open in order. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");
  const params = new URLSearchParams(location.search), c = findCourse(params.get("id"));
  const preview = ROLE === "teacher";
  const WATCHED = 0.9; /* a video counts as watched at 90% */
  let itemId = params.get("item") || "", player = null, timer = 0, upNext = 0, fresh = {}, previewDone = [], query = "", tab = "over";
  let wide = Store.get("playerSide", "shown") === "hidden"; /* contents folded to a rail, so the lesson gets the room */
  let side = null; /* the course contents, in the dashboard's sidebar */

  function enrolment() {
    if (preview) return { id: c.id, status: "Enrolled", completed: [], lessons: previewDone };
    return enrolmentOf(c.id);
  }
  /* Teachers preview with every open chapter unlocked */
  function lockOf(w) { return preview ? "" : Learning.lock(c, w, enrolment()); }
  function setDone(id, on) {
    if (preview) { previewDone = previewDone.filter(function (x) { return x !== id; }).concat(on ? id : []); return; }
    Learning.setDone(c.id, id, on);
  }

  /* ---------- Can this person be here? ---------- */
  function blocked() {
    if (!c || (preview && USER.leads.indexOf(c.id) === -1)) return emptyState("Course not found", "It may have been removed.", '<a class="btn" href="' + NAV[ROLE][0].href + '">Back to home</a>');
    const e = enrolment();
    if (!e) return emptyState("You're not in " + escapeHTML(c.code) + " yet", "Register for the course to start its lessons. Free previews are on the course page.", '<a class="btn" href="course.html?id=' + c.id + '">Open the course page</a>');
    if (e.status !== "Enrolled" && e.status !== "Completed") return emptyState("Lessons open once you're approved", "Your request for " + escapeHTML(c.code) + " is " + enrolLabel(e.status).toLowerCase() + ". You'll get a notification when it's decided.", '<a class="btn" href="course.html?id=' + c.id + '">Open the course page</a>');
    if (!visibleContent(c).some(function (w) { return w.items.length; })) return emptyState("No lessons yet", preview ? "Publish a lesson in Content, and it appears here." : "Your teacher hasn't published any lessons. You'll get a notification when they do.", preview ? '<a class="btn" href="content.html?course=' + c.id + '">Open Content</a>' : '<a class="btn" href="course.html?id=' + c.id + '">Open the course page</a>');
    return "";
  }

  /* ---------- What's in the course ---------- */
  function chapters() { return visibleContent(c); }
  function flat() { return chapters().reduce(function (a, w) { return a.concat(w.items.map(function (x) { return { w: w, x: x }; })); }, []); }
  function find(id) { return flat().find(function (a) { return a.x.id === id; }) || null; }
  function minutesOf(x) { if (x.type === "video") return videoSeconds(x) / 60; const n = RichText.minutes(x.text, x.rich); return n.words > 60 ? n.minutes : 0; }
  function duration(min) { const m = Math.round(min); return m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : "") : m ? m + " min" : ""; }
  function upcoming() { return contentOf(c).map(function (w, i) { return Object.assign({ number: i + 1 }, w); }).filter(function (w) { return w.visible && w.from && w.from > todayISO(); }); }
  /* Where to start: the address, then where you left off, then the next lesson to do */
  function startAt() {
    const e = enrolment(), p = progressOf(e), last = !preview && Learning.last(c), all = flat();
    if (itemId && find(itemId)) return itemId;
    if (last && !lockOf(find(last.id).w)) return last.id;
    return (p.nextItem || (all[0] && all[0].x)).id;
  }

  /* ---------- Contents (the sidebar) ---------- */
  function has(text) { return String(text).toLowerCase().indexOf(query) !== -1; }
  function sideList() {
    const e = enrolment();
    let hits = 0;
    const list = chapters().map(function (w) {
      const lock = lockOf(w), done = w.items.filter(function (x) { return Learning.isDone(e, x.id); }).length, min = w.items.reduce(function (s, x) { return s + minutesOf(x); }, 0);
      const quizzes = lock ? [] : Quizzes.all().filter(function (q) { return q.course === c.id && q.week === w.id && quizShown(q) && (!query || has(q.title) || has(w.title)); });
      const items = w.items.filter(function (x) { return !query || has(x.title) || has(w.title); });
      hits += items.length + quizzes.length;
      if (query && !items.length && !quizzes.length) return "";
      const open = query ? true : fresh[w.id] !== undefined ? fresh[w.id] : !!find(itemId) && find(itemId).w.id === w.id;
      return '<li class="pl-chapter' + (lock ? " is-locked" : "") + (done === w.items.length && w.items.length ? " is-done" : "") + '"><h3><button type="button" class="pl-chap" data-chapter="' + w.id + '" aria-expanded="' + open + '" aria-controls="pc-' + w.id + '">' +
        "<span><b>" + w.number + ". " + escapeHTML(w.title) + "</b><small>" + (lock ? icon("lock") + escapeHTML(lock) : (w.items.length ? done + " of " + w.items.length + " done" : "No lessons") + (min ? " · " + duration(min) : "")) + "</small></span>" + icon("right") + "</button></h3>" +
        '<ol class="pl-lessons" id="pc-' + w.id + '"' + (open ? "" : " hidden") + ">" + items.map(function (x) {
          const t = CONTENT_TYPES[x.type], ok = Learning.isDone(e, x.id), len = lessonLength(x), here = x.id === itemId;
          return '<li class="' + (here ? "is-current" : "") + (ok ? " is-done" : "") + '"><input type="checkbox" class="pl-tick" data-tick="' + x.id + '"' + (ok ? " checked" : "") + (lock ? " disabled" : "") + ' aria-label="Done: ' + escapeHTML(x.title) + '">' +
            (lock ? '<span class="pl-item">' : '<a class="pl-item" href="learn.html?id=' + c.id + "&amp;item=" + x.id + '" data-item="' + x.id + '"' + (here ? ' aria-current="page"' : "") + ">") + "<span>" + escapeHTML(x.title) + "<small>" + icon(here ? "play" : t.icon) + (here ? "Now playing" : t.label) + (len ? " · " + len : "") + "</small></span>" + (lock ? "</span>" : "</a>") +
            (!lock && filesOf(x).length ? '<details class="pl-res-menu"><summary>' + icon("file") + "Resources (" + filesOf(x).length + ')</summary><ul class="res-list res-list--menu">' + filesOf(x).map(function (f) { return Files.row(f); }).join("") + "</ul></details>" : "") + "</li>";
        }).join("") + quizzes.map(function (q) {
          const best = Quizzes.best(q.id);
          return '<li class="' + (best ? "is-done" : "") + '"><span class="pl-tick pl-tick--quiz" aria-hidden="true">' + (best ? icon("check") : "") + '</span><a class="pl-item" href="quiz.html?id=' + q.id + '"><span>' + escapeHTML(q.title) + "<small>" + icon("quiz") + "Quiz" + (best ? " · best " + Math.round(best.score / best.total * 100) + "%" : q.assessment ? " · counts toward your mark" : "") + "</small></span></a></li>";
        }).join("") + "</ol></li>";
    }).join("") + (query ? "" : upcoming().map(function (w) {
      return '<li class="pl-chapter is-locked"><h3><span class="pl-chap"><span><b>' + w.number + ". " + escapeHTML(w.title) + "</b><small>" + icon("lock") + "Opens " + formatDate(w.from, { weekday: "short", day: "numeric", month: "short" }) + "</small></span></span></h3></li>";
    }).join(""));
    return [list || '<li class="pl-none hint">Nothing matches “' + escapeHTML(query) + '”. Try a shorter word.</li>', hits];
  }
  function filesOf(x) { return x.files || []; }
  function fileById(id) { let hit = null; flat().forEach(function (a) { filesOf(a.x).forEach(function (f) { if (f.id === id) hit = f; }); }); return hit; }
  /* Where Back goes: the dashboard page you came from, or your home page */
  function backTo() {
    let ref = null;
    try { ref = document.referrer ? new URL(document.referrer) : null; } catch (e) { ref = null; }
    const file = ref && ref.origin === location.origin && /\/dashboard\/[a-z]+\.html$/.test(ref.pathname) ? ref.pathname.split("/").pop() : "";
    if (file && file !== "learn.html") {
      const n = NAV[ROLE].find(function (i) { return i.href === file; });
      return { href: file + ref.search, label: n ? n.label : file === "course.html" ? "Course page" : file === "content.html" ? "Content" : "Dashboard" };
    }
    return preview ? { href: "content.html?course=" + c.id, label: "Content" } : { href: NAV[ROLE][0].href, label: NAV[ROLE][0].label };
  }
  function sideHead() {
    return '<div class="pl-side-head"><div class="pl-side-top"><p class="pl-kicker">' + escapeHTML(c.code) + ' · Course contents</p><button type="button" class="icon-btn pl-hide" data-do="side" aria-label="Fold the contents away" title="Fold the contents away">' + icon("left") + "</button></div><h2 id=\"pl-side-title\" class=\"visually-hidden\">Contents</h2>" +
      '<div id="pl-side-prog"></div><div class="pl-search">' + icon("search") + '<label class="visually-hidden" for="pl-q">Search this course</label><input id="pl-q" type="search" placeholder="Search this course" autocomplete="off"></div><p class="hint pl-q-count" id="pl-q-count" role="status"></p></div>';
  }
  function sideProgress() {
    const p = progressOf(enrolment()), total = flat().reduce(function (s, a) { return s + minutesOf(a.x); }, 0);
    return '<p class="pl-course-name">' + escapeHTML(c.title) + '</p><div class="progress" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p.percent + '"><span style="width:' + p.percent + '%"></span></div>' +
      '<p class="hint">' + p.lessons + " of " + plural(p.total, "lesson") + " done · " + p.percent + "%" + (total ? " · " + duration(total) + " in all" : "") + "</p>";
  }

  /* ---------- Top: course and progress ---------- */
  function top() {
    const p = progressOf(enrolment());
    return '<div class="pl-top"><a class="pl-back" href="course.html?id=' + c.id + '" title="Open the course page"><span><small>' + escapeHTML(c.code) + "</small>" + escapeHTML(c.title) + "</span></a>" +
      (preview ? badge("Student view: nothing is saved", "info") : "") + '<button type="button" class="btn btn--sm btn--ghost pl-jump" data-do="contents" aria-controls="site-nav">' + icon("list") + "Contents</button>" +
      '<button type="button" class="btn btn--sm btn--ghost pl-toggle" data-do="side" aria-controls="pl-side" aria-expanded="' + !wide + '">' + icon("panel") + (wide ? "Show contents" : "Hide contents") + "</button>" +
      '<div class="pl-progress"><span class="ring" style="--p:' + p.percent + '" aria-hidden="true"><b>' + p.percent + '%</b></span><span><b>' + p.lessons + " of " + plural(p.total, "lesson") + '</b><small>done</small></span></div></div>' +
      (p.total && p.lessons === p.total && !preview ? '<div class="notices">' + notice("award", "You've finished every lesson", "Well done. Your marks and any work still due are in Assessments.", '<a class="btn btn--sm" href="assessments.html?course=' + c.id + '">Open assessments</a>', "ok") + "</div>" : "");
  }

  /* ---------- The lesson ---------- */
  function stage(a) {
    const x = a.x, e = enrolment(), lock = lockOf(a.w), t = CONTENT_TYPES[x.type], len = lessonLength(x), ok = Learning.isDone(e, x.id);
    const all = flat(), i = all.findIndex(function (y) { return y.x.id === x.id; }), prev = all[i - 1], next = all[i + 1];
    if (lock) {
      const go = progressOf(e).nextItem;
      return '<div class="pl-media pl-media--locked">' + icon("lock") + "<h2>" + escapeHTML(lock) + '</h2><p>Your teacher opens these chapters in order.</p>' + (go ? '<a class="btn" href="learn.html?id=' + c.id + "&amp;item=" + go.id + '" data-item="' + go.id + '">Go to “' + escapeHTML(go.title) + "”</a>" : "") + "</div>";
    }
    const play = x.type === "video" && Video.can(x.url) === "watch";
    const doneBtn = '<button type="button" class="btn btn--ghost pl-done" data-do="done" aria-pressed="' + ok + '">' + icon("check") + (ok ? "Completed" : "Mark as complete") + "</button>";
    const nextBtn = next ? '<button type="button" class="btn" data-do="next">' + (ok ? "Next lesson" : "Complete and continue") + icon("right") + "</button>" : !ok ? '<button type="button" class="btn" data-do="done">' + icon("check") + "Complete and finish</button>" : "";
    const notes = Learning.notes(x.id);
    return (play ? '<div class="pl-media" id="pl-media"></div>' : "") +
      '<div class="pl-head"><div><p class="hint">Chapter ' + a.w.number + " · " + t.label + (len ? " · " + len : "") + (x.free ? " · Free preview" : "") + '</p><h2 id="pl-title" tabindex="-1">' + escapeHTML(x.title) + "</h2></div>" + doneBtn + "</div>" +
      (!play && x.url ? '<p><a class="btn btn--ghost" href="' + escapeHTML(x.url) + '" target="_blank" rel="noopener noreferrer">' + icon(x.type === "video" ? "play" : "globe") + (x.type === "video" ? "Watch the video" : x.type === "forum" ? "Open the forum" : "Open the link") + '<span class="visually-hidden"> (new tab)</span></a></p>' : "") +
      '<article class="lesson pl-text" aria-label="Lesson notes"></article>' +
      (filesOf(x).length ? '<section class="pl-res" aria-labelledby="pl-res-h"><h3 id="pl-res-h">' + icon("download") + "Resources for this lesson</h3><p class=\"hint\">" + plural(filesOf(x).length, "file") + ' from your teacher. They download to your device.</p><ul class="res-list">' + filesOf(x).map(function (f) { return Files.row(f); }).join("") + "</ul></section>" : "") +
      '<nav class="pl-nav" aria-label="Lessons">' + (prev ? '<button type="button" class="btn btn--quiet" data-do="prev">' + icon("left") + '<span><small>Previous</small>' + escapeHTML(prev.x.title) + "</span></button>" : "<span></span>") + nextBtn + "</nav>" +
      '<div class="tabs pl-tabs"><div role="tablist" aria-label="About this course">' + [["over", "Overview"], ["notes", "Notebook" + (notes.length ? " (" + notes.length + ")" : "")], ["rev", "Reviews" + (Reviews.summary(c.id).count ? " (" + Reviews.summary(c.id).count + ")" : "")]].map(function (t) {
        return '<button role="tab" type="button" id="pt-' + t[0] + '" aria-controls="pp-' + t[0] + '" aria-selected="' + (tab === t[0]) + '"' + (tab === t[0] ? "" : ' tabindex="-1"') + ">" + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div role="tabpanel" id="pp-over" aria-labelledby="pt-over" tabindex="0"' + (tab === "over" ? "" : " hidden") + ">" + overview(a) + "</div>" +
      '<div role="tabpanel" id="pp-rev" aria-labelledby="pt-rev" tabindex="0"' + (tab === "rev" ? "" : " hidden") + ">" + ReviewsUI.html(c, { me: preview ? "teacher" : "student" }) + "</div>" +
      '<div role="tabpanel" id="pp-notes" aria-labelledby="pt-notes" tabindex="0"' + (tab === "notes" ? "" : " hidden") + ">" +
      '<section class="pl-notes" aria-labelledby="pl-notes-title"><h3 id="pl-notes-title">My notes <span class="hint">' + (notes.length ? notes.length : "") + '</span></h3><p class="hint">Only you can see these.' + (play ? " A note remembers the moment in the video." : "") + "</p>" +
      '<form class="pl-note-form" novalidate><label class="visually-hidden" for="pl-note">New note</label><textarea id="pl-note" rows="2" maxlength="500" placeholder="' + (play ? "Write a note at this moment…" : "Write a note…") + '"></textarea><button class="btn btn--sm" type="submit">Save note</button></form>' +
      '<ul class="pl-note-list">' + notes.map(function (n) {
        return '<li><div>' + (n.t !== null && play ? '<button type="button" class="pl-time" data-seek="' + n.t + '" aria-label="Play from ' + clockOf(n.t) + '">' + icon("play") + clockOf(n.t) + "</button>" : "") + "<p>" + escapeHTML(n.text) + '</p></div><button type="button" class="icon-btn" data-note-del="' + n.id + '" aria-label="Delete note">' + icon("trash") + "</button></li>";
      }).join("") + "</ul></section></div></div>";
  }

  /* ---------- Overview tab: the course, its teacher, and the certificate ---------- */
  function overview(a) {
    const p = progressOf(enrolment()), r = Reviews.summary(c.id), total = flat().reduce(function (s, y) { return s + minutesOf(y.x); }, 0), left = p.total - p.lessons;
    return '<div class="pl-over">' + (a.w.about ? '<div class="pl-chapter-about"><p class="hint">This chapter</p><p>' + escapeHTML(a.w.about) + "</p></div>" : "") +
      "<h3>About this course</h3><p>" + escapeHTML(c.summary) + "</p>" +
      '<dl class="pl-facts"><div><dt>Level</dt><dd>' + escapeHTML(c.level) + "</dd></div><div><dt>Length</dt><dd>" + plural(c.weeks, "week") + (total ? ", " + duration(total) + " of lessons" : "") + "</dd></div><div><dt>Lessons</dt><dd>" + flat().length + " in " + plural(chapters().length, "chapter") + "</dd></div>" +
      "<div><dt>Rating</dt><dd>" + (r.count ? starsHTML(r.average, "Rated " + r.average.toFixed(1) + " out of 5") + " " + r.average.toFixed(1) + " (" + r.count + ")" : "No reviews yet") + "</dd></div></dl>" +
      (c.outcomes && c.outcomes.length ? "<h3>Skills you'll build</h3>" + '<ul class="pl-skills">' + c.outcomes.map(function (o) { return "<li>" + escapeHTML(o) + "</li>"; }).join("") + "</ul>" : "") +
      '<h3>Your teacher</h3><div class="teacher"><span class="avatar" aria-hidden="true">' + initials(c.teacher) + "</span><div><strong>" + escapeHTML(c.teacher) + '</strong><br><span class="text-muted">' + escapeHTML(c.category) + " teacher</span></div></div>" +
      '<div class="pl-cert' + (left ? "" : " is-earned") + '">' + icon("award") + "<div><strong>Certificate of completion</strong><span>" + (preview ? "Students get one when they finish every lesson." : left ? "Finish every lesson to earn it. " + plural(left, "lesson") + " to go." : "You've earned it. Print it or save it as a PDF.") + "</span></div>" +
      (!left && !preview ? '<button type="button" class="btn btn--sm" data-do="cert">' + icon("award") + "View certificate</button>" : "") + "</div></div>";
  }
  function certificate() {
    const d = openDialog("Certificate of completion", '<div class="receipt cert"><p class="cert-kicker"><span data-brand="name">' + escapeHTML(Brand.get().name) + '</span></p><p class="hint">Certificate of completion</p><p>This is to certify that</p><p class="cert-name">' + escapeHTML(USER.name) + "</p><p>has completed every lesson of</p>" + '<p class="cert-course">' + escapeHTML(c.code + " " + c.title) + '</p><p class="hint">' + plural(flat().length, "lesson") + ", taught by " + escapeHTML(c.teacher) + ". Issued " + formatDate(todayISO()) + '.</p><p class="hint">Prototype certificate: not an official record of results.</p></div><div class="modal-actions"><button type="button" class="btn btn--ghost" data-print>' + icon("download") + "Print or save as PDF</button></div>", "modal--receipt modal--cert");
    d.querySelector("[data-print]").addEventListener("click", function () { document.body.classList.add("printing-receipt"); window.print(); document.body.classList.remove("printing-receipt"); });
  }

  /* ---------- Drawing ---------- */
  function html() {
    const no = blocked();
    if (no) return no;
    itemId = startAt();
    mountSide();
    return '<div id="pl-top">' + top() + '</div><div class="player"><section class="pl-stage panel" aria-labelledby="pl-title"></section></div>';
  }
  /* ---------- The sidebar becomes the course ---------- */
  function mountSide() {
    if (side) return;
    const drawer = document.getElementById("site-nav"), nav = drawer && drawer.querySelector(".dash-nav"), back = backTo(), html = document.documentElement;
    if (!nav) return;
    side = document.createElement("nav");
    side.className = "pl-side course-side";
    side.id = "pl-side";
    side.setAttribute("aria-labelledby", "pl-side-title");
    side.innerHTML = '<a class="course-back" href="' + escapeHTML(back.href) + '" data-back>' + icon("left") + "<span><small>Back to</small>" + escapeHTML(back.label) + "</span></a>" + sideHead() + '<ol class="pl-chapters"></ol>';
    nav.hidden = true;
    nav.insertAdjacentElement("beforebegin", side);
    /* Folded: a slim rail with Back and Contents */
    const rail = document.createElement("div");
    rail.className = "course-rail";
    rail.innerHTML = '<a class="icon-btn" href="' + escapeHTML(back.href) + '" data-back aria-label="Back to ' + escapeHTML(back.label) + '" data-tip="Back to ' + escapeHTML(back.label) + '">' + icon("left") + '</a><button type="button" class="icon-btn" data-do="side" aria-label="Show contents" data-tip="Show contents">' + icon("list") + "</button>";
    side.insertAdjacentElement("afterend", rail);
    html.classList.add("course-mode");
    html.classList.toggle("nav-collapsed", wide); /* the menu's own folded state doesn't apply here */
    const toggle = document.querySelector(".dash-side .nav-toggle");
    if (toggle) toggle.lastChild.textContent = " Contents";
    /* The sidebar's fold button folds the contents instead */
    const fold = document.querySelector(".dash-collapse");
    if (fold) { const mine = fold.cloneNode(true); fold.replaceWith(mine); mine.setAttribute("aria-label", "Fold the contents away"); mine.setAttribute("data-tip", wide ? "Show contents" : "Fold the contents away"); mine.setAttribute("aria-expanded", String(!wide)); mine.addEventListener("click", function () { setSide(!wide); }); }
    [side, rail].forEach(function (el) { el.addEventListener("click", onClick); });
    side.addEventListener("input", onInput);
    side.addEventListener("change", onChange);
    bindDownloads(side, fileById);
    bindDownloads(root, fileById);
  }
  function after() {
    if (!root.querySelector(".player")) return;
    show(itemId, false);
  }
  function show(id, move) {
    stop();
    const a = find(id);
    if (!a) return;
    itemId = id;
    if (!preview && !lockOf(a.w)) Learning.keep(c.id, id);
    const box = root.querySelector(".pl-stage");
    box.innerHTML = stage(a);
    const text = box.querySelector(".pl-text");
    if (text) { RichText.show(text, a.x.text, a.x.rich); if (!text.firstChild) text.remove(); }
    const media = box.querySelector("#pl-media");
    if (media) mountVideo(media, a);
    if (box.querySelector(".pl-tabs")) initTabs(box.querySelector(".pl-tabs"));
    refreshSide();
    refreshTop();
    document.title = Brand.title(a.x.title + " | " + c.code);
    const u = "learn.html?id=" + c.id + "&item=" + id;
    if (move !== false) { try { history.pushState({ item: id }, "", u); } catch (e) { /* not from disk */ } } else { try { history.replaceState({ item: id }, "", u); } catch (e) { /* not from disk */ } }
    if (move) {
      root.querySelector(".player").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      const h = document.getElementById("pl-title"); if (h) h.focus({ preventScroll: true });
    }
  }
  function refreshSide() {
    if (!side) return;
    const list = side.querySelector(".pl-chapters"), had = side.contains(document.activeElement) && document.activeElement.getAttribute("data-tick"), top = list.scrollTop, out = sideList();
    side.querySelector("#pl-side-prog").innerHTML = sideProgress();
    list.innerHTML = out[0];
    side.querySelector("#pl-q-count").textContent = query ? plural(out[1], "match", "matches") : "";
    list.scrollTop = top;
    if (had) { const el = side.querySelector('[data-tick="' + had + '"]'); if (el) el.focus(); }
    const cur = side.querySelector(".is-current");
    if (cur && !had && !query && matchMedia("(min-width: 900px)").matches) { const r = cur.getBoundingClientRect(), b = list.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) list.scrollTop += r.top - b.top - 80; }
  }
  function refreshTop() { const t = document.getElementById("pl-top"); if (t) t.innerHTML = top(); }
  function refreshDone() {
    const a = find(itemId), ok = Learning.isDone(enrolment(), itemId), b = root.querySelector(".pl-head .pl-done");
    if (b) { b.setAttribute("aria-pressed", String(ok)); b.innerHTML = icon("check") + (ok ? "Completed" : "Mark as complete"); }
    const n = root.querySelector('.pl-nav [data-do="next"]');
    if (n) n.innerHTML = (ok ? "Next lesson" : "Complete and continue") + icon("right");
    const last = root.querySelector('.pl-nav [data-do="done"]');
    if (last && ok) last.remove();
    refreshSide(); refreshTop();
    return a;
  }

  /* ---------- Video: resume, tick off when watched, play the next one ---------- */
  function mountVideo(el, a) {
    const x = a.x, len = x.length || 0, at = preview ? 0 : Learning.position(x.id);
    let saved = 0;
    player = Video.mount(el, x.url, {
      title: x.title, start: at && (!len || at < len - 10) ? at : 0, autoplay: !!upNext,
      onTime: function (t, length) {
        if (!preview && Math.abs(t - saved) >= 5) { saved = t; Learning.keep(c.id, x.id, length && t > length - 5 ? 0 : t); }
        if (length && t / length >= WATCHED && !Learning.isDone(enrolment(), x.id)) { setDone(x.id, true); refreshDone(); toast("Lesson complete.", "success"); }
      },
      onEnd: function () { if (!preview) Learning.keep(c.id, x.id, 0); offerNext(el); }
    });
    upNext = 0;
    if (!player.tracked && el.querySelector("iframe")) el.insertAdjacentHTML("afterend", '<p class="hint pl-untracked">This player can\'t tell when you\'ve finished. Mark the lesson as complete when you\'re done.</p>');
  }
  function offerNext(el) {
    const all = flat(), i = all.findIndex(function (y) { return y.x.id === itemId; }), next = all[i + 1];
    if (!next || lockOf(next.w)) return;
    let n = 5;
    const box = document.createElement("div");
    box.className = "pl-upnext";
    box.innerHTML = '<p class="hint">Up next</p><h3>' + escapeHTML(next.x.title) + '</h3><p role="status" aria-live="polite" class="pl-count">Starts in ' + n + ' seconds</p><div><button type="button" class="btn" data-do="go-next">' + icon("play") + 'Play now</button><button type="button" class="btn btn--ghost btn--on-dark" data-do="stay">Cancel</button></div>';
    el.appendChild(box);
    box.querySelector('[data-do="go-next"]').focus({ preventScroll: true });
    timer = setInterval(function () {
      n--;
      const s = box.querySelector(".pl-count");
      if (s) s.textContent = "Starts in " + n + (n === 1 ? " second" : " seconds");
      if (n <= 0) { clearInterval(timer); upNext = 1; show(next.x.id, true); }
    }, 1000);
  }
  function stop() {
    clearInterval(timer);
    /* Near the end counts as finished, so it starts from the beginning next time */
    if (player && player.tracked && !preview && itemId) { const t = player.time(), d = player.length(); if (t) Learning.keep(c.id, itemId, d && t > d - 5 ? 0 : t); }
    player = null;
  }

  /* ---------- Actions ---------- */
  function go(by) {
    const all = flat(), i = all.findIndex(function (y) { return y.x.id === itemId; }), to = all[i + by];
    if (to) show(to.x.id, true);
  }
  function closeDrawer() { const d = document.getElementById("site-nav"), t = document.querySelector(".dash-side .nav-toggle"); if (d && d.classList.contains("is-open")) { d.classList.remove("is-open"); if (t) t.setAttribute("aria-expanded", "false"); } }
  function onClick(e) {
    const link = e.target.closest("a[data-item]");
    if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); closeDrawer(); show(link.getAttribute("data-item"), true); return; }
    if (e.target.closest('[data-do="contents"]')) { const t = document.querySelector(".dash-side .nav-toggle"); if (t) { e.stopPropagation(); t.click(); const s = side && side.querySelector("#pl-q"); if (s) setTimeout(function () { s.focus(); }, 60); } return; }
    const b = e.target.closest("[data-do], [data-chapter], [data-seek], [data-note-del]");
    if (!b) return;
    if (b.hasAttribute("data-chapter")) {
      const id = b.getAttribute("data-chapter"), on = b.getAttribute("aria-expanded") !== "true";
      fresh[id] = on; b.setAttribute("aria-expanded", String(on)); document.getElementById("pc-" + id).hidden = !on;
      return;
    }
    if (b.hasAttribute("data-seek")) { if (player) player.seek(+b.getAttribute("data-seek")); root.querySelector(".pl-media").scrollIntoView({ block: "nearest" }); return; }
    if (b.hasAttribute("data-note-del")) {
      const id = b.getAttribute("data-note-del"), list = Learning.notes(itemId), gone = list.find(function (n) { return n.id === id; });
      Learning.setNotes(itemId, list.filter(function (n) { return n.id !== id; }));
      redrawNotes();
      toast("Note deleted.", "", { label: "Undo", run: function () { Learning.setNotes(itemId, Learning.notes(itemId).concat(gone).sort(byTime)); redrawNotes(); } });
      return;
    }
    const what = b.getAttribute("data-do");
    if (what === "side") { setSide(!wide); return; }
    if (what === "cert") { certificate(); return; }
    if (what === "done") { const on = !Learning.isDone(enrolment(), itemId); setDone(itemId, on); refreshDone(); toast(on ? "Lesson complete." : "Marked as not done.", on ? "success" : ""); }
    if (what === "next") { if (!Learning.isDone(enrolment(), itemId)) { setDone(itemId, true); } go(1); }
    if (what === "prev") go(-1);
    if (what === "go-next") { clearInterval(timer); upNext = 1; go(1); }
    if (what === "stay") { clearInterval(timer); b.closest(".pl-upnext").remove(); }
  }
  root.addEventListener("click", onClick);
  /* Fold the contents to a rail, or open them again. Animated, unless motion is turned down. */
  function setSide(hide) {
    const html = document.documentElement, fromRail = document.activeElement && document.activeElement.closest(".course-rail");
    wide = hide;
    Store.set("playerSide", hide ? "hidden" : "shown");
    html.classList.add("nav-moving");
    html.classList.toggle("nav-collapsed", hide);
    setTimeout(function () { html.classList.remove("nav-moving"); }, 260);
    const fold = document.querySelector(".dash-collapse");
    if (fold) { fold.setAttribute("aria-expanded", String(!hide)); fold.setAttribute("data-tip", hide ? "Show contents" : "Fold the contents away"); }
    refreshTop();
    if (!hide) { refreshSide(); if (fromRail) { const q = side.querySelector("#pl-q"); if (q) q.focus(); } }
    else if (side && side.contains(document.activeElement)) { const r = document.querySelector('.course-rail [data-do="side"]'); if (r) r.focus(); }
  }
  root.addEventListener("click", function (e) { const t = e.target.closest(".pl-tabs [role=tab]"); if (t) tab = t.id.slice(3); });
  function onInput(e) { if (e.target.id === "pl-q") { query = e.target.value.trim().toLowerCase(); refreshSide(); } }
  function onChange(e) {
    const id = e.target.getAttribute("data-tick");
    if (!id) return;
    setDone(id, e.target.checked);
    if (id === itemId) refreshDone(); else { refreshSide(); refreshTop(); }
  }
  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);

  /* ---------- Notes ---------- */
  function byTime(a, b) { return (a.t === null ? Infinity : a.t) - (b.t === null ? Infinity : b.t) || a.at.localeCompare(b.at); }
  function redrawNotes() {
    const a = find(itemId), box = root.querySelector(".pl-notes"), keep = box.querySelector("#pl-note").value;
    const tmp = document.createElement("div");
    tmp.innerHTML = stage(a);
    box.replaceWith(tmp.querySelector(".pl-notes"));
    const n = Learning.notes(itemId).length, t = root.querySelector("#pt-notes"); if (t) t.textContent = "Notebook" + (n ? " (" + n + ")" : "");
    root.querySelector("#pl-note").value = keep;
  }
  let noteAt = null;
  root.addEventListener("focusin", function (e) { if (e.target.id === "pl-note" && player && player.tracked && !e.target.value) noteAt = player.time(); });
  root.addEventListener("submit", function (e) {
    if (!e.target.classList.contains("pl-note-form")) return;
    e.preventDefault();
    const t = root.querySelector("#pl-note"), text = t.value.trim();
    if (!text) { t.focus(); return; }
    const at = player && player.tracked ? Math.floor(noteAt !== null ? noteAt : player.time()) : null;
    Learning.setNotes(itemId, Learning.notes(itemId).concat({ id: newId("note"), t: at, text: text, at: new Date().toISOString() }).sort(byTime));
    t.value = ""; noteAt = null;
    redrawNotes();
    root.querySelector("#pl-note").focus();
    toast(at !== null ? "Note saved at " + clockOf(at) + "." : "Note saved.", "success");
  });
  root.addEventListener("keydown", function (e) { if (e.target.id === "pl-note" && e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.target.form.requestSubmit(); } });

  window.addEventListener("popstate", function (e) { const id = (e.state && e.state.item) || new URLSearchParams(location.search).get("item"); if (id && find(id)) show(id, false); });
  window.addEventListener("pagehide", stop);
  /* Another tab changed the course or your progress */
  window.addEventListener("storage", function (e) { if ([DATA_PREFIX + "content", DATA_PREFIX + "learnRules"].indexOf(e.key) !== -1 && side) { if (!find(itemId)) draw(); else refreshSide(); } });

  if (c) {
    document.title = Brand.title(c.code + " " + c.title);
    document.getElementById("dash-title").textContent = c.code + " " + c.title;
  }
  const draw = startDashboard({ learn: { html: html, after: after } });
  if (c) ReviewsUI.bind(root, c, { me: preview ? "teacher" : "student" }, function () { const t = root.querySelector("#pt-rev"), n = Reviews.summary(c.id).count; if (t) t.textContent = "Reviews" + (n ? " (" + n + ")" : ""); const o = root.querySelector("#pp-over"), a = find(itemId); if (o && a) o.innerHTML = overview(a); });
});
