/* eduEnroll – the course workspace, shared by every page about one course (teacher).
   courseBar(tab) puts the course name, its status and the tabs at the top of a page:
   Content, Assessments, Quizzes, Students, Announcements and Details.
   Also here: publishing a course, and reading an outline somebody typed. */
"use strict";

const COURSE_TABS = [["content", "Content", "content.html"], ["coursework", "Assessments", "coursework.html"], ["quizzes", "Quizzes", "quizzes.html"], ["class", "Students", "class.html"], ["news", "Announcements", "announcements.html"], ["details", "Details", "details.html"]];
let beforeCourseAction = null; /* a page that saves while you type sets this, so nothing is lost */

/* Returns HTML. It also writes the course name in the page heading. */
function courseBar(tab) {
  const c = teacherCourse(), out = isListed(c), left = CourseInfo.checklist(c).filter(function (x) { return !x[0]; }).length;
  document.getElementById("dash-title").textContent = c.title;
  document.title = Brand.title(c.code + " " + COURSE_TABS.find(function (t) { return t[0] === tab; })[1]);
  document.getElementById("dash-sub").innerHTML = escapeHTML(c.code) + " " + badge(out ? "On the website" : "Draft", out ? "success" : "") + " <span>" +
    (!out ? (left ? plural(left, "thing") + " to do before you can publish" : "Ready to publish") : c.fee === null ? "An administrator is setting up enrolment" : plural(c.enrolled, "student") + ", " + plural(Math.max(0, c.capacity - c.enrolled), "seat") + " left") + "</span>";
  return '<div class="course-bar ' + catClass(c) + '"><div class="cb-top"><a class="cb-back" href="mycourses.html">' + icon("left") + "My courses</a>" +
    (USER.leads.length > 1 ? '<label class="visually-hidden" for="t-course">Switch course</label><select id="t-course">' + optionList(USER.leads.map(findCourse).map(function (x) { return [x.id, x.code + " " + x.title]; }), c.id) + "</select>" : "") +
    '<span class="cb-do"><a class="btn btn--sm btn--ghost" href="course.html?id=' + c.id + '">View as student</a>' + (out ? "" : '<button type="button" class="btn btn--sm" data-course-do="publish">Publish course</button>') +
    '<button type="button" class="icon-btn" aria-haspopup="menu" aria-label="More for this course" title="More" data-course-do="menu">' + icon("dots") + "</button></span></div>" +
    '<nav class="cb-tabs" aria-label="' + escapeHTML(c.code) + '"><ul>' + COURSE_TABS.map(function (t) {
      return '<li><a href="' + t[2] + "?course=" + c.id + '"' + (t[0] === tab ? ' aria-current="page"' : "") + ">" + t[1] + "</a></li>";
    }).join("") + "</ul></nav></div>";
}
/* The address can name the course, and the choice is remembered between pages */
function courseFromAddress() {
  const asked = new URLSearchParams(location.search).get("course");
  if (USER && USER.leads.indexOf(asked) !== -1) Store.set("teacherCourse", asked);
}

/* ---------- Publishing, copying and deleting a course ---------- */
function redrawCourse() { CourseInfo.refresh(); location.reload(); }
function publishCourse(c) {
  const list = CourseInfo.checklist(c);
  if (list.some(function (x) { return !x[0]; })) {
    openDialog("Almost ready to publish", '<p>Students need these before they can choose ' + escapeHTML(c.title) + '.</p><ul class="b-check">' + list.map(function (x) {
      return '<li class="' + (x[0] ? "is-ok" : "") + '">' + icon(x[0] ? "check" : "alert") + "<span>" + x[1] + (x[0] ? '<span class="visually-hidden">, done</span>' : ' <a href="' + x[2] + "?course=" + c.id + '">Add<span class="visually-hidden">: ' + x[1] + "</span></a>") + "</span></li>";
    }).join("") + "</ul>");
    return;
  }
  CourseInfo.update(c.id, { listed: true });
  Activity.tell("admin", { key: "new-" + c.id, icon: "book", title: c.code + " is published", text: (c.fee === null ? "Set its seats and fee" : "Check its seats") + (noClasses(c, TERM.id) ? ", and add class times." : "."), href: "enrolment.html" });
  sessionNote("success", c.code + " is on the website." + (c.fee === null || noClasses(c, TERM.id) ? " An administrator sets seats, fee and class times before students can register." : ""));
  redrawCourse();
}
/* A message that is shown after the page has loaded again */
function sessionNote(tone, text) { try { sessionStorage.setItem(DATA_PREFIX + "note", JSON.stringify([text, tone])); } catch (e) { /* the message is only a courtesy */ } }
document.addEventListener("DOMContentLoaded", function () {
  try {
    const n = JSON.parse(sessionStorage.getItem(DATA_PREFIX + "note"));
    sessionStorage.removeItem(DATA_PREFIX + "note");
    if (n) toast(n[0], n[1]);
  } catch (e) { /* nothing to show */ }
  setTimeout(function () { /* phones: bring the open tab into view */
    const tab = document.querySelector(".cb-tabs [aria-current]");
    if (tab) tab.closest("nav").scrollLeft = tab.offsetLeft - 60;
  });
});
function deleteCourse(c) {
  if (Enrolments.has(c.id)) { toast("A student is registered for " + c.code + ", so it can't be deleted. Take it off the website instead.", "error"); return; }
  confirmAction({ title: "Delete " + c.code + "?", body: "The chapters, lessons, quizzes and class times are deleted for good.", cancel: "Keep it", action: "Delete course",
    onConfirm: function () { CourseInfo.remove(c.id); ["details-", "plan-"].forEach(function (k) { setEntry("builderForm", k + c.id, null); }); Store.remove("teacherCourse"); sessionNote("success", c.code + " is deleted."); location.href = "mycourses.html"; } });
}
function courseMenu(button, c) {
  const out = isListed(c);
  popMenu(button, [out ? ["globe", "See it on the website", function () { location.href = "../course.html?id=" + c.id; }] : null, ["copy", "Make a copy", function () { location.href = "mycourses.html?new=1&copy=" + c.id; }],
    out ? ["lock", "Take off the website", function () {
      confirmAction({ title: "Take " + c.code + " off the website?", body: "Nobody new can find it or register. Students who are in it keep their lessons and marks.", cancel: "Leave it", action: "Take it off",
        onConfirm: function () { CourseInfo.update(c.id, { listed: false }); sessionNote("success", c.code + " is a draft again."); redrawCourse(); } });
    }] : null, ["trash", "Delete course", function () { deleteCourse(c); }]]);
}
document.addEventListener("click", function (e) {
  const b = e.target.closest("[data-course-do]");
  if (!b || (beforeCourseAction && !beforeCourseAction())) return;
  const c = findCourse(b.getAttribute("data-id")) || teacherCourse();
  if (b.getAttribute("data-course-do") === "publish") publishCourse(c); else courseMenu(b, c);
});

/* ---------- Outlines ----------
   Each line is a chapter. A line that starts with a dash (or is indented) is a lesson in it.
   A lesson can start with its type, such as "Video: The first computers". */
const OUTLINE_TYPES = { reading: "reading", video: "video", link: "link", forum: "forum", discussion: "forum" };
function readOutline(text) {
  const out = [];
  text.split("\n").forEach(function (line) {
    const lesson = /^(\s{2,}|\t|\s*[-*•–]\s)/.test(line), words = line.replace(/^\s*(?:[-*•–]\s*)?/, "").replace(/^(?:(?:chapter|week|module|unit)\s+\d+\s*[:.–-]?|\d+(?:\.\d+)*[.)])\s*/i, "").trim();
    if (!words) return;
    if (!lesson) { out.push({ id: newId("w"), title: words.slice(0, 80), about: "", visible: true, from: "", items: [] }); return; }
    if (!out.length) out.push({ id: newId("w"), title: "Introduction", about: "", visible: true, from: "", items: [] });
    const m = words.match(/^(\w+):\s*(.+)$/), type = m && OUTLINE_TYPES[m[1].toLowerCase()];
    out[out.length - 1].items.push({ id: newId("i"), type: type || "reading", title: (type ? m[2] : words).slice(0, 100), text: "", url: "", rich: true, visible: false });
  });
  return out;
}
function outlineCount(list) { return plural(list.length, "chapter") + " and " + plural(list.reduce(function (n, w) { return n + w.items.length; }, 0), "lesson"); }
function outlineField(id, value) {
  return formField(id, "Chapters and lessons", '<textarea id="' + id + '" class="outline-text" rows="12" spellcheck="true" aria-describedby="' + id + "-hint " + id + '-err" placeholder="Getting started&#10;- What is history?&#10;- Video: How we know&#10;Ancient worlds&#10;- Egypt&#10;- Discussion: Which source do you trust?">' + escapeHTML(value) + "</textarea>",
    "One chapter per line. Start a line with a dash for a lesson. You can paste it from a document.");
}
/* Enter after a lesson starts the next one; Enter on an empty dash goes back to chapters */
function bindOutline(t, changed) {
  t.addEventListener("input", changed);
  t.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || t.selectionStart !== t.selectionEnd) return;
    const at = t.selectionStart, from = t.value.lastIndexOf("\n", at - 1) + 1, line = t.value.slice(from, at);
    if (!/^\s*- /.test(line)) return;
    e.preventDefault();
    if (/^\s*- *$/.test(line)) t.setRangeText("", from, at, "end"); else t.setRangeText("\n- ", at, at, "end");
    t.dispatchEvent(new Event("input", { bubbles: true }));
  });
  changed();
}
