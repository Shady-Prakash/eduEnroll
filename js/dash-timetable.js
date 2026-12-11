/* eduEnroll – Timetable (timetable.html), shared by the student and teacher portals.
   Students see their own classes, teachers the courses they lead. Admins use schedule.html.
   Teachers can cancel a class or leave a note; students see it here and on My learning. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");
  const HOUR = 56; /* px, matches --hour in dashboard.css */
  let view = Store.get("calendarView", window.innerWidth < 700 ? "day" : "week");
  let day = todayISO();
  let filter = "";

  function hour12(t) {
    const p = t.split(":"), h = +p[0];
    return (h % 12 || 12) + (p[1] === "00" ? "" : ":" + p[1]) + (h < 12 ? "am" : "pm");
  }
  function times(s) { /* 6–8pm, 10am–12pm */
    const a = hour12(s.start), b = hour12(s.end);
    return (a.slice(-2) === b.slice(-2) ? a.slice(0, -2) : a) + "–" + b;
  }
  function monday(iso) { return addDays(iso, -((new Date(iso + "T00:00:00").getDay() + 6) % 7)); }
  function range() { return view === "day" ? [day] : DAY_KEYS.map(function (k, i) { return addDays(monday(day), i); }); }
  function sessions() { return sessionsOf(USER).filter(function (s) { return !filter || s.course.id === filter; }); }
  function cancelled(s) { return !!(s.change && s.change.cancelled); }

  function rangeLabel(days) {
    if (days.length === 1) return formatDate(days[0], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return formatDate(days[0], { day: "numeric", month: "short" }) + " – " + formatDate(days[6]);
  }
  function termLabel(days) {
    const t = TERMS.find(function (x) { return x.starts <= days[days.length - 1] && x.ends >= days[0]; });
    if (!t) return "Between terms";
    return t.name + ", teaching week " + Math.max(1, Math.floor(Math.round((new Date(days[0] + "T00:00:00") - new Date(t.starts + "T00:00:00")) / 86400000) / 7) + 1);
  }

  /* Classes at the same time sit side by side */
  function lanes(list) {
    const cols = [];
    list.forEach(function (s) {
      const free = cols.find(function (l) { return l[l.length - 1].end <= s.start; });
      if (free) free.push(s); else cols.push([s]);
    });
    return cols;
  }
  function eventHTML(s, i, n, from) {
    const top = (toMinutes(s.start) / 60 - from) * HOUR, height = (toMinutes(s.end) - toMinutes(s.start)) / 60 * HOUR;
    return '<button type="button" class="cal-event ' + catClass(s.course) + (cancelled(s) ? " is-cancelled" : "") + '" data-session="' + s.key + '" style="top:' + (top + 2) + "px;height:" + (height - 4) + "px;left:calc(" + (i / n * 100) + "% + 3px);width:calc(" + (100 / n) + '% - 6px)">' +
      "<span>" + times(s) + "</span><strong>" + s.course.code + '</strong><span class="cal-more">' + (cancelled(s) ? "Cancelled" : view === "day" ? escapeHTML(s.course.title) + ", week " + s.week : "Week " + s.week) + "</span>" +
      (cancelled(s) ? "" : '<span class="cal-place">' + icon(s.room ? "pin" : "video") + "<span>" + escapeHTML(s.place) + "</span></span>") + "</button>";
  }

  function grid(days, list) {
    const from = Math.min.apply(null, list.map(function (s) { return Math.floor(toMinutes(s.start) / 60); })) - 1;
    const to = Math.max.apply(null, list.map(function (s) { return Math.ceil(toMinutes(s.end) / 60); })) + 1;
    const hours = [];
    /* A day with overlapping classes gets a wider column */
    const widths = days.map(function (d) { const n = Math.max(1, lanes(list.filter(function (s) { return s.date === d; })).length); return "minmax(" + n * 104 + "px, " + n + "fr)"; });
    for (let h = from; h < to; h++) hours.push(h);
    return '<div class="cal-scroll" tabindex="0" role="group" aria-label="Classes, ' + rangeLabel(days) + '"><div class="cal cal--' + view + '" style="grid-template-columns:58px ' + (view === "day" ? "minmax(0, 1fr)" : widths.join(" ")) + '">' +
      '<div class="cal-axis" aria-hidden="true"><div class="cal-day-head"></div>' + hours.map(function (h) { return "<div>" + (h === from ? "" : hour12(h + ":00")) + "</div>"; }).join("") + "</div>" +
      days.map(function (d) {
        const cols = lanes(list.filter(function (s) { return s.date === d; }));
        const names = formatDate(d, { weekday: "short" });
        return '<section class="cal-day' + (d === todayISO() ? " is-today" : "") + '" aria-label="' + formatDate(d, { weekday: "long", day: "numeric", month: "long" }) + (d === todayISO() ? ", today" : "") + '"><div class="cal-day-head" aria-hidden="true">' + names + "<b>" + new Date(d + "T00:00:00").getDate() + "</b></div>" +
          '<div class="cal-track" style="height:' + hours.length * HOUR + 'px">' + cols.map(function (l, i) { return l.map(function (s) { return eventHTML(s, i, cols.length, from); }).join(""); }).join("") + "</div></section>";
      }).join("") + "</div></div>";
  }

  function html() {
    const days = range(), all = sessions();
    const list = all.filter(function (s) { return days.indexOf(s.date) !== -1; });
    const running = list.filter(function (s) { return !cancelled(s); });
    const hours = running.reduce(function (n, s) { return n + (toMinutes(s.end) - toMinutes(s.start)) / 60; }, 0);
    const next = all.find(function (s) { return s.date > days[days.length - 1]; });
    const courses = COURSES.filter(function (c) { return sessionsOf(USER).some(function (s) { return s.course.id === c.id; }); });
    function seg(v, label, ic) { return '<button type="button" data-cal-view="' + v + '" aria-pressed="' + (view === v) + '">' + icon(ic) + label + "</button>"; }
    return '<div class="cal-bar"><div class="cal-move"><button class="btn btn--sm btn--ghost btn--icon" type="button" data-go="-1" aria-label="Previous ' + view + '">' + icon("left") + '</button><button class="btn btn--sm btn--ghost btn--icon" type="button" data-go="1" aria-label="Next ' + view + '">' + icon("right") + '</button><button class="btn btn--sm btn--ghost" type="button" data-go="0">Today</button></div>' +
      '<h2 id="cal-range" aria-live="polite">' + rangeLabel(days) + "</h2>" +
      '<div class="segmented" role="group" aria-label="View">' + seg("day", "Day", "calendar") + seg("week", "Week", "board") + "</div></div>" +
      '<div class="cal-tools"><div class="field"><label for="cal-date">Go to date</label><input id="cal-date" type="date" value="' + day + '"></div>' +
      (courses.length > 1 ? '<div class="field"><label for="cal-course">Course</label><select id="cal-course"><option value="">All courses</option>' + courses.map(function (c) { return '<option value="' + c.id + '"' + (c.id === filter ? " selected" : "") + ">" + c.code + " " + escapeHTML(c.title) + "</option>"; }).join("") + "</select></div>" : "") +
      '<p class="hint">' + termLabel(days) + "<br>" + plural(running.length, "class", "classes") + ", " + plural(hours, "hour") + "</p></div>" +
      (list.length ? grid(days, list) : '<div class="empty-state"><h2>No classes ' + (view === "day" ? "on this day" : "this week") + "</h2><p>" + (next ? "The next one is " + next.course.code + " on " + longDate(next.date) + "." : "Nothing is scheduled after this date.") + "</p>" + (next ? '<div class="actions actions--center"><button class="btn" type="button" data-date="' + next.date + '">Go to next class</button></div>' : "") + "</div>") +
      (ROLE === "student" && all.length ? '<p class="cal-foot"><button class="btn btn--sm btn--ghost" type="button" id="cal-export">' + icon("download") + "Add to my calendar app</button></p>" : "");
  }

  /* ---------- One class ---------- */
  function openSession(key) {
    const s = sessionsOf(USER).find(function (x) { return x.key === key; });
    const c = s.course, ch = s.change, told = s.own && (s.own.note || s.own.cancelled);
    const d = openDialog(c.code + " " + escapeHTML(c.title),
      (ch ? notice("alert", ch.cancelled ? "This class is cancelled" : "This class has changed", escapeHTML(ch.note || "No reason given."), "", "warn") : "") +
      '<dl class="facts"><dt>When</dt><dd>' + longDate(s.date) + ", " + times(s) + "</dd><dt>Where</dt><dd>" + escapeHTML(s.place) + "</dd><dt>Topic</dt><dd>Week " + s.week + ", " + escapeHTML(s.topic) + "</dd><dt>Teacher</dt><dd>" + c.teacher + "</dd><dt>Type</dt><dd>" + s.kind + (ROLE === "student" ? "" : ", " + LEVELS.filter(function (l) { return s.levels.indexOf(l.id) !== -1; }).map(function (l) { return l.name; }).join(", ")) + "</dd></dl>" +
      (ROLE === "student" ? '<div class="modal-actions"><a class="btn" href="course.html?id=' + c.id + '">Open course</a></div>' : "") +
      (ROLE === "teacher" ? '<form id="change-form" class="modal-form"><h3>Change this class</h3><div class="field"><label for="ch-note">Message to students</label><textarea id="ch-note" maxlength="200" aria-describedby="ch-err">' + escapeHTML(s.own && s.own.note || "") + '</textarea><span class="field-error" id="ch-err"></span></div>' +
        '<div class="choice"><input type="checkbox" id="ch-cancel"' + (cancelled(s) ? " checked" : "") + '><label for="ch-cancel">Cancel this class</label></div>' +
        '<div class="modal-actions">' + (told ? '<button class="btn btn--ghost" type="button" id="ch-clear">Remove change</button>' : "") + '<button class="btn" type="submit">Save</button></div></form>' : ""));
    if (ROLE !== "teacher") return;
    /* An admin may have moved this class: keep that when the teacher's message changes */
    function save(value, message) {
      const moved = {};
      ["date", "start", "end", "room"].forEach(function (k) { if (s.own && s.own[k] !== undefined) moved[k] = s.own[k]; });
      const next = Object.assign(moved, value);
      setEntry("classChanges", key, Object.keys(next).length ? next : null); d.close(); toast(message, "success"); draw(); focusOn('[data-session="' + key + '"]'); }
    d.querySelector("#change-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const note = d.querySelector("#ch-note").value.trim(), off = d.querySelector("#ch-cancel").checked;
      if (!note) { d.querySelector("#ch-err").textContent = "Tell students what has changed."; d.querySelector("#ch-note").focus(); return; }
      tellStudent(c.id, { key: "class-" + key, icon: "calendar", title: c.code + (off ? " class cancelled" : " class note"), text: longDate(s.date) + ", " + times(s) + ". " + note, href: "timetable.html" });
      save({ cancelled: off, note: note }, off ? "Class cancelled. Students will see your message." : "Note saved. Students will see it.");
    });
    if (told) d.querySelector("#ch-clear").addEventListener("click", function () { Activity.forget("class-" + key); save(null, "Change removed. The class runs as planned."); });
  }

  /* Download every class as an .ics file, which calendar apps can open */
  function exportCalendar() {
    function stamp(date, time) { return date.replace(/-/g, "") + "T" + time.replace(":", "") + "00"; }
    const now = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const list = sessionsOf(USER).filter(function (s) { return s.date >= todayISO() && !cancelled(s); });
    if (!list.length) { toast("You have no more classes to add."); return; }
    const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//eduEnroll//Timetable//EN"].concat(list.reduce(function (out, s) {
      return out.concat("BEGIN:VEVENT", "UID:" + s.key.replace(/\|/g, "-") + "@eduenroll.example", "DTSTAMP:" + now, "DTSTART;TZID=Australia/Sydney:" + stamp(s.date, s.start), "DTEND;TZID=Australia/Sydney:" + stamp(s.date, s.end),
        "SUMMARY:" + s.course.code + " " + s.course.title.replace(/([,;])/g, "\\$1"), "LOCATION:" + s.place.replace(/([\\,;])/g, "\\$1"), "END:VEVENT");
    }, []), "END:VCALENDAR").join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
    a.download = "eduenroll-timetable.ics";
    a.click();
    URL.revokeObjectURL(a.href);
    toast(plural(list.length, "class", "classes") + " saved to eduenroll-timetable.ics. Open the file to add them.", "success");
  }

  function focusOn(sel) { const el = root.querySelector(sel); if (el) el.focus({ preventScroll: true }); }
  root.addEventListener("click", function (e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-session")) openSession(b.getAttribute("data-session"));
    else if (b.hasAttribute("data-go")) {
      const n = +b.getAttribute("data-go");
      day = n ? addDays(day, n * (view === "day" ? 1 : 7)) : todayISO();
      draw(); focusOn('[data-go="' + n + '"]');
    } else if (b.hasAttribute("data-cal-view")) {
      view = b.getAttribute("data-cal-view"); Store.set("calendarView", view);
      draw(); focusOn('[data-cal-view="' + view + '"]');
    } else if (b.hasAttribute("data-date")) { day = b.getAttribute("data-date"); draw(); focusOn(".cal-event"); }
    else if (b.id === "cal-export") exportCalendar();
  });
  root.addEventListener("change", function (e) {
    if (e.target.id === "cal-date" && e.target.value) day = e.target.value;
    else if (e.target.id === "cal-course") filter = e.target.value;
    else return;
    draw(); focusOn("#" + e.target.id);
  });

  Pickers.set("cal-date", {
    dot: function (d) { return sessions().some(function (s) { return s.date === d && !cancelled(s); }); },
    note: function (d) { const n = sessions().filter(function (s) { return s.date === d && !cancelled(s); }).length; return n ? plural(n, "class", "classes") : "No classes"; }
  });
  const draw = startDashboard({ timetable: { html: html } });
});
