/* ==========================================================================
   eduEnroll – shared site script
   Icons, formatting, course cards, weekly timetable, dialogs, messages and
   navigation. The data and the registration rules are in model.js.
   ========================================================================== */
"use strict";

/* Dashboard pages sit one folder down. Courses can only be chosen there; the
   public website shows the same cards and course pages to browse. */
const IN_DASH = document.body.classList.contains("dash");
const BASE = IN_DASH ? "../" : "";

/* ---------- Small helpers ---------- */
function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, function (ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
  });
}

function money(n) {
  return n === null ? "Fee to be set" : n === 0 ? "Free" : "$" + n.toLocaleString("en-AU");
}

function formatDate(iso, opts) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-AU", opts || { day: "numeric", month: "short", year: "numeric" });
}

function initials(name) {
  return name.replace(/^(Dr\.|Prof\.)\s*/, "").split(" ").map(function (p) { return p[0]; }).join("").slice(0, 2);
}

function today() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function plural(n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); }

/* Line icons, drawn inline so they also work when pages are opened from disk */
const ICONS = {
  eye: '<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  card: '<rect x="2.500" y="5" width="19" height="14" rx="2"/><path d="M2.500 10h19M6 15h4"/>',
  check: '<path d="m5 12.5 4.5 4.500L19 7.500"/>',
  alert: '<path d="M12 4 2.800 20h18.400zM12 10v4.500M12 17.300v.1"/>',
  home: '<path d="M4 11 12 4l8 7v9h-5.500v-6h-5v6H4z"/>',
  board: '<rect x="3.500" y="4" width="7" height="16" rx="1.500"/><rect x="13.500" y="4" width="7" height="10" rx="1.500"/>',
  award: '<circle cx="12" cy="9" r="5.500"/><path d="m8.500 13.500-1.500 7 5-2.500 5 2.500-1.500-7"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
  video: '<rect x="3" y="6" width="12.500" height="12" rx="2"/><path d="m15.500 10.500 5-3v9l-5-3"/>',
  left: '<path d="m14.500 6-6 6 6 6"/>',
  right: '<path d="m9.500 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  move: '<path d="M4 12h15M13.500 6.500 19 12l-5.500 5.500"/>',
  sort: '<path d="M8 4v16M8 20l-3.500-3.500M8 20l3.500-3.500M16 20V4M16 4l-3.500 3.500M16 4l3.500 3.500"/>',
  download: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4 20h16"/>',
  trash: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3"/>',
  dots: '<path d="M12 5v.1M12 12v.1M12 19v.1"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  repeat: '<path d="M5 11a7 7 0 0 1 12-4l2 2M19 4v5h-5M19 13a7 7 0 0 1-12 4l-2-2M5 20v-5h5"/>',
  grip: '<path d="M9 6v.1M15 6v.1M9 12v.1M15 12v.1M9 18v.1M15 18v.1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
  star: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  file: '<path d="M6 3h8l4 4v14H6zM9 12h6M9 16h6"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  chat: '<path d="M4 5h16v11h-9l-4 4v-4H4z"/>',
  book: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  form: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 13.500l2 2 4-4"/>',
  pencil: '<path d="m4 20 1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500"/>',
  users: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-4 2.500-6 6-6s6 2 6 6M16 4.800a3.500 3.500 0 0 1 0 6.400M17.500 14.300c2.300.8 3.500 2.800 3.500 5.700"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>',
  inbox: '<path d="M4 13 6.500 5h11L20 13v6H4zM4 13h5l1 2.500h4l1-2.500h5"/>',
  chart: '<path d="M3 20h18M6 16v-5M12 16V5M18 16V9"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.500 4 3.500 14 0 18M12 3c-3.500 4-3.500 14 0 18"/>',
  palette: '<path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800h2.200c1.600 0 2.800-1.300 2.800-3.200 0-5-3.800-8.800-8.500-8.800zM8 11v.1M11.500 7.500v.1M15.500 9v.1"/>',
  heading: '<path d="M6 5v14M18 5v14M6 12h12"/>',
  list: '<path d="M9.500 6H20M9.500 12H20M9.500 18H20M4.500 6v.1M4.500 12v.1M4.500 18v.1"/>',
  steps: '<path d="M10 6h10M10 12h10M10 18h10M4 4.500l1.500-1V9M4 15.500c0-2 3-2 3 0 0 1.200-3 2.500-3 4h3"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  image: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="m4 17 5-5 4 4 2.500-2.500L20 17M15.500 9v.1"/>',
  minus: '<path d="M4 12h16"/>',
  bold: '<path d="M7 5h6a3.500 3.500 0 0 1 0 7H7zM7 12h7a3.500 3.500 0 0 1 0 7H7z"/>',
  italic: '<path d="M10 5h7M7 19h7M14 5l-4 14"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  undo: '<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>',
  redo: '<path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h4"/>',
  logout: '<path d="M13 4H5v16h8M10 12h10M16.500 8.500 20 12l-3.500 3.500"/>',
  panel: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M9.500 4.500v15"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.500 2.500M15.500 15.500 18 18M18 6l-2.500 2.500M8.500 15.500 6 18"/>',
  cloud: '<path d="M7 18h10a4.500 4.500 0 0 0 .5-8.970A6 6 0 0 0 6.100 10.100 4 4 0 0 0 7 18z"/>',
  game: '<path d="M7 8h10a4 4 0 0 1 4 4.500l-.6 3.300a2.500 2.500 0 0 1-4.300 1.200L14.500 15h-5L8 17a2.500 2.500 0 0 1-4.400-1.200L3 12.500A4 4 0 0 1 7 8z"/><path d="M8 11v3M6.500 12.500h3M15.500 12h.01M17.500 13.500h.01"/>',
  phone: '<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
  "case": '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12.500h18"/>',
  rocket: '<path d="M14 4c3-1 6-1 6-1s0 3-1 6l-6 6-4-4z"/><path d="M9 11H5l3-3h4M13 15v4l3-3v-4M7 17c-1 1-2 3-2 3s2-1 3-2"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.500 9c-.5-1-1.500-1.500-2.500-1.500-1.500 0-2.500.8-2.500 2s1 1.700 2.500 2 2.500.8 2.500 2-1 2-2.500 2c-1 0-2-.5-2.500-1.500M12 6v1.500M12 16.500V18"/>',
  megaphone: '<path d="M4 10v4h3l7 4V6L7 10zM17.500 9a4 4 0 0 1 0 6M7 14l1 5h2.500l-1-4.500"/>',
  sprout: '<path d="M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2.500-5-6-5 0 3 2.500 5 6 5z"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.300-5.600L4 8.700M4 4v4.700h4.700M12 8v4l3 2"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
  quiz: '<path d="m4 7 1.500 1.500L8 6M4 16l1.500 1.500L8 15M12 7.500h8M12 16.500h8"/>'
};
function icon(name) { return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + "</svg>"; }

/* Study area -> colour class (see css/style.css) */
const CAT_CLASS = {};
CATEGORY_INFO.forEach(function (c) { CAT_CLASS[c.name] = c.cls; });
function catClass(c) { return "cat-" + (CAT_CLASS[categoryName(c.category)] || "web"); }

const DAY_NAMES = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" };

/* ---------- Weekly timetable ----------
   mode "pick": every course is a button that adds/removes it.
   mode "show": only the given courses, linking to their pages. */
function slotState(c) {
  const clash = clashFor(c);
  if (Enrolments.has(c.id)) return enrolmentOf(c.id).term === TERM.id ? "mine" : "taken";
  if (Cart.has(c.id)) return clash ? "clash" : "picked";
  if (courseStatus(c).key === "closed") return "closed";
  return clash ? "blocked" : "open";
}
function weekView(courses, mode) {
  const says = { mine: "your course", taken: "taken in another term", picked: "added", clash: "added, but clashes with another course", closed: "registration closed", blocked: "clashes with your selection", open: "" };
  const all = courses.reduce(function (list, c) { return list.concat(regularOf(c, TERM.id).map(function (r) { return Object.assign({ c: c }, r); })); }, []).sort(byTime);
  /* Hours shown: evenings on weekdays and daytime on Saturday, or wider when a class needs it */
  function hours(list, from, to) {
    return [Math.min.apply(null, [from].concat(list.map(function (r) { return Math.floor(toMinutes(r.start) / 60); }))), Math.max.apply(null, [to].concat(list.map(function (r) { return Math.ceil(toMinutes(r.end) / 60); })))];
  }
  const week = hours(all.filter(function (r) { return r.day !== "Sat"; }), 17, 21), sat = hours(all.filter(function (r) { return r.day === "Sat"; }), 10, 16);
  const step = week[1] - week[0] > 6 ? 3 : 1, marks = [];
  for (let h = week[0]; h < week[1]; h++) marks.push("<span>" + ((h - week[0]) % step ? "" : h + ":00") + "</span>");
  return '<div class="week' + (marks.length > 6 ? " week--long" : "") + '" style="--span:' + marks.length + '" role="group" aria-label="Weekly timetable"><div class="week-axis" aria-hidden="true"><div style="grid-template-columns:repeat(' + marks.length + ',minmax(0,1fr))">' + marks.join("") + "</div></div>" +
    Object.keys(DAY_NAMES).map(function (day) {
      const from = (day === "Sat" ? sat : week)[0], to = (day === "Sat" ? sat : week)[1];
      const lanes = [];
      all.filter(function (r) { return r.day === day; }).forEach(function (r) {
        const lane = lanes.find(function (l) { return !l.some(function (o) { return overlaps(o, r); }); });
        if (lane) lane.push(r); else lanes.push([r]);
      });
      const body = lanes.map(function (lane) {
        return '<div class="week-lane">' + lane.map(function (r) {
          const c = r.c, state = slotState(c);
          const x = (toMinutes(r.start) / 60 - from) / (to - from) * 100;
          const w = (toMinutes(r.end) - toMinutes(r.start)) / 60 / (to - from) * 100;
          const label = c.code + " " + c.title + ", " + r.kind.toLowerCase() + ", " + DAY_NAMES[day] + " " + r.start + " to " + r.end + (says[state] ? ", " + says[state] : "");
          const attrs = ' class="slot slot--' + state + " " + catClass(c) + '" style="--x:' + x.toFixed(2) + "%;--w:" + w.toFixed(2) + '%" aria-label="' + escapeHTML(label) + '" title="' + escapeHTML(label) + '"';
          const mark = state === "picked" ? icon("check") : state === "clash" ? icon("alert") : "";
          const inner = "<b>" + c.code + "</b> <span>" + escapeHTML(c.title) + "</span>" + mark;
          return mode === "pick" && ["mine", "taken", "closed"].indexOf(state) === -1
            ? '<button type="button" data-cart="' + c.id + '" aria-pressed="' + Cart.has(c.id) + '"' + attrs + ">" + inner + "</button>"
            : '<a href="course.html?id=' + c.id + '"' + attrs + ">" + inner + "</a>";
        }).join("") + "</div>";
      }).join("");
      return '<div class="week-day"><span class="week-name">' + day + '</span><div class="week-track" style="--hours:' + (to - from) + '">' + (body || '<span class="week-free">Free</span>') + "</div></div>";
    }).join("") + (all.some(function (r) { return r.day === "Sat"; }) ? '<p class="hint week-sat">Saturday runs from ' + sat[0] + ":00 to " + sat[1] + ":00.</p>" : "") + "</div>";
}

/* Draw the week into an element. On phones a long week opens at the evening, where most
   classes are, and stays where you scrolled it when it is drawn again. */
function drawWeek(el, courses, mode) {
  const old = el.querySelector(".week--long"), at = old ? old.scrollLeft : 9999;
  el.innerHTML = weekView(courses, mode);
  el.firstChild.scrollLeft = at;
}

/* ---------- Confirm dialog for actions that can't be undone ---------- */
function confirmAction(opts) {
  const d = document.createElement("dialog");
  d.className = "confirm";
  d.setAttribute("aria-labelledby", "confirm-title");
  d.innerHTML = '<form method="dialog"><h2 id="confirm-title">' + escapeHTML(opts.title) + "</h2><p>" + escapeHTML(opts.body) + "</p><div>" +
    '<button class="btn btn--ghost" value="no" autofocus>' + escapeHTML(opts.cancel) + '</button><button class="btn btn--danger" value="yes">' + escapeHTML(opts.action) + "</button></div></form>";
  document.body.appendChild(d);
  d.addEventListener("close", function () {
    const yes = d.returnValue === "yes";
    d.remove();
    if (yes) opts.onConfirm();
  });
  d.showModal();
}

/* ---------- Dialog for details and short forms ----------
   Native <dialog>: the browser keeps focus inside and Escape closes it.
   Any element with data-close closes it too. */
function openDialog(title, html, extraClass) {
  const d = document.createElement("dialog");
  d.className = "modal" + (extraClass ? " " + extraClass : "");
  d.setAttribute("aria-labelledby", "modal-title");
  d.innerHTML = '<div class="modal-head"><h2 id="modal-title" tabindex="-1" autofocus>' + title + '</h2><button class="icon-btn" type="button" data-close aria-label="Close">' + icon("close") + '</button></div><div class="modal-body">' + html + "</div>";
  document.body.appendChild(d);
  d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
  /* An error goes away as soon as you change the field */
  d.addEventListener("input", function (e) {
    const err = e.target.closest(".field") && e.target.closest(".field").querySelector(".field-error");
    if (err && err.textContent) { err.textContent = ""; e.target.setAttribute("aria-invalid", "false"); }
  });
  d.addEventListener("close", function () { d.remove(); });
  d.showModal();
  return d;
}

/* On phones, table rows turn into cards: copy each column heading onto its cells.
   Roles keep the table readable for screen readers when CSS changes its display. */
function stackTables(root) {
  root.querySelectorAll(".table-wrap table").forEach(function (t) {
    const heads = Array.prototype.map.call(t.querySelectorAll("thead th"), function (th) { th.setAttribute("role", "columnheader"); return th.textContent; });
    t.classList.add("stack");
    t.setAttribute("role", "table");
    t.querySelectorAll("thead, tbody").forEach(function (g) { g.setAttribute("role", "rowgroup"); });
    t.querySelectorAll("tr").forEach(function (tr) {
      tr.setAttribute("role", "row");
      tr.querySelectorAll("td").forEach(function (td, i) { td.setAttribute("role", "cell"); td.setAttribute("data-label", heads[i] || ""); });
    });
  });
}

/* ---------- Toast notifications (announced to screen readers) ---------- */
/* action: optional { label, run } button, such as Undo */
function toast(message, tone, action) {
  let region = document.querySelector(".toast-region");
  if (!region) {
    region = document.createElement("div");
    region.className = "toast-region";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    document.body.appendChild(region);
  }
  const el = document.createElement("div");
  el.className = "toast" + (tone ? " toast--" + tone : "");
  el.textContent = message;
  if (action) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = action.label;
    b.addEventListener("click", function () { el.remove(); action.run(); });
    el.appendChild(b);
  }
  region.appendChild(el);
  /* Only the latest change can be undone from a message, so older ones go */
  while (region.children.length > (action ? 1 : 2)) region.firstChild.remove();
  setTimeout(function () { el.remove(); }, action ? 9000 : 3800);
}

/* ---------- Undo for any change to saved data ----------
   keys: the saved entries that run() changes. after(): redraws the page, now and after Undo. */
function undoable(keys, run, message, after, tone) {
  const old = keys.concat("activity").map(function (k) { return [k, Store.get(k, null)]; });
  run();
  const now = keys.map(function (k) { return JSON.stringify(Store.get(k, null)); }).join();
  if (after) after();
  toast(message, tone === undefined ? "success" : tone, { label: "Undo", run: function () {
    if (keys.map(function (k) { return JSON.stringify(Store.get(k, null)); }).join() !== now) { toast("Something else has changed since then, so this can't be undone.", "error"); return; }
    old.forEach(function (x) { if (x[1] === null) Store.remove(x[0]); else Store.set(x[0], x[1]); });
    Object.assign(TERM, findTerm(enrolmentControl().term));
    updateCartCount();
    if (after) after();
    toast("Change undone.");
  } });
}

/* Each course gets a simple picture in its study area's colour */
function courseArt(c) {
  /* The study area's illustration (images/courses, drawn by tools/make-course-art.py) */
  const area = CAT_CLASS[categoryName(c.category)];
  if (area) return (IN_DASH ? "../" : "") + "images/courses/" + area + ".svg";
  /* A study area added later without a picture: its icon on a quiet tile, in the stylesheet's colours */
  const css = getComputedStyle(document.documentElement);
  const bg = css.getPropertyValue("--fill").trim() || "#eef1ef", tile = css.getPropertyValue("--surface").trim() || "#fff", line = css.getPropertyValue("--line").trim() || "#dde3df", ink = css.getPropertyValue("--ink-soft").trim() || "#3a4a42";
  const sign = (categoryInfo(c.category) || { icon: "book" }).icon;
  return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360"><rect width="640" height="360" fill="' + bg + '"/><rect x="250" y="110" width="140" height="140" rx="28" fill="' + tile + '" stroke="' + line + '" stroke-width="2"/><g transform="translate(278 138) scale(3.500)" fill="none" stroke="' + ink + '" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round">' + ICONS[sign] + "</g></svg>");
}

/* ---------- Course card: browse on the website, choose in the dashboard ---------- */
function courseCard(c) {
  /* c.preview: the card shown while a teacher writes a course */
  const status = c.preview ? { key: "open", label: "Open", tone: "primary" } : courseStatus(c, !IN_DASH);
  const inCart = IN_DASH && Cart.has(c.id);
  const left = c.capacity - c.enrolled;
  const mine = status.key === "enrolled", closed = status.key === "closed";
  const issue = c.preview || !IN_DASH || mine || closed ? "" : shortIssue(c);
  let action;
  if (!IN_DASH && !c.preview) {
    /* Website: the whole card opens the course (the title's link covers it), so this is a cue, not a second link */
    action = '<span class="card-cta" aria-hidden="true">' + (closed ? "See details" : "View course") + "<span class=\"cc-arrow\">" + icon("right") + "</span>" + "</span>";
  } else if (mine || c.preview) {
    action = '<a class="btn btn--sm btn--ghost" href="course.html?id=' + c.id + '">' + (mine ? "Go to course" : "See details") + '<span class="visually-hidden">: ' + escapeHTML(c.title) + "</span></a>";
  } else if (closed) {
    action = '<button class="btn btn--sm" type="button" disabled>Closed</button>';
  } else {
    action = '<button class="btn btn--sm' + (inCart ? " btn--picked" : "") + '" type="button" data-cart="' + c.id + '" aria-pressed="' + inCart + '">' +
      (inCart ? icon("check") + "Added" : left <= 0 ? "Join waitlist" : "Add course") + '<span class="visually-hidden">: ' + escapeHTML(c.title) + "</span></button>";
  }
  /* Top right of the card: the status when it needs attention ("open" is the normal case), otherwise the rating */
  const full = left <= 0 && !mine && !closed;
  const review = typeof Reviews !== "undefined" && c.id ? Reviews.summary(c.id) : null;
  const corner = mine || closed || full ? '<span class="badge badge--' + status.tone + '">' + (full ? "Full" : status.label) + "</span>"
    : review && review.count ? '<span class="cc-rating">' + icon("star") + '<span class="visually-hidden">Rated </span>' + review.average.toFixed(1) + '<small><span class="visually-hidden">, from </span>(' + review.count + '<span class="visually-hidden"> ' + (review.count === 1 ? "review" : "reviews") + "</span>)</small></span>"
    : "";
  /* Seats: a meter that fills as the course fills, so "almost full" is seen before it's read */
  const cap = +c.capacity || 0, taken = cap ? Math.min(100, Math.max(0, Math.round((cap - left) / cap * 100))) : 0;
  const seatTone = closed ? " is-closed" : left <= 0 ? " is-full" : left <= 5 ? " is-low" : "";
  const seats = closed ? (c.fee === null ? "Opening soon" : status.label !== "Registration closed" ? "No classes this term" : c.closes < todayISO() ? "Closed " + formatDate(c.closes, { day: "numeric", month: "short" }) : "Registration closed")
    : left <= 0 ? "Full · waitlist open" : left <= 5 ? "Only " + plural(left, "seat") + " left" : left === cap ? "All " + cap + " seats open" : left + " of " + cap + " seats left";
  const when = classTime(c) + (c.mode ? " · " + c.mode : "");
  const steps = { Beginner: 1, Intermediate: 2, Advanced: 3 }[c.level] || 0;
  const who = c.teacher || "";
  return '<article class="course-card ' + catClass(c) + (inCart ? " is-picked" : "") + (!IN_DASH && !c.preview ? " course-card--link" : "") + '">' +
    '<div class="cc-media"><img src="' + courseArt(c) + '" alt="" width="640" height="360" loading="lazy" decoding="async"></div>' +
    '<header class="cc-head"><span class="cc-icon">' + icon((categoryInfo(c.category) || { icon: "book" }).icon) + "</span>" +
    '<span class="cc-cat"><span class="cc-catname" title="' + escapeHTML(c.category || "") + '">' + escapeHTML(c.category || "Uncategorised") + '</span><span class="cc-code">' + escapeHTML(c.code || "") + "</span></span>" + corner + "</header>" +
    '<div class="course-body"><div class="cc-main">' +
    '<h3><a href="course.html?id=' + c.id + '">' + escapeHTML(c.title) + "</a></h3>" +
    '<p class="course-teacher">' + (who ? '<span class="cc-avatar" aria-hidden="true">' + escapeHTML(initials(who)) + "</span>with " + escapeHTML(who) : '<span class="cc-avatar" aria-hidden="true">?</span>Teacher to be named') + "</p>" +
    '<p class="course-sum">' + escapeHTML(c.summary) + "</p>" +
    '<p class="cc-when" title="' + escapeHTML(when) + '">' + icon(c.mode === "Online" ? "globe" : "clock") + '<span class="visually-hidden">Classes: </span><span>' + escapeHTML(when) + "</span></p>" +
    '<ul class="cc-facts">' +
    (c.level ? '<li class="cc-level" data-steps="' + steps + '"><span class="cc-steps" aria-hidden="true"><i></i><i></i><i></i></span>' + escapeHTML(c.level) + "</li>" : "") +
    (c.weeks ? "<li>" + icon("calendar") + plural(c.weeks, "week") + "</li>" : "") +
    "</ul>" +
    (issue ? '<div class="course-warn">' + icon("alert") + "<span>" + escapeHTML(issue) + "</span></div>" : "") +
    '</div><div class="cc-side">' +
    '<div class="cc-seats' + seatTone + '">' + (closed || !cap ? "" : '<span class="cc-meter" aria-hidden="true"><span style="width:' + taken + '%"></span></span>') + "<span>" + seats + "</span></div>" +
    '<div class="course-foot"><span class="price">' + money(c.fee) + "</span>" + action + "</div>" +
    "</div></div></article>";
}

/* Toggle a course in the registration cart from any card button */
function bindCartButtons(root, onChange) {
  root.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-cart]");
    if (!btn) return;
    const id = btn.getAttribute("data-cart");
    const course = findCourse(id);
    if (Cart.has(id)) {
      Cart.remove(id);
      toast(course.code + " removed.");
    } else {
      if (closedReason(course)) { toast(closedReason(course), "error"); return; }
      if (termIds(TERM.id, id).length >= Load.limit(TERM.id)) {
        toast(Load.full(TERM.id), "error");
        return;
      }
      Cart.add(id);
      const clash = clashFor(course);
      if (clash) toast(course.code + " added, but it clashes with " + clash.code + " (" + classTime(clash) + ").", "error");
      else toast(course.code + " added.", "success");
    }
    if (onChange) {
      onChange();
      /* The list is redrawn, so put keyboard focus back on the same button */
      const again = root.querySelector('[data-cart="' + id + '"]');
      if (again) again.focus({ preventScroll: true });
    }
  });
}

function updateCartCount() {
  if (typeof refreshNav === "function") refreshNav(); /* sidebar numbers, dashboard only */
  renderTray();
}

/* Bottom bar in the student dashboard: what's selected, any problem, and the next step */
function renderTray() {
  const old = document.querySelector(".tray");
  const courses = Cart.ids().map(findCourse).filter(Boolean);
  const wanted = courses.length && IN_DASH && enrolmentOpen() && (document.getElementById("course-list") || document.getElementById("enrol-box"));
  document.documentElement.style.setProperty("--tray-h", wanted ? "76px" : "0px");
  if (!wanted) { if (old) old.remove(); return; }
  const tray = old || document.createElement("section");
  tray.className = "tray";
  tray.setAttribute("aria-label", "Your selection");
  const fees = courses.reduce(function (s, c) { return s + c.fee; }, 0);
  const bad = courses.find(function (c) { return shortIssue(c); });
  tray.innerHTML = '<div class="container"><p><strong>' + plural(courses.length, "course") + " selected, " + money(fees).toLowerCase() + "</strong>" +
    (bad ? '<span class="tray-issue">' + bad.code + " " + shortIssue(bad).replace(/^./, function (l) { return l.toLowerCase(); }).replace(/,.*| first.*/, "") + "</span>"
      : "<span>" + courses.map(function (c) { return c.code; }).join(", ") + "</span>") +
    '</p><a class="btn btn--accent" href="register.html">' + (bad ? "Review" : "Register") + "</a></div>";
  if (!old) document.body.appendChild(tray);
}

/* ---------- Simple, accessible tabs (used on course + dashboard pages) ---------- */
function initTabs(container) {
  const tabs = Array.prototype.slice.call(container.querySelectorAll('[role="tab"]'));
  function select(tab) {
    tabs.forEach(function (t) {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { select(tab); });
    tab.addEventListener("keydown", function (e) {
      let next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === "Home") next = tabs[0];
      if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); select(next); next.focus(); }
    });
  });
}

/* ---------- Page chrome: nav toggle, year, newsletter ---------- */
document.addEventListener("DOMContentLoaded", function () {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
        toggle.focus();
      }
    });
  }

  /* Website: the "Log in" links lead to the dashboard once you're logged in */
  const user = Session.user();
  if (user && !IN_DASH) {
    document.querySelectorAll("[data-auth-link]").forEach(function (a) { a.textContent = "My dashboard"; a.href = "dashboard/index.html"; });
  }

  /* The open term is an admin's choice, so pages don't write it in the HTML */
  const words = {
    term: TERM.name,
    starts: formatDate(TERM.starts, { day: "numeric", month: "long" }),
    "cta-title": !listedCourses().length ? "Courses for " + TERM.name + " are coming soon" : enrolmentOpen() ? "Registration for " + TERM.name + " is open" : "Registration for " + TERM.name + " is closed",
    "cta-text": (!listedCourses().length ? "Term starts on " : enrolmentOpen() ? "Most courses close about a week before term starts on " : "You can still browse courses and plan ahead. Term starts on ") + formatDate(TERM.starts) + "."
  };
  document.querySelectorAll("[data-fill]").forEach(function (el) { el.textContent = words[el.getAttribute("data-fill")]; });
  document.querySelectorAll("[data-enrolment-notice]").forEach(function (el) {
    if (!enrolmentOpen()) el.innerHTML = '<p class="alert alert--info"><strong>Registration for ' + TERM.name + " is closed.</strong> " + (IN_DASH ? 'You can still <a href="planner.html">plan ahead</a>.' : "You can still look through the courses.") + "</p>";
  });

  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
  updateCartCount();

  const clearBtn = document.getElementById("clear-data");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      SAVED_KEYS.forEach(function (k) { Store.remove(k); });
      Store.set("sample", "off"); /* don't load the sample again on the next page: see js/demo-data.js */
      if (window.indexedDB) indexedDB.deleteDatabase("eduEnroll-files"); /* lesson resources, see js/files.js */
      Brand.refresh();
      document.querySelectorAll("[data-auth-link]").forEach(function (a) { a.textContent = "Log in"; a.href = "login.html"; });
      toast("All demo data has been deleted from this browser.", "success");
    });
  }

  const news = document.getElementById("newsletter-form");
  if (news) {
    news.addEventListener("submit", function (e) {
      e.preventDefault();
      const input = news.querySelector("input");
      if (!input.checkValidity()) {
        toast("Please enter a valid email address.", "error");
        input.focus();
        return;
      }
      toast("Thanks! You're on the list (demo only – nothing is sent).", "success");
      news.reset();
    });
  }
});

/* ---------- Motion on the website: sections ease in, figures count up, the header settles ----------
   Only with JavaScript and only when motion isn't turned down, so content is never hidden otherwise.
   Runs just after the page scripts, which add some of the content. */
document.addEventListener("DOMContentLoaded", function () {
  const header = document.querySelector(".site-header");
  if (header) {
    const onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
  /* A strip of every study area under the home hero. It's decoration (aria-hidden): the Explore menu has the same links */
  document.querySelectorAll("[data-marquee]").forEach(function (m) {
    const items = CATEGORY_INFO.map(function (c) { return '<span class="marquee-item cat-' + c.cls + '"><span class="marquee-icon">' + icon(c.icon) + "</span>" + c.name + "</span>"; }).join("");
    m.innerHTML = '<div class="marquee-track">' + items + items + "</div>";
  });
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* Website only: a thin bar shows how far down the page you are */
  if (!IN_DASH && !still) {
    const bar = document.createElement("div");
    bar.className = "scroll-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    const progress = function () { const h = document.documentElement.scrollHeight - innerHeight; bar.style.setProperty("--p", h > 0 ? Math.min(1, scrollY / h) : 0); };
    addEventListener("scroll", progress, { passive: true });
    addEventListener("resize", progress);
    progress();
  }
  /* A soft light follows the pointer across cards, and the hero photo tilts a little toward it */
  if (!still && matchMedia("(hover: hover)").matches) {
    document.addEventListener("pointermove", function (e) {
      const card = e.target.closest && e.target.closest(".course-card, .level-card, .tc-card, .why-card, .faculty-card");
      if (card) { const r = card.getBoundingClientRect(); card.style.setProperty("--mx", (e.clientX - r.left) + "px"); card.style.setProperty("--my", (e.clientY - r.top) + "px"); }
    }, { passive: true });
    const media = document.querySelector(".hero--home .hero-media");
    if (media) {
      media.addEventListener("pointermove", function (e) {
        const r = media.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        media.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg"); media.style.setProperty("--ry", (x * 8).toFixed(2) + "deg");
      });
      media.addEventListener("pointerleave", function () { media.style.setProperty("--rx", "0deg"); media.style.setProperty("--ry", "0deg"); });
    }
  }
  if (!("IntersectionObserver" in window) || still) return;
  setTimeout(function () {
    const els = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
    if (!els.length) return;
    els.forEach(function (el) { const sibs = Array.prototype.filter.call(el.parentNode.children, function (x) { return x.hasAttribute("data-reveal"); }); el.style.setProperty("--i", Math.min(sibs.indexOf(el), 6)); });
    document.documentElement.classList.add("reveal-on");
    function countUp(el) {
      el.querySelectorAll("[data-count]").forEach(function (b) {
        const to = +b.getAttribute("data-count"), t0 = performance.now();
        if (!(to > 1)) return;
        (function step(t) { const k = Math.min(1, (t - t0) / 900), v = Math.round(to * (1 - Math.pow(1 - k, 3))); b.textContent = v.toLocaleString("en-AU"); if (k < 1) requestAnimationFrame(step); })(t0);
      });
    }
    const io = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (!e.isIntersecting) return; e.target.classList.add("is-in"); countUp(e.target); io.unobserve(e.target); });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    els.forEach(function (el) { io.observe(el); });
  }, 0);
});
