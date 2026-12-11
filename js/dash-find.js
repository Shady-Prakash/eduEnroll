/* eduEnroll – Quick find and Notifications, on every dashboard page.
   Quick find (Ctrl+K or ⌘K) goes to a page, course, assessment or quiz, or starts a task.
   Notifications show what the other roles did that affects you (Activity in model.js). */
"use strict";

(function () {
  if (!USER) return;
  const admin = ROLE === "admin", teacher = ROLE === "teacher";

  /* ---------- What can be found ---------- */
  function entries() {
    const out = NAV[ROLE].map(function (n) { return { group: "Pages", icon: n.icon, title: n.label, text: n.note(n.count ? n.count() : 0), href: n.href }; });
    function add(group, name, title, text, href, words) { out.push({ group: group, icon: name, title: title, text: text, href: href, words: words || "" }); }
    if (admin) {
      add("Tasks", "users", "Change seats or a fee", "In Enrolment", "enrolment.html", "price closing date capacity");
      add("Tasks", "users", "Give a teacher a course", "In Teachers", "teachers.html", "assign staff lecturer");
      add("Tasks", "award", "Raise a student's course limit", "In Students", "students.html", "overload more courses repeat failed finish deadline extend");
      add("Tasks", "plus", "Create a class", "In the timetable", "schedule.html?new=1", "new add schedule");
      add("Tasks", "palette", "Change the logo or colours", "In Branding", "branding.html", "theme font name brand");
      add("Tasks", "key", enrolmentOpen() ? "Close enrolment" : "Release enrolment", "For " + TERM.name, "enrolment.html", "open registration");
    } else if (teacher) {
      add("Tasks", "plus", "Create a course", "Start from a list of chapters", "mycourses.html?new=1", "new add");
      add("Tasks", "bell", "Post an announcement", "To one of your courses", "announcements.html", "new message news");
      add("Tasks", "plus", "Create a quiz", "Write questions, then show it", "quizzes.html?new=1", "new add test");
      add("Tasks", "calendar", "Cancel a class", "Open it in your timetable", "timetable.html", "change move");
    } else {
      add("Tasks", "download", "Add classes to my calendar", "From your timetable", "timetable.html", "export ics google apple outlook");
      add("Tasks", "clock", "Ask for more time", "Open an assessment", "assessments.html", "extension late");
    }
    const courses = admin ? listedCourses() : teacher ? USER.leads.map(findCourse) : listedCourses();
    courses.forEach(function (c) {
      const e = !admin && !teacher && enrolmentOf(c.id);
      add("Courses", "book", c.code + " " + c.title, admin ? c.teacher : teacher ? isListed(c) ? "Open the course" : "Draft" : e ? enrolLabel(e.status) : classTime(c), (admin ? "../course.html?id=" : teacher ? "content.html?course=" : "course.html?id=") + c.id, c.category + " " + c.teacher);
    });
    if (teacher) courses.forEach(function (c) {
      contentOf(c).forEach(function (w, i) { w.items.forEach(function (x) { const n = Object.assign({}, x, x.draft); add("Lessons", CONTENT_TYPES[n.type].icon, n.title || "Untitled", c.code + ", chapter " + (i + 1) + (x.visible ? "" : ", draft"), "content.html?course=" + c.id + "&item=" + x.id, CONTENT_TYPES[n.type].label); }); });
    });
    if (!admin) {
      (teacher ? taughtWork() : myAssessments()).forEach(function (a) {
        const now = a.status === "submitted" ? (teacher ? "To mark" : "Submitted") : a.status === "marked" ? "Marked" : inDays(a.due);
        add("Assessments", "file", a.title, a.course.code + ", " + now.toLowerCase(), "assessments.html?open=" + a.id, a.type + " " + a.course.title);
      });
      (teacher ? Quizzes.all().filter(function (q) { return USER.leads.indexOf(q.course) !== -1; }) : Quizzes.mine()).forEach(function (q) {
        add("Quizzes", "quiz", q.title, findCourse(q.course).code + (q.visible ? "" : ", hidden"), teacher ? "quizzes.html?id=" + q.id : "quiz.html?id=" + q.id, "test");
      });
    }
    return out;
  }
  /* Every word has to match. Matches at the start of the title come first. */
  function search(all, text) {
    const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return all.filter(function (x) { return x.group === "Tasks" || x.group === "Pages"; }).sort(function (a, b) { return (a.group === "Pages") - (b.group === "Pages"); });
    return all.map(function (x, i) {
      const title = x.title.toLowerCase(), rest = (x.text + " " + x.words + " " + x.group).toLowerCase();
      let score = 0;
      const hit = words.every(function (w) {
        const at = title.indexOf(w);
        if (at === -1 && rest.indexOf(w) === -1) return false;
        score += at === 0 ? 4 : at > 0 && /\W/.test(title[at - 1]) ? 3 : at > 0 ? 2 : 0.5;
        return true;
      });
      return { x: x, score: hit ? score : 0, i: i };
    }).filter(function (r) { return r.score; }).sort(function (a, b) { return b.score - a.score || a.i - b.i; }).slice(0, 12).map(function (r) { return r.x; });
  }

  /* ---------- Quick find ---------- */
  function openFind() {
    if (document.querySelector("dialog[open]")) return;
    const all = entries();
    let list = [], at = 0;
    const d = openDialog("Quick find", '<div class="find-box">' + icon("search") + '<input id="find-q" type="text" enterkeyhint="go" role="combobox" aria-expanded="true" aria-controls="find-list" aria-autocomplete="list" aria-label="Find a page, course or task" placeholder="Find a page, course or task" autocomplete="off" autofocus></div><div id="find-list" role="listbox" aria-label="Results"></div><p class="find-none" id="find-status" role="status"></p>', "find");
    const q = d.querySelector("#find-q"), box = d.querySelector("#find-list"), status = d.querySelector("#find-status");
    function mark(n) {
      at = n;
      box.querySelectorAll("a").forEach(function (a, i) { a.setAttribute("aria-selected", String(i === at)); if (i === at) a.scrollIntoView({ block: "nearest" }); });
      if (list.length) q.setAttribute("aria-activedescendant", "find-" + at); else q.removeAttribute("aria-activedescendant");
    }
    function draw() {
      const typed = !!q.value.trim();
      list = search(all, q.value);
      box.innerHTML = list.map(function (x, i) {
        return (!typed && (!i || list[i - 1].group !== x.group) ? '<p class="find-group" aria-hidden="true">' + x.group + "</p>" : "") +
          '<a role="option" id="find-' + i + '" tabindex="-1" href="' + x.href + '">' + icon(x.icon) + "<span><b>" + escapeHTML(x.title) + "</b><small>" + escapeHTML(x.text) + "</small></span>" + (typed ? "<i>" + x.group + "</i>" : "") + "</a>";
      }).join("");
      status.textContent = list.length ? "" : "Nothing found for “" + q.value.trim() + "”. Try a course code or a page name.";
      box.scrollTop = 0;
      mark(0);
    }
    q.addEventListener("input", draw);
    q.addEventListener("keydown", function (e) {
      const n = list.length, to = { ArrowDown: (at + 1) % n, ArrowUp: (at - 1 + n) % n }[e.key];
      if (e.key === "Enter" && n) { e.preventDefault(); box.querySelectorAll("a")[at].click(); }
      else if (to !== undefined && n) { e.preventDefault(); mark(to); }
    });
    box.addEventListener("mousemove", function (e) { const a = e.target.closest("a"); if (a && a.getAttribute("aria-selected") !== "true") mark(+a.id.slice(5)); });
    box.addEventListener("click", function (e) { if (e.target.closest("a") && !e.ctrlKey && !e.metaKey) d.close(); }); /* a link to this same page still closes it */
    draw();
    q.focus();
  }

  /* ---------- Notifications ---------- */
  function ago(iso) {
    const min = Math.round((Date.now() - new Date(iso)) / 60000), day = isoOf(new Date(iso));
    const time = new Date(iso).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
    return min < 1 ? "Just now" : min < 60 ? min + " min ago" : day === todayISO() ? "Today, " + time : day === addDays(todayISO(), -1) ? "Yesterday, " + time : formatDate(day, { weekday: "short", day: "numeric", month: "short" });
  }
  function openNotes() {
    if (document.querySelector("dialog[open]")) return;
    const list = Activity.of(ROLE), fresh = list.filter(function (n) { return !n.read; }), old = list.filter(function (n) { return n.read; });
    function part(title, items) {
      return items.length ? "<h3>" + title + '</h3><ul class="notes">' + items.map(function (n) {
        return '<li><a href="' + escapeHTML(n.href) + '"' + (n.read ? "" : ' class="is-new"') + ">" + icon(ICONS[n.icon] ? n.icon : "bell") + "<span><b>" + escapeHTML(n.title) + "</b><span>" + escapeHTML(n.text) + '</span><time datetime="' + escapeHTML(n.at) + '">' + ago(n.at) + "</time></span></a></li>";
      }).join("") + "</ul>" : "";
    }
    openDialog("Notifications", list.length ? part("New", fresh) + part("Earlier", old) : '<p class="text-muted">Nothing yet. ' + { student: "Marks, class changes and approvals appear here.", teacher: "Submitted work, requests and class changes appear here.", admin: "New registrations and withdrawals appear here." }[ROLE] + "</p>", "sheet");
    Activity.markRead(ROLE); /* they stay highlighted while the list is open */
    refreshBell();
  }
  function refreshBell() {
    const n = Activity.unread(ROLE), b = document.getElementById("bell");
    b.querySelector("i").textContent = n > 9 ? "9+" : n;
    b.querySelector("i").hidden = !n;
    b.setAttribute("aria-label", "Notifications" + (n ? ", " + n + " new" : ""));
  }

  /* ---------- Buttons at the top of the sidebar ---------- */
  const mac = /Mac|iPhone|iPad/.test(navigator.platform), tools = document.createElement("div");
  tools.className = "dash-tools";
  tools.innerHTML = '<button type="button" id="find" class="find-btn" data-tip="Quick find" aria-keyshortcuts="Control+K Meta+K">' + icon("search") + "<span>Quick find</span><kbd aria-hidden=\"true\">" + (mac ? "⌘K" : "Ctrl K") + "</kbd></button>" +
    '<button type="button" id="bell" class="icon-btn bell" data-tip="Notifications" data-tip-always>' + icon("bell") + '<i aria-hidden="true" hidden></i></button>';
  document.querySelector(".dash-bar .brand").after(tools);
  document.getElementById("find").addEventListener("click", openFind);
  document.getElementById("bell").addEventListener("click", openNotes);
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); openFind(); }
  });
  window.addEventListener("storage", function (e) { if (e.key === DATA_PREFIX + "activity") { refreshBell(); refreshNav(); } }); /* another tab */
  refreshBell();
})();
