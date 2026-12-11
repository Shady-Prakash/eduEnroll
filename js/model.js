/* ==========================================================================
   eduEnroll – shared data model
   Saved data, registration rules, terms, study plan, classes and assessments.
   The website and all three portals read the same functions, so a change made
   in one (a mark, a new seat limit, a cancelled class) shows up in the others.
   Everything is kept in this browser's localStorage.
   ========================================================================== */
"use strict";

/* ---------- Safe localStorage wrapper ---------- */
const Store = {
  get: function (key, fallback) {
    try {
      const raw = localStorage.getItem(DATA_PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set: function (key, value) {
    try { localStorage.setItem(DATA_PREFIX + key, JSON.stringify(value)); } catch (e) { /* storage blocked */ }
  },
  remove: function (key) {
    try { localStorage.removeItem(DATA_PREFIX + key); } catch (e) { /* ignore */ }
  }
};

/* Local calendar date as YYYY-MM-DD (toISOString would give the UTC day) */
function todayISO() { return isoOf(new Date()); }

function isoOf(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return isoOf(d);
}
function daysBetween(a, b) { return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000); }
function daysUntil(iso) { return Math.round((new Date(iso + "T00:00:00") - today()) / 86400000); }

/* Earlier versions came with sample courses, and saved work for them. Version 2 starts empty,
   so the first visit after the change clears it. The login and branding stay. */
(function clearSamples() {
  if (Store.get("dataVersion", 1) >= 2) return;
  ["seeded", "activity", "courseInfo", "media", "builderForm", "goal", "plan", "cart", "enrolments", "announcements", "submissions", "drafts", "marks", "grades", "extensions", "classChanges", "courseEdits", "timetable", "schedPrefs", "enrolmentControl", "content", "quizzes", "quizAttempts", "quizRuns", "teacherCourse"].forEach(function (k) { Store.remove(k); });
  Store.set("dataVersion", 2);
})();

/* A starting chapter as first saved: general notes, a video slot and a forum */
const STARTER_TASKS = ["Write down one question about it to bring to the live class.", "Explain the main idea to a friend in three sentences, then note what was hard to say.",
    "Find one real example of it in your work, study or daily life and describe it in the forum.", "List three words from this chapter you'd now use with confidence."];
function starterChapter(c, i) {
  const t = c.chapters[i], n = c.chapters.length, w = "w" + (i + 1), q = "\u201c" + t + "\u201d";
  return { id: w, title: t, visible: true, items: [
    { id: w + "-1", type: "reading", title: "Notes: " + t, visible: true, url: "",
      text: "## " + t + "\n\nChapter " + (i + 1) + " of " + n + " in " + c.code + " " + c.title + ". " + (i === 0 ? "Start here: this chapter sets up everything that follows." : i === n - 1 ? "This last chapter brings the course together." : "It builds on chapter " + i + ", so look back at it if something is unfamiliar.") +
        "\n\n### In this chapter\n- The key ideas behind " + q + "\n- A worked example from the live class\n- Common mistakes, and how to avoid them\n\n> tip: Watch the video lesson first, then come back to these notes.\n\n> task: " + STARTER_TASKS[i % STARTER_TASKS.length] },
    { id: w + "-2", type: "video", title: t, visible: true, url: "", text: "A walkthrough of " + q + " with the examples from class. The recording is added after each live class." },
    { id: w + "-3", type: "forum", title: "Discuss: " + t, visible: true, url: "", text: "Share one thing you learned about " + q + " and reply to a classmate's post." }
  ] };
}

/* A chapter as it's added now: formatted, with its written notes when js/lesson-content.js has them */
function startingChapter(c, i) {
  const ch = starterChapter(c, i), own = typeof writtenLessons === "function" ? writtenLessons(c.id, i) : null, notes = ch.items[0];
  notes.rich = true;
  if (own) {
    notes.text = notes.text.slice(0, notes.text.indexOf("\n\n### In this chapter")) + "\n\n" + own.notes;
    ch.items[1].text = own.video; ch.items[2].text = own.forum;
  }
  return ch;
}

/* The starting catalogue (js/catalogue-data.js): three courses in every study area, each with chapters,
   classes in the timetable and assessments. A starting course is added once to every browser that doesn't
   have it, beside any courses a teacher made, and never replaces one with the same key. seededCourses
   remembers what was added, so a starting course a teacher deletes stays deleted. (Before this, the
   catalogue was skipped entirely in a browser that already had a course of its own.) */
(function seedCatalogue() {
  if (typeof CATALOGUE === "undefined") return;
  if (Store.get("dataVersion", 1) < 3) Store.set("dataVersion", 3);
  const info = Store.get("courseInfo", {}), done = Store.get("seededCourses", null);
  /* First run with this record: starting courses already here count as added */
  const seeded = done || CATALOGUE.courses.map(function (c) { return c.id; }).filter(function (id) { return info[id]; });
  const add = CATALOGUE.courses.filter(function (c) { return seeded.indexOf(c.id) === -1 && !info[c.id]; });
  if (!add.length) { if (!done) Store.set("seededCourses", seeded); return; }
  const content = Store.get("content", {}), timetable = Store.get("timetable", []);
  const LEVELS_FOR = { Beginner: ["diploma", "bachelor"], Intermediate: ["bachelor"], Advanced: ["master"] };
  add.forEach(function (c) {
    info[c.id] = { group: c.group, plan: c.plan, course: { code: c.code, title: c.title, category: c.category, level: c.level, teacher: c.teacher, mode: c.mode,
      fee: c.fee, capacity: c.capacity, rating: c.rating, summary: c.summary, outcomes: c.outcomes, prereq: c.prereq, weeks: c.chapters.length, topics: c.chapters, listed: true } };
    if (!content[c.id]) content[c.id] = c.chapters.map(function (t, i) { return startingChapter(c, i); });
    TERMS.slice(1).forEach(function (term) {
      const id = c.id + "-" + term.id;
      if (!timetable.some(function (x) { return x.id === id; })) timetable.push({ id: id, course: c.id, term: term.id, levels: LEVELS_FOR[c.level], kind: "Lecture", room: c.room, day: c.day, start: c.start, end: c.end });
    });
  });
  Store.set("courseInfo", info);
  Store.set("content", content);
  Store.set("timetable", timetable);
  Store.set("staff", Store.get("staff", []).concat(CATALOGUE.staff.filter(function (t) { return Store.get("staff", []).indexOf(t) === -1; })));
  Store.set("seededCourses", seeded.concat(add.map(function (c) { return c.id; })));
})();

/* Versions 4 and 5: the starting notes were saved as plain text, so their headings and boxes showed as
   "##" and "> tip:". They're now formatted, and the courses in js/lesson-content.js get their own
   notes, video descriptions and forum questions (version 5 added more courses). A lesson is only
   changed while it still matches the starting text exactly, so nothing a teacher wrote is replaced. */
(function upgradeStartingLessons() {
  if (Store.get("dataVersion", 1) >= 5 || typeof CATALOGUE === "undefined") return;
  Store.set("dataVersion", 5);
  const content = Store.get("content", {});
  let changed = false;
  CATALOGUE.courses.forEach(function (c) {
    (content[c.id] || []).forEach(function (ch) {
      const i = c.chapters.indexOf(ch.title);
      if (i === -1) return;
      const start = starterChapter(c, i).items, own = typeof writtenLessons === "function" ? writtenLessons(c.id, i) : null;
      ch.items.forEach(function (x) {
        const was = start.find(function (y) { return y.type === x.type; });
        if (x.draft || !was) return;
        if (x.type === "reading") {
          const intro = was.text.slice(0, was.text.indexOf("\n\n### In this chapter"));
          /* Version 4 only turned on formatting, or already wrote the notes: both still count as untouched */
          if (x.text !== was.text && !(own && x.text === intro + "\n\n" + own.notes)) return;
          const text = own ? intro + "\n\n" + own.notes : was.text;
          if (x.text !== text || !x.rich) { x.text = text; x.rich = true; changed = true; }
        } else if (own && x.text === was.text) {
          x.text = x.type === "video" ? own.video : own.forum; changed = true;
        }
      });
    });
  });
  if (changed) Store.set("content", content);
})();

/* ---------- Activity: one log of who needs to know what ----------
   When somebody does something that affects another role, the page that does it calls
   tellStudent(), tellTeacher() or Activity.tell(). The bell in the sidebar reads the log. */
const Activity = {
  all: function () { return Store.get("activity", []); },
  /* note: { icon, title, text, href, key }. A newer note with the same key replaces the older one */
  tell: function (role, note) {
    const rest = this.all().filter(function (n) { return !(note.key && n.to === role && n.key === note.key); });
    Store.set("activity", [Object.assign({ id: newId("n"), to: role, at: new Date().toISOString(), read: false }, note)].concat(rest).slice(0, 80));
  },
  forget: function (key) { Store.set("activity", this.all().filter(function (n) { return n.key !== key; })); },
  of: function (role) { return this.all().filter(function (n) { return n.to === role; }).sort(function (a, b) { return new Date(b.at) - new Date(a.at); }); },
  unread: function (role) { return this.of(role).filter(function (n) { return !n.read; }).length; },
  markRead: function (role) { Store.set("activity", this.all().map(function (n) { return n.to === role ? Object.assign({}, n, { read: true }) : n; })); }
};
/* Only people in the course hear about it */
function tellStudent(courseId, note) { const e = enrolmentOf(courseId); if (e && e.status === "Enrolled") Activity.tell("student", note); }
function tellTeacher(courseId, note) { if (accountOf("teacher").leads.indexOf(courseId) !== -1) Activity.tell("teacher", note); }
function accountOf(role) { return ACCOUNTS.find(function (a) { return a.role === role; }); }

/* ---------- Courses ----------
   A teacher creates and runs the course: details, chapters, assessments, publishing.
   An admin decides how people enrol: seats, fee and closing date (courseEdits and course.fee),
   the timetable, and who is approved.
   Saved records become the COURSES list when a page loads, so every page works with the same list.
   A record: { group, plan, course: { code, title, teacher, summary, outcomes, weeks, listed, fee ... } }
   weeks: how many weeks it's taught. fee: null until an admin has set up enrolment. */
const CourseInfo = {
  all: function () { return Store.get("courseInfo", {}); },
  save: function (id, record) { setEntry("courseInfo", id, record); },
  /* Change some of the course's own fields. more: { group, plan } */
  update: function (id, fields, more) {
    const x = this.all()[id];
    Object.assign(x, more || {});
    x.course = Object.assign({}, x.course, fields);
    this.save(id, x);
    this.refresh();
  },
  /* A short id that no course has used: the code, or something new when that's taken */
  newKey: function (code) { const k = code.toLowerCase(); return this.all()[k] ? newId("c") : k; },
  /* What's still needed before students can see the course: [done, what, page] */
  checklist: function (c) {
    const plan = ASSESSMENT_PLANS[c.id], total = plan.reduce(function (n, a) { return n + a[3]; }, 0);
    return [[contentOf(c).length > 0, "At least one chapter", "content.html"], [c.summary.length >= 20, "A short description", "details.html"], [c.outcomes.length >= 3, "3 skills students learn", "details.html"],
      [total === 100, total ? "Assessments that add up to 100% (now " + total + "%)" : "Assessments that add up to 100%", "coursework.html"]];
  },
  remove: function (id) {
    ["timetable", "quizzes", "announcements"].forEach(function (k) { const list = Store.get(k, null); if (list) Store.set(k, list.filter(function (x) { return x.course !== id; })); });
    ["courseEdits", "classChanges"].forEach(function (k) {
      const all = Store.get(k, {});
      Object.keys(all).forEach(function (key) { if (key.split(/[@|]/)[0] === id) delete all[key]; });
      Store.set(k, all);
    });
    setEntry("content", id, null);
    this.save(id, null);
  },
  /* Put a saved record into the course object the pages use */
  apply: function (c, x) {
    Object.keys(x.course).forEach(function (k) { if (["enrolled", "capacity", "closes"].indexOf(k) === -1) c[k] = x.course[k]; });
    c.weeks = x.course.weeks || x.course.topics.length; /* older records listed a topic for each week */
    ASSESSMENT_PLANS[c.id] = x.plan;
    PROGRAM.groups.forEach(function (g) { g.courses = g.courses.filter(function (id) { return id !== c.id; }); });
    findGroup(x.group).courses.push(c.id);
  },
  /* After a change (or Undo): match the courses on this page to what's saved */
  refresh: function () {
    const info = this.all();
    COURSES.forEach(function (c) { if (info[c.id]) CourseInfo.apply(c, info[c.id]); });
    Teachers.refresh();
  }
};
(function loadCourses() {
  const info = CourseInfo.all();
  Object.keys(info).forEach(function (id) {
    const c = { id: id, credits: 6, rating: 0, enrolled: 0, capacity: info[id].course.capacity === undefined ? 30 : info[id].course.capacity, closes: info[id].course.closes || addDays(TERMS[2].starts, -7), prereq: [] };
    COURSES.push(c);
    CourseInfo.apply(c, info[id]);
    c.category = categoryName(c.category);
  });
  /* A course that was needed first may have been deleted since */
  COURSES.forEach(function (c) { c.prereq = c.prereq.filter(function (p) { return info[p]; }); });
})();

/* ---------- Teachers: who teaches which courses ----------
   Every course names one teacher, and a teacher can have none, one or many. */
const Teachers = {
  names: function () {
    return TEACHERS.concat(Store.get("staff", []), COURSES.map(function (c) { return c.teacher; })).filter(function (t, i, a) { return a.indexOf(t) === i; }).sort(function (a, b) { return plainName(a).localeCompare(plainName(b)); });
  },
  coursesOf: function (name) { return COURSES.filter(function (c) { return c.teacher === name; }); },
  /* Two courses one person can't teach, because the classes are at the same time (null = fine) */
  clash: function (courses) {
    const terms = [currentTerm(), TERM].filter(Boolean);
    for (let i = 0; i < courses.length; i++) for (let j = i + 1; j < courses.length; j++) {
      const t = terms.find(function (x) { return clashes(courses[i], courses[j], x.id); });
      if (t) return { a: courses[i], b: courses[j], term: t };
    }
    return null;
  },
  assign: function (c, name) {
    CourseInfo.update(c.id, { teacher: name });
  },
  /* The teacher account leads the courses that name it */
  refresh: function () {
    const me = accountOf("teacher");
    me.leads = COURSES.filter(function (c) { return plainName(c.teacher) === me.name; }).map(function (c) { return c.id; });
  }
};
function plainName(t) { return t.replace(/^(Dr|Prof|Mr|Ms|Mrs|Mx)\.? /i, ""); }
Teachers.refresh();
function findGroup(id) { return PROGRAM.groups.find(function (g) { return g.id === id; }); }
function isListed(c) { return c.listed !== false; }
/* Courses the public and students can see. COURSES includes drafts, which only their teacher works on. */
function listedCourses() { return COURSES.filter(isListed); }

/* ---------- Registration cart & enrolments ---------- */
/* ---------- Enrolment: released and closed by an admin ----------
   One term is open at a time. courses holds an admin's decision for single courses:
   true = open, false = closed, missing = follow the closing date. */
function enrolmentControl() { return Object.assign({ term: "t1-2027", open: true, courses: {} }, Store.get("enrolmentControl", {})); }
/* The term people can register for (or could last register for) */
const TERM = Object.assign({}, findTerm(enrolmentControl().term));
function setEnrolment(change) {
  Store.set("enrolmentControl", Object.assign(enrolmentControl(), change));
  Object.assign(TERM, findTerm(enrolmentControl().term));
}
window.addEventListener("storage", function (e) { if (e.key === DATA_PREFIX + "enrolmentControl") Object.assign(TERM, findTerm(enrolmentControl().term)); });
function enrolmentOpen() { return enrolmentControl().open && todayISO() < TERM.starts; }
/* Why a course can't be registered for now (empty = it can) */
function closedReason(c) {
  if (!isListed(c)) return "Registration isn't open, because " + c.code + " isn't published.";
  if (!enrolmentOpen()) return "Registration for " + TERM.name + " is closed.";
  if (c.fee === null) return "Registration for " + c.code + " opens once its fee is set.";
  if (noClasses(c, TERM.id)) return noClasses(c, TERM.id);
  const decision = enrolmentControl().courses[c.id];
  if (decision === false) return "Registration for this course has been closed by an administrator.";
  return c.closes < todayISO() ? "Registration closed on " + formatDate(c.closes) + "." : "";
}

/* The study plan: courses the student means to take, and when.
   term "" = chosen, but not scheduled yet. */
const Plan = {
  all: function () { return Store.get("plan", []).filter(function (p) { return findCourse(p.id) && !Enrolments.has(p.id); }); },
  ids: function () { return this.all().map(function (p) { return p.id; }); },
  has: function (id) { return this.ids().indexOf(id) !== -1; },
  inTerm: function (term) { return this.all().filter(function (p) { return p.term === term; }).map(function (p) { return p.id; }); },
  put: function (id, term) { Store.set("plan", this.all().filter(function (p) { return p.id !== id; }).concat({ id: id, term: term })); updateCartCount(); },
  remove: function (id) { Store.set("plan", this.all().filter(function (p) { return p.id !== id; })); updateCartCount(); }
};

/* Courses picked for the open term. This is the same list as that term's column in the planner. */
const Cart = {
  ids: function () { return Plan.inTerm(TERM.id); },
  has: function (id) { return this.ids().indexOf(id) !== -1; },
  add: function (id) { Plan.put(id, TERM.id); },
  remove: function (id) { Plan.remove(id); },
  clear: function () { this.ids().forEach(function (id) { Plan.remove(id); }); }
};

const Enrolments = {
  all: function () {
    /* Older saved data has no term: demo courses were this term's, the rest are for the open term */
    return Store.get("enrolments", []).map(function (e) { return e.term ? e : Object.assign({ term: e.demo ? "t4-2026" : TERM.id }, e); });
  },
  ids: function () { return this.all().map(function (e) { return e.id; }); },
  has: function (id) { return this.ids().indexOf(id) !== -1; },
  inTerm: function (term) { return this.all().filter(function (e) { return e.term === term; }).map(function (e) { return e.id; }); },
  waiting: function () { return this.all().filter(isWaiting); },
  save: function (list) { Store.set("enrolments", list); updateCartCount(); }
};
function isWaiting(e) { return e.status === "Pending approval" || e.status === "Waitlisted"; }

/* Seats and closing dates. The catalogue gives the starting values; an admin can change
   capacity and closing date, and this browser's registrations for the open term hold seats.
   Getters keep every page, including the public website, in step. */
function editKey(id) { return TERM.id === "t1-2027" ? id : id + "@" + TERM.id; }
COURSES.forEach(function (c) {
  const base = { capacity: c.capacity, closes: c.closes };
  const first = TERMS[2]; /* closing dates are saved for this term and move with later ones */
  function edit() { return Store.get("courseEdits", {})[editKey(c.id)] || {}; }
  Object.defineProperties(c, {
    enrolled: { get: function () {
      return Enrolments.all().filter(function (e) { return e.id === c.id && e.term === TERM.id && e.status !== "Waitlisted"; }).length;
    } },
    capacity: { get: function () { return edit().capacity || base.capacity; } },
    closes: { get: function () {
      const date = edit().closes || addDays(base.closes, Math.round((new Date(TERM.starts + "T00:00:00") - new Date(first.starts + "T00:00:00")) / 86400000));
      /* Opened by an admin after its date: stays open until the day before term */
      return enrolmentControl().courses[c.id] === true && date < todayISO() ? addDays(TERM.starts, -1) : date;
    } }
  });
});

function enrolLabel(status) { return status === "Pending approval" ? "Awaiting approval" : status; }
function enrolmentOf(id) {
  return Enrolments.all().find(function (e) { return e.id === id; }) || null;
}

/* What an admin should look at before approving a request. [] = ready to approve */
function requestIssues(e) {
  const c = findCourse(e.id);
  asLevel = accountOf("student").level;
  const others = Enrolments.inTerm(e.term).filter(function (id) { return id !== c.id; }).map(findCourse), taken = Enrolments.all();
  const out = others.filter(function (o) { return clashes(c, o, e.term); }).map(function (o) { return "Clashes with " + o.code; });
  const none = noClasses(c, e.term) ? ["No classes yet"] : [];
  asLevel = "";
  c.prereq.forEach(function (id) { if (!taken.some(function (x) { return x.id === id && termPosition(x.term) <= termPosition(e.term); })) out.push("Needs " + findCourse(id).code); });
  return out.concat(none, e.status === "Waitlisted" && c.enrolled >= c.capacity ? "Course is full" : []);
}

/* Registration rules – returns a list of problems for a course (empty = OK) */
function toMinutes(t) { const p = t.split(":"); return (+p[0]) * 60 + (+p[1]); }

/* ---------- Weekly classes: created by an admin for each course, term and study level ----------
   A new course has none until the admin adds them. */
const Timetable = {
  all: function () {
    return Store.get("timetable", []);
  },
  save: function (list) { Store.set("timetable", list); }
};
function byTime(a, b) { return DAY_KEYS.indexOf(a.day) - DAY_KEYS.indexOf(b.day) || a.start.localeCompare(b.start); }
/* Teaching weeks a class runs in. first, last and every are only saved when they differ
   from "every week of the course" (a one-off class has the same first and last week). */
const TERM_WEEKS = 12;
function weeksOf(r) {
  const out = [], last = r.last || findCourse(r.course).weeks;
  for (let w = r.first || 1; w <= last; w += r.every || 1) out.push(w);
  return out;
}
function isOnce(r) { return weeksOf(r).length === 1; }
/* "weeks 1–7", "every 2 weeks" or "" when it runs every week */
function weeksLabel(r) {
  const w = weeksOf(r), all = findCourse(r.course).weeks;
  if (w.length === 1) return "week " + w[0] + " only";
  return [(r.every || 1) > 1 ? "every " + r.every + " weeks" : "", (r.first || 1) > 1 || (r.last || all) < all - (r.every || 1) + 1 || (r.last || all) > all ? "weeks " + w[0] + "–" + w[w.length - 1] : ""].filter(Boolean).join(", ");
}
function overlaps(a, b) {
  if (a.day !== b.day || a.start >= b.end || b.start >= a.end) return false;
  const other = weeksOf(b);
  return weeksOf(a).some(function (w) { return other.indexOf(w) !== -1; });
}
function roomOf(r) { return r.room || "Live video class"; }
/* In the student portal only classes for the student's own level count; elsewhere all of them */
let asLevel = ""; /* an admin page checking what one student's rules say */
function viewerLevel() { if (asLevel) return asLevel; const u = IN_DASH ? Session.user() : null; return u && u.role === "student" ? u.level : ""; }
/* Which study levels a course is timetabled for (any term): Diploma, Undergraduate, Postgraduate */
function studyLevelsOf(c) {
  const ids = {};
  Timetable.all().forEach(function (r) { if (r.course === c.id) (r.levels || []).forEach(function (l) { ids[l] = true; }); });
  return LEVELS.filter(function (l) { return ids[l.id]; }).map(function (l) { return l.id; });
}
function classesOf(c, term) {
  const level = viewerLevel();
  return Timetable.all().filter(function (r) { return r.course === c.id && r.term === (term || TERM.id) && (!level || r.levels.indexOf(level) !== -1); }).sort(byTime);
}
/* The regular classes; extra one-off classes only count when there is nothing else */
function regularOf(c, term) {
  const list = classesOf(c, term), weekly = list.filter(function (r) { return !isOnce(r); });
  return weekly.length ? weekly : list;
}
function classTime(c, term) {
  return regularOf(c, term).map(function (r) { const w = weeksLabel(r); return r.day + " " + r.start + "–" + r.end + (w ? " (" + w + ")" : ""); }).join(", ") || "No class times yet";
}
function noClasses(c, term) {
  const level = LEVELS.find(function (l) { return l.id === viewerLevel(); });
  return classesOf(c, term).length ? "" : c.code + " has no " + (level ? level.name + " " : "") + "classes in " + findTerm(term).name + ".";
}
function clashes(a, b, term) {
  const other = classesOf(b, term);
  return classesOf(a, term).some(function (x) { return other.some(function (y) { return overlaps(x, y); }); });
}

/* ignoreMine: the course's own status, whoever is looking (Admin dashboard) */
function courseStatus(course, ignoreMine) {
  const mine = ignoreMine ? null : enrolmentOf(course.id);
  if (mine && mine.status === "Enrolled") return { key: "enrolled", label: "Enrolled", tone: "success" };
  if (mine && mine.status === "Pending approval") return { key: "enrolled", label: "Awaiting approval", tone: "accent" };
  if (mine && mine.status === "Completed") return { key: "enrolled", label: "Completed", tone: "success" };
  if (mine) return { key: "enrolled", label: "Waitlisted", tone: "accent" };
  if (closedReason(course)) return { key: "closed", label: !isListed(course) ? "Not published" : enrolmentOpen() && course.fee === null ? "Opening soon" : enrolmentOpen() && noClasses(course, TERM.id) ? "Not running this term" : "Registration closed", tone: enrolmentOpen() && course.fee === null ? "info" : "danger" };
  if (course.enrolled >= course.capacity) return { key: "full", label: "Full – join waitlist", tone: "accent" };
  const left = course.capacity - course.enrolled;
  if (left <= 5) return { key: "few", label: plural(left, "seat") + " left", tone: "accent" };
  return { key: "open", label: "Open", tone: "primary" };
}

function checkRules(course, otherIds) {
  const problems = [];
  const done = Enrolments.ids();
  course.prereq.forEach(function (pid) {
    if (done.indexOf(pid) === -1 && otherIds.indexOf(pid) === -1) {
      const p = findCourse(pid);
      problems.push("Requires " + p.code + " " + p.title + " (completed or registered alongside).");
    }
  });
  otherIds.concat(Enrolments.inTerm(TERM.id)).forEach(function (oid) {
    if (oid === course.id) return;
    const other = findCourse(oid);
    if (other && clashes(course, other, TERM.id)) {
      problems.push("Timetable clash with " + other.code + " (" + classTime(other) + ").");
    }
  });
  if (courseStatus(course).key === "closed") problems.push(closedReason(course));
  return problems;
}

/* Everything in one term: planned and registered, except the given course */
function termIds(term, exceptId) {
  return Plan.inTerm(term).concat(Enrolments.inTerm(term)).filter(function (id) { return id !== exceptId; });
}
function clashFor(c, term) {
  return termIds(term || TERM.id, c.id).map(findCourse).find(function (o) { return clashes(c, o, term); }) || null;
}
/* The first problem with taking a course in the open term, in a few words (empty = fits) */
function shortIssue(c) {
  const other = clashFor(c);
  if (other) return "Clashes with " + other.code + ", " + classTime(other);
  const missing = missingPrereq(c, TERM.id);
  return missing ? "Needs " + missing.code + " first or alongside" : "";
}

/* ---------- Terms and the study plan ---------- */
function findTerm(id) { return TERMS.find(function (t) { return t.id === id; }) || null; }
function termState(t) {
  const now = todayISO();
  if (t.ends < now) return "finished";
  if (t.starts <= now) return "running";
  return t.id === TERM.id && enrolmentOpen() ? "open" : "later"; /* later = not released: plan only */
}
/* The term a teacher works on: the running one if the course (or any course) has classes in it, else the open one */
function teachingTerm(c) {
  const now = currentTerm();
  return now && Timetable.all().some(function (r) { return r.term === now.id && (!c || r.course === c.id); }) ? now : TERM;
}
function currentTerm() { return TERMS.find(function (t) { return termState(t) === "running"; }) || null; }
function termPosition(id) { return TERMS.findIndex(function (t) { return t.id === id; }); }
function groupOf(id) { return PROGRAM.groups.find(function (g) { return g.courses.indexOf(id) !== -1; }); }

/* A prerequisite counts when it's taken in the same term or an earlier one */
function missingPrereq(c, term) {
  const taken = Enrolments.all().concat(Plan.all().filter(function (p) { return p.term; }));
  const id = c.prereq.find(function (pid) {
    return !taken.some(function (x) { return x.id === pid && termPosition(x.term) <= termPosition(term); });
  });
  return id ? findCourse(id) : null;
}
/* Why a course can't be put in a term (empty = it can). Clashes are allowed but flagged. */
function cannotPlace(c, term) {
  const t = findTerm(term);
  if (!t) return "";
  if (!isListed(c)) return c.code + " isn't offered at the moment.";
  if (["open", "later"].indexOf(termState(t)) === -1) return "Registration for " + t.name + " has closed.";
  if (noClasses(c, term)) return noClasses(c, term);
  if (term === TERM.id && enrolmentOpen() && closedReason(c)) return closedReason(c) + " Try a later term.";
  if (termIds(term, c.id).length >= Load.limit(term)) return Load.full(term);
  return "";
}
/* Where a program course stands: completed, enrolled, waiting, planned, chosen or "" */
function programState(id) {
  const e = enrolmentOf(id);
  if (e) return e.status === "Completed" ? "completed" : isWaiting(e) ? "waiting" : "enrolled";
  const p = Plan.all().find(function (x) { return x.id === id; });
  return p ? (p.term ? "planned" : "chosen") : "";
}
/* How many to take: never more than there are to choose from */
function groupNeed(g) { return Math.min(g.need, g.courses.filter(function (id) { return isListed(findCourse(id)) || programState(id); }).length); }
/* Nothing to choose yet, and nothing chosen before */
function nothingToChoose() { return !listedCourses().length && !Enrolments.all().length && !Plan.all().length; }
function groupProgress(g) {
  const chosen = g.courses.filter(function (id) { return programState(id); });
  return { chosen: chosen.length, missing: Math.max(0, groupNeed(g) - chosen.length) };
}

/* ---------- Classes ---------- */
const DAY_KEYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function placeOf(c, term) { return classesOf(c, term).map(roomOf).filter(function (r, i, a) { return a.indexOf(r) === i; }).join("; ") || "To be announced"; }
function dateOf(r, week) { return addDays(findTerm(r.term).starts, (week - 1) * 7 + DAY_KEYS.indexOf(r.day)); }
/* A dated class keeps the key of its usual date, even after it has been moved */
function keyOf(r, week) { return r.course + "|" + dateOf(r, week) + (r.id === r.course + "-" + r.term ? "" : "|" + r.id); }
/* The dated classes of one weekly class. classChanges holds what differs for a single date:
   a teacher's note or cancellation, and an admin's new date, time or room. */
function datedClasses(r, changes) {
  const c = findCourse(r.course);
  return weeksOf(r).map(function (w) {
    const key = keyOf(r, w), own = changes[key] || null, usual = dateOf(r, w), x = chapterIn(c, w);
    const s = { key: key, row: r, course: c, date: usual, week: w, topic: w > c.weeks ? "Extra class" : x && chapterOut(x) ? x.title : "To be announced", start: r.start, end: r.end, kind: r.kind, levels: r.levels, room: r.room, own: own, change: null };
    if (own) {
      ["date", "start", "end", "room"].forEach(function (k) { if (own[k] !== undefined) s[k] = own[k]; });
      const moved = s.date !== usual || s.start !== r.start || s.end !== r.end;
      const says = [moved ? "Moved from " + formatDate(usual, { weekday: "short", day: "numeric", month: "short" }) + ", " + r.start + "–" + r.end + "." : "", !moved && s.room !== r.room ? "New place: " + roomOf(s) + "." : "", own.note || ""].filter(Boolean).join(" ");
      s.change = { cancelled: !!own.cancelled, note: says };
    }
    s.place = roomOf(s);
    return s;
  });
}
function sessionsFor(c, term) {
  const changes = Store.get("classChanges", {});
  return classesOf(c, term).reduce(function (list, r) { return list.concat(datedClasses(r, changes)); }, []);
}
/* The classes a person sees: their own courses, those they lead, or all of them (admin) */
function sessionsOf(user) {
  let list = [];
  if (user.role === "student") {
    Enrolments.all().filter(function (e) { return !isWaiting(e); }).forEach(function (e) { list = list.concat(sessionsFor(findCourse(e.id), e.term)); });
  } else {
    const mine = COURSES.filter(function (c) { return user.role === "admin" || user.leads.indexOf(c.id) !== -1; });
    TERMS.filter(function (t) { return termPosition(t.id) <= termPosition(TERM.id); }).forEach(function (t) {
      mine.forEach(function (c) { list = list.concat(sessionsFor(c, t.id)); });
    });
  }
  return list.sort(function (a, b) { return (a.date + a.start).localeCompare(b.date + b.start); });
}
function classesToday(user) { return sessionsOf(user).filter(function (s) { return s.date === todayISO() && !(s.change && s.change.cancelled); }); }

/* ---------- Course content: chapters and their lessons, written by teachers ----------
   A course has as many chapters as its teacher likes. They are spread evenly over the teaching weeks. */
const CONTENT_TYPES = {
  reading: { label: "Reading", icon: "file" },
  video: { label: "Video lesson", icon: "play" },
  forum: { label: "Discussion forum", icon: "chat" },
  link: { label: "Link", icon: "globe" },
  resource: { label: "Downloads", icon: "download" }
};
/* A chapter: { id, title, about, visible, from, items }. from: the day it opens by itself ("" = straight away)
   A lesson:  { id, type, title, text, url, rich, visible, draft, past, length, free, files }
   files: learning resources to download, [{ id, name, size, type }]. The files themselves are in js/files.js
   length: a video's running time in seconds, found when the teacher adds it, for the address in lengthOf. free: anyone can watch it on the course page
   rich: text uses the formatting in js/richtext.js. Older lessons are plain text.
   draft: changes to a lesson students can see, kept apart until the teacher publishes them.
   past: what students saw before, newest first. */
function contentOf(c) {
  return Store.get("content", {})[c.id] || (c.topics || []).map(function (t, i) { return { id: "w" + (i + 1), title: t, visible: true, items: [] }; });
}
function chapterOut(w) { return w.visible && (!w.from || w.from <= todayISO()); }
/* Which chapter a teaching week covers, and the first week of a chapter (i counts from 0) */
function chapterIn(c, week) { const list = contentOf(c); return list[Math.floor((week - 1) * list.length / c.weeks)] || null; }
function weekOfChapter(c, i) { const n = Math.max(1, contentOf(c).length); return Math[n > c.weeks ? "floor" : "ceil"](i * c.weeks / n) + 1; }
/* What students see: hidden chapters and lessons are left out. number = the chapter's place in the course */
function visibleContent(c) {
  return contentOf(c).map(function (w, i) { return Object.assign({ number: i + 1 }, w, { items: w.items.filter(function (x) { return x.visible; }) }); })
    .filter(chapterOut);
}
/* Progress, counted in lessons, as on Udemy. A chapter is done when all its lessons are,
   and a chapter without lessons is ticked off by hand (completed). e.lessons: the lessons done */
function progressOf(e) {
  const c = findCourse(e.id), weeks = visibleContent(c);
  const ids = (e.completed || []).map(function (w) { return typeof w === "number" ? "w" + (w + 1) : w; }); /* older data saved numbers */
  const seen = e.lessons || [];
  let total = 0, count = 0;
  const done = weeks.filter(function (w) {
    if (!w.items.length) { total++; if (ids.indexOf(w.id) !== -1) { count++; return true; } return false; }
    const ticked = ids.indexOf(w.id) !== -1, n = ticked ? w.items.length : w.items.filter(function (x) { return seen.indexOf(x.id) !== -1; }).length;
    total += w.items.length; count += n;
    return n === w.items.length;
  }).map(function (w) { return w.id; });
  const next = weeks.find(function (w) { return done.indexOf(w.id) === -1; }) || null;
  const nextItem = next ? next.items.find(function (x) { return seen.indexOf(x.id) === -1; }) || null : null;
  return { done: done, lessons: count, total: total, percent: total ? Math.round(count / total * 100) : 0, next: next, nextItem: nextItem };
}

/* ---------- Learning: where a student is in a course ----------
   Moodle-style rule a teacher can set: chapters open in order, each once the one before is done. */
const Learning = {
  rules: function (c) { return Object.assign({ inOrder: false }, Store.get("learnRules", {})[c.id]); },
  setRules: function (c, change) { setEntry("learnRules", c.id, Object.assign(this.rules(c), change)); },
  /* Why a chapter is still closed to this student ("" = open) */
  lock: function (c, w, e) {
    if (!this.rules(c).inOrder || !e) return "";
    const list = visibleContent(c), i = list.findIndex(function (y) { return y.id === w.id; }), done = progressOf(e).done;
    const before = list.slice(0, Math.max(0, i)).find(function (y) { return done.indexOf(y.id) === -1; });
    return before ? "Finish chapter " + before.number + " first" : "";
  },
  /* A lesson is done when it was ticked, or its whole chapter was (older progress) */
  isDone: function (e, itemId) {
    if (!e) return false;
    if ((e.lessons || []).indexOf(itemId) !== -1) return true;
    const c = findCourse(e.id), w = c && contentOf(c).find(function (y) { return y.items.some(function (x) { return x.id === itemId; }); });
    return !!w && (e.completed || []).map(function (k) { return typeof k === "number" ? "w" + (k + 1) : k; }).indexOf(w.id) !== -1;
  },
  setDone: function (courseId, itemId, on) {
    const list = Enrolments.all(), e = list.find(function (x) { return x.id === courseId; });
    if (!e) return;
    /* Unticking one lesson of a ticked chapter: the chapter's other lessons stay done */
    const c = findCourse(courseId), w = contentOf(c).find(function (y) { return y.items.some(function (x) { return x.id === itemId; }); });
    const ids = (e.completed || []).map(function (k) { return typeof k === "number" ? "w" + (k + 1) : k; });
    let had = e.lessons || [];
    if (w && ids.indexOf(w.id) !== -1) { had = had.concat(w.items.map(function (x) { return x.id; })); e.completed = ids.filter(function (k) { return k !== w.id; }); }
    e.lessons = had.filter(function (x, i) { return x !== itemId && had.indexOf(x) === i; }).concat(on ? itemId : []);
    Enrolments.save(list);
  },
  /* Where a video was left, and the last lesson opened in each course */
  position: function (itemId) { return Store.get("watch", {})[itemId] || 0; },
  keep: function (courseId, itemId, seconds) {
    if (seconds !== undefined) setEntry("watch", itemId, Math.floor(seconds));
    setEntry("lastLesson", courseId, itemId);
  },
  last: function (c) {
    const id = Store.get("lastLesson", {})[c.id], all = visibleContent(c).reduce(function (a, w) { return a.concat(w.items); }, []);
    return all.find(function (x) { return x.id === id; }) || null;
  },
  /* Notes a student writes beside a lesson, at a moment in the video */
  notes: function (itemId) { return Store.get("notes", {})[itemId] || []; },
  setNotes: function (itemId, list) { setEntry("notes", itemId, list.length ? list : null); }
};

/* Videos: a Mux playback ID or a stream.mux.com address plays in Mux Player. MP4, HLS,
   YouTube and Vimeo addresses work too. Anything else opens as a link. */
function videoOf(url) {
  const u = (url || "").trim();
  let m;
  if (!u) return null;
  if ((m = u.match(/^(?:mux:)?([A-Za-z0-9]{20,})$/)) || (m = u.match(/^https:\/\/(?:stream|player|image)\.mux\.com\/([A-Za-z0-9]{20,})/))) return { kind: "mux", id: m[1] };
  if ((m = u.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/))) return { kind: "youtube", id: m[1] };
  if ((m = u.match(/^https:\/\/(?:player\.)?vimeo\.com\/(?:video\/)?(\d+)/))) return { kind: "vimeo", id: m[1] };
  if (/^https:\/\/\S+\.m3u8(\?\S*)?$/i.test(u)) return { kind: "hls", src: u };
  if (/^https:\/\/\S+\.(mp4|webm|ogv|mov)(\?\S*)?$/i.test(u)) return { kind: "file", src: u };
  return null;
}
/* "12 min" for a video, "5 min read" for the rest */
/* A video's length in seconds, if it was found for the address the lesson has now */
function videoSeconds(x) { return x.type === "video" && x.length && (!x.lengthOf || x.lengthOf === (x.url || "").trim()) ? x.length : 0; }
function lessonLength(x) {
  if (videoSeconds(x)) return Math.max(1, Math.round(videoSeconds(x) / 60)) + " min";
  const n = typeof RichText !== "undefined" ? RichText.minutes(x.text, x.rich) : { words: 0 };
  return n.words > 60 ? n.minutes + " min read" : "";
}
function clockOf(seconds) { const s = Math.max(0, Math.floor(seconds)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); }

/* ---------- Payments: a hold now, taken when the request is approved ----------
   Like a card payment with manual capture: the fee is held when the student registers,
   charged when an admin approves the course, and released if it's rejected or withdrawn.
   A live system would do this on a server with Stripe. Nothing here leaves the browser,
   and no card number is kept: only the brand and the last 4 digits.
   A payment: { id, ref, at, method, card: { brand, last4 }, lines: [{ course, term, fee, status, at }] }
   status: held | paid | released | refunded | invoiced | waived */
const Payments = {
  all: function () { return Store.get("payments", []); },
  add: function (method, card, lines) {
    const p = { id: newId("p"), ref: "EE-" + Date.now().toString(36).toUpperCase().slice(-6), at: new Date().toISOString(), method: method, card: card || null, lines: lines.map(function (l) {
      return { course: l.id, term: l.term, fee: l.fee, status: method === "card" ? (l.fee ? "held" : "paid") : method === "invoice" ? "invoiced" : "waived", at: new Date().toISOString() };
    }) };
    Store.set("payments", [p].concat(this.all()));
    return p;
  },
  /* The latest payment line for a course this term */
  lineOf: function (courseId) {
    const p = this.all().find(function (x) { return x.lines.some(function (l) { return l.course === courseId; }); });
    return p ? { payment: p, line: p.lines.find(function (l) { return l.course === courseId; }) } : null;
  },
  set: function (courseId, from, to) {
    const list = this.all(), p = list.find(function (x) { return x.lines.some(function (l) { return l.course === courseId; }); });
    if (!p) return false;
    const l = p.lines.find(function (y) { return y.course === courseId; });
    if (from.indexOf(l.status) === -1) return false;
    l.status = to; l.at = new Date().toISOString();
    Store.set("payments", list);
    return true;
  },
  capture: function (courseId) { return this.set(courseId, ["held"], "paid"); },
  /* Rejected or withdrawn: a hold is released. Leaving before term starts refunds a paid fee */
  release: function (courseId) { return this.set(courseId, ["held"], "released") || (todayISO() < TERM.starts && this.set(courseId, ["paid"], "refunded")); },
  total: function (p, status) { return p.lines.filter(function (l) { return !status || status.indexOf(l.status) !== -1; }).reduce(function (s, l) { return s + l.fee; }, 0); }
};
const PAY_STATUS = { held: ["Held", "info"], paid: ["Paid", "success"], released: ["Hold released", ""], refunded: ["Refunded", ""], invoiced: ["Invoice to employer", "accent"], waived: ["Fee waived", "accent"] };

let idCount = 0; /* several can be made in the same millisecond */
function newId(prefix) { return prefix + Date.now().toString(36) + (idCount++).toString(36) + Math.random().toString(36).slice(2, 5); }

/* ---------- Online quizzes ---------- */
const Quizzes = {
  all: function () { return Store.get("quizzes", []); },
  find: function (id) { return this.all().find(function (q) { return q.id === id; }) || null; },
  save: function (quiz) {
    const list = this.all(), i = list.findIndex(function (q) { return q.id === quiz.id; });
    if (i === -1) list.push(quiz); else list[i] = quiz;
    Store.set("quizzes", list);
  },
  remove: function (id) {
    Store.set("quizzes", this.all().filter(function (q) { return q.id !== id; }));
    setEntry("quizAttempts", id, null);
    setEntry("quizRuns", id, null);
  },
  /* Shown quizzes in the student's approved courses */
  mine: function () { return this.all().filter(function (q) { const e = enrolmentOf(q.course); return quizShown(q) && e && e.status === "Enrolled"; }); },
  attempts: function (id) { return Store.get("quizAttempts", {})[id] || []; },
  run: function (id) { return Store.get("quizRuns", {})[id] || null; },
  best: function (id) { return this.attempts(id).reduce(function (b, a) { return !b || a.score / a.total > b.score / b.total ? a : b; }, null); },
  forAssessment: function (id) { return this.all().find(function (q) { return q.assessment === id; }) || null; }
};
/* A quiz in a hidden week is hidden too */
/* q.week is the id of the quiz's chapter */
function chapterHidden(q) { const w = contentOf(findCourse(q.course)).find(function (x) { return x.id === q.week; }); return !!w && !chapterOut(w); }
function quizShown(q) { return q.visible && q.questions.length > 0 && !chapterHidden(q); }
/* Hand in attempts whose time ran out while the student was away */
function settleQuizzes() {
  const runs = Store.get("quizRuns", {});
  Object.keys(runs).forEach(function (id) {
    if (!runs[id].ends || runs[id].ends > Date.now()) return;
    const q = Quizzes.find(id);
    if (q) finishQuiz(q, runs[id]); else setEntry("quizRuns", id, null);
  });
}
function quizPoints(questions) { return questions.reduce(function (n, q) { return n + q.points; }, 0); }
function plainAnswer(s) { return String(s || "").trim().toLowerCase().replace(/\s+/g, " "); }
function isRight(q, answer) {
  if (q.kind === "text") return q.accept.map(plainAnswer).indexOf(plainAnswer(answer)) !== -1;
  const picked = (answer || []).slice().sort().join();
  return picked !== "" && picked === q.correct.slice().sort().join();
}
/* Why a student can't start (empty = they can) */
function quizBlocked(quiz) {
  const used = Quizzes.attempts(quiz.id).length;
  if (Quizzes.run(quiz.id)) return "";
  if (!quizShown(quiz)) return "Your teacher has closed this quiz.";
  const e = enrolmentOf(quiz.course), term = e && findTerm(e.term);
  if (term && term.starts > todayISO()) return "This quiz opens when term starts on " + formatDate(term.starts) + ".";
  if (quiz.attempts && used >= quiz.attempts) return "You've used " + (quiz.attempts === 1 ? "your attempt" : "all " + quiz.attempts + " attempts") + ".";
  const mark = quiz.assessment && Store.get("marks", {})[quiz.assessment];
  return mark && !mark.auto ? "Your teacher has already marked this." : "";
}
/* Mark a finished attempt. A quiz that counts also fills in the assessment, best attempt first. */
function finishQuiz(quiz, run) {
  const score = run.questions.reduce(function (n, q) { return n + (isRight(q, run.answers[q.id]) ? q.points : 0); }, 0);
  const e = enrolmentOf(quiz.course);
  const task = quiz.assessment && e && assessmentsFor(e).find(function (a) { return a.id === quiz.assessment; });
  const attempt = { late: !!task && new Date(task.due + "T23:00:00") < new Date(), date: todayISO(), score: score, total: quizPoints(run.questions), answers: run.answers, questions: run.questions };
  setEntry("quizAttempts", quiz.id, Quizzes.attempts(quiz.id).concat(attempt));
  setEntry("quizRuns", quiz.id, null);
  if (task) tellTeacher(quiz.course, { key: "work-" + task.id, icon: "quiz", title: task.title + " finished", text: accountOf("student").name + " scored " + attempt.score + " of " + attempt.total + ". Marked automatically.", href: "assessments.html?open=" + task.id });
  if (task && (!task.mark || task.mark.auto)) {
    const best = Quizzes.best(quiz.id);
    setEntry("submissions", task.id, { date: todayISO(), text: "Online quiz: " + best.score + " of " + best.total + " points.", file: "", late: !!best.late });
    setEntry("marks", task.id, { mark: Math.round(best.score / best.total * task.weight * 2) / 2, feedback: "Marked automatically from your online quiz.", date: todayISO(), auto: true });
  }
  return attempt;
}

/* ---------- Assessments ---------- */
/* Statuses: todo, draft, late, submitted, marked */
function assessmentsFor(e) {
  const c = findCourse(e.id), subs = Store.get("submissions", {}), marks = Store.get("marks", {}), exts = Store.get("extensions", {}), drafts = Store.get("drafts", {});
  return ASSESSMENT_PLANS[c.id].map(function (a, i) {
    const id = c.id + "-" + (i + 1), ext = exts[id] || null;
    const due = addDays(findTerm(e.term).starts, (a[2] - 1) * 7 + 6 + (ext && ext.status === "Approved" ? ext.days : 0));
    const item = { id: id, course: c, title: a[0], type: a[1], week: a[2], weight: a[3], brief: a[4] || ASSESSMENT_BRIEFS[a[1]], due: due, part: i, submission: subs[id] || null, mark: marks[id] || null, extension: ext, draft: drafts[id] || "" };
    item.status = item.mark ? "marked" : item.submission ? "submitted" : new Date(due + "T23:00:00") < new Date() ? "late" : item.draft ? "draft" : "todo";
    return item;
  });
}
function myAssessments() {
  return Enrolments.all().filter(function (e) { return e.status === "Enrolled"; })
    .reduce(function (all, e) { return all.concat(assessmentsFor(e)); }, [])
    .sort(function (a, b) { return a.due.localeCompare(b.due) || a.id.localeCompare(b.id); });
}
function isOpenTask(a) { return ["todo", "draft", "late"].indexOf(a.status) !== -1; }
/* Change one entry of a saved object, e.g. setEntry("marks", "web101-1", {...}); null removes it */
function setEntry(store, key, value) {
  const all = Store.get(store, {});
  if (value === null) delete all[key]; else all[key] = value;
  Store.set(store, all);
}


/* ---------- Course load: how many courses a student takes in one term ----------
   Usually 4. Only an admin can raise it, for one term at a time and with a reason: a student
   repeating a failed course, or one who needs more to finish the degree on time. Students ask
   on the Register page; admins decide on the Students page. Saved as
   loadLimits { term: { limit, reason, note, by, at } } and loadRequests [{ id, term, want, reason, why, status, at, answer }]. */
const LOAD = { usual: 4, most: 6 };
const LOAD_REASONS = [
  ["repeat", "Repeating a failed course"],
  ["finish", "Needs it to finish the degree on time"],
  ["return", "Catching up after time away"],
  ["merit", "Strong results, able to take more"],
  ["other", "Something else"]
];
function reasonName(key) { const r = LOAD_REASONS.find(function (x) { return x[0] === key; }); return r ? r[1] : "Other"; }
const Load = {
  all: function () { return Store.get("loadLimits", {}); },
  of: function (term) { return this.all()[term || TERM.id] || null; },
  limit: function (term) { const o = this.of(term); return o ? o.limit : LOAD.usual; },
  /* The message when a term is full */
  full: function (term) { const n = this.limit(term), t = findTerm(term || TERM.id); return "You can take up to " + n + " courses in " + (t ? t.name : "a term") + "." + (n < LOAD.most ? " If you need more, ask an admin to raise your limit." : ""); },
  /* Admin only. limit LOAD.usual goes back to normal */
  set: function (term, limit, reason, note) {
    const all = this.all();
    if (limit <= LOAD.usual) delete all[term]; else all[term] = { limit: limit, reason: reason, note: note || "", by: Session.user() ? Session.user().name : "", at: new Date().toISOString() };
    Store.set("loadLimits", all);
  },
  requests: function () { return Store.get("loadRequests", []); },
  waiting: function () { return this.requests().filter(function (r) { return r.status === "waiting"; }); },
  lastFor: function (term) { return this.requests().filter(function (r) { return r.term === term; }).sort(function (a, b) { return b.at.localeCompare(a.at); })[0] || null; },
  ask: function (term, want, reason, why) {
    const r = { id: newId("load"), term: term, want: want, reason: reason, why: why, status: "waiting", at: new Date().toISOString() };
    Store.set("loadRequests", this.requests().filter(function (x) { return !(x.term === term && x.status === "waiting"); }).concat(r));
    return r;
  },
  /* yes: the limit to give; no: answer is the reason */
  answer: function (id, limit, answer) {
    const list = this.requests(), r = list.find(function (x) { return x.id === id; });
    if (!r) return null;
    r.status = limit ? "approved" : "declined"; r.answer = answer || ""; r.decided = new Date().toISOString();
    if (limit) { r.given = limit; this.set(r.term, limit, r.reason, answer); }
    Store.set("loadRequests", list);
    return r;
  },
  withdraw: function (id) { Store.set("loadRequests", this.requests().filter(function (x) { return x.id !== id; })); }
};

/* ---------- Finishing on time ----------
   A student has to finish the program by a set term (the account's finishBy; an admin can extend it).
   finishPlan() says how many program courses are left, how many places the remaining terms hold
   at the current limits, and how many a term it takes. */
function studentRecord() { const a = accountOf("student"); return Object.assign({ finishBy: a.finishBy, started: a.started }, Store.get("studentRecord", {})); }
function finishPlan() {
  const rec = studentRecord(), end = termPosition(rec.finishBy), from = termPosition(TERM.id);
  const terms = TERMS.filter(function (t, i) { return i >= from && i <= end; });
  const need = PROGRAM.groups.reduce(function (n, g) { return n + groupNeed(g); }, 0);
  /* Done: completed, or being taught in a term before the first one counted here */
  const done = PROGRAM.groups.reduce(function (n, g) { return n + g.courses.filter(function (id) { const e = enrolmentOf(id); return e && (e.status === "Completed" || (e.status === "Enrolled" && termPosition(e.term) < from)); }).length; }, 0);
  const left = Math.max(0, need - done), places = terms.reduce(function (n, t) { return n + Load.limit(t.id); }, 0);
  return { finishBy: findTerm(rec.finishBy), terms: terms, need: need, done: done, left: left, places: places, short: Math.max(0, left - places), perTerm: terms.length ? Math.ceil(left / terms.length) : left };
}

/* ---------- Reviews: stars and a few words from students in the course ----------
   reviews { courseId: [{ id, by, name, stars, text, at, reply: { name, text, at } }] } */
const Reviews = {
  of: function (courseId) { return (Store.get("reviews", {})[courseId] || []).slice().sort(function (a, b) { return b.at.localeCompare(a.at); }); },
  mine: function (courseId) { const me = accountOf("student").email; return this.of(courseId).find(function (r) { return r.by === me; }) || null; },
  summary: function (courseId) {
    const list = this.of(courseId), bars = [0, 0, 0, 0, 0];
    list.forEach(function (r) { bars[5 - r.stars]++; });
    return { count: list.length, average: list.length ? Math.round(list.reduce(function (s, r) { return s + r.stars; }, 0) / list.length * 10) / 10 : 0, bars: bars };
  },
  put: function (courseId, stars, text) {
    const all = Store.get("reviews", {}), me = accountOf("student"), list = (all[courseId] || []).filter(function (r) { return r.by !== me.email; }), old = this.mine(courseId);
    list.push({ id: old ? old.id : newId("rev"), by: me.email, name: me.name, stars: stars, text: text, at: new Date().toISOString(), edited: !!old, reply: old && old.reply || null });
    all[courseId] = list; Store.set("reviews", all);
  },
  remove: function (courseId, id) { const all = Store.get("reviews", {}); all[courseId] = (all[courseId] || []).filter(function (r) { return r.id !== id; }); Store.set("reviews", all); },
  reply: function (courseId, id, text) {
    const all = Store.get("reviews", {}), r = (all[courseId] || []).find(function (x) { return x.id === id; });
    if (!r) return;
    r.reply = text ? { name: (findCourse(courseId) || {}).teacher || Session.user().name, text: text, at: new Date().toISOString() } : null;
    Store.set("reviews", all);
  },
  /* Students who are in the course can review it */
  canWrite: function (courseId) { const e = enrolmentOf(courseId); return !!e && (e.status === "Enrolled" || e.status === "Completed"); }
};
/* Stars as text and pictures: the number is what screen readers hear */
function starsHTML(n, label) { let s = ""; for (let i = 1; i <= 5; i++) s += '<i class="star' + (n >= i ? " is-on" : n >= i - 0.5 ? " is-half" : "") + '"></i>'; return '<span class="stars" role="img" aria-label="' + (label || n + " out of 5 stars") + '">' + s + "</span>"; }

/* Everything this prototype saves, for "Delete all my demo data" */
const SAVED_KEYS = ["session", "dataVersion", "seededCourses", "brand", "activity", "courseInfo", "staff", "media", "builderForm", "goal", "plan", "cart", "enrolments", "announcements", "submissions", "drafts", "marks", "grades", "extensions", "classChanges", "courseEdits", "timetable", "schedPrefs", "enrolmentControl", "content", "quizzes", "quizAttempts", "quizRuns", "firstName", "teacherCourse", "navCollapsed", "calendarView", "learnRules", "watch", "lastLesson", "notes", "payments", "loadLimits", "loadRequests", "studentRecord", "reviews", "playerSide", "searchHistory"];
