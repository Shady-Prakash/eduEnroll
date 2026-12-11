/* eduEnroll – Admin dashboard: Requests (requests.html), Enrolment (enrolment.html) and Demand (demand.html).
   Teachers create the courses. An admin decides how people enrol: seats, fee, closing date, and who gets in. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const root = document.getElementById("dash-root");

  /* ---------- Home: what needs a decision, then requests ---------- */
  /* The first steps, until there is a published course with classes */
  function setup() {
    if (listedCourses().some(function (c) { return TERMS.some(function (t) { return !noClasses(c, t.id); }); })) return "";
    const bare = listedCourses().find(function (c) { return noClasses(c, TERM.id); }), unset = listedCourses().some(function (c) { return c.fee === null; });
    const steps = [["A teacher publishes a course", "Teachers create their own courses. You get a notification when one is published.", !!listedCourses().length, "teachers.html", "See teachers"], ["Set its seats and fee", "And the last day to register.", !!listedCourses().length && !unset, "enrolment.html", "Set up enrolment"],
      ["Add its class times", "Students can't register without them.", false, bare ? "schedule.html?term=" + TERM.id + "&new=" + bare.id : "", "Add classes"], ["Open enrolment", "For " + TERM.name + ".", enrolmentOpen(), "enrolment.html", "Open enrolment page"]];
    const now = steps.findIndex(function (s) { return !s[2]; });
    if (now === -1) return "";
    return panel("setup-title", "Get ready for students", '<ol class="setup">' + steps.map(function (s, i) {
      return '<li class="' + (s[2] ? "is-done" : i === now ? "is-now" : "") + '"><i aria-hidden="true">' + (s[2] ? icon("check") : i + 1) + "</i><div><strong>" + s[0] + (s[2] ? '<span class="visually-hidden">, done</span>' : "") + "</strong><span>" + s[1] + "</span></div>" + (i === now && s[3] ? '<a class="btn btn--sm" href="' + s[3] + '">' + s[4] + "</a>" : "") + "</li>";
    }).join("") + "</ol>");
  }
  function attention() {
    const list = [], shown = listedCourses();
    const empty = shown.filter(function (c) { return noClasses(c, TERM.id); }), full = shown.filter(function (c) { return !closedReason(c) && c.enrolled >= c.capacity; }), unset = shown.filter(function (c) { return c.fee === null; });
    function codes(x) { return x.slice(0, 4).map(function (c) { return c.code; }).join(", ") + (x.length > 4 ? " and " + (x.length - 4) + " more" : ""); }
    const more = Load.waiting();
    if (more.length) list.push(notice("award", plural(more.length, "request") + " to take more courses", "A student needs more than " + LOAD.usual + " courses in a term. Only an admin can raise the limit.", '<a class="btn btn--sm" href="students.html">Decide now</a>', "warn"));
    if (!enrolmentOpen()) list.push(notice("lock", "Enrolment is closed", "Students can't register for any course.", '<a class="btn btn--sm" href="enrolment.html">Open enrolment page</a>', "warn"));
    if (empty.length) list.push(notice("calendar", plural(empty.length, "course") + " without classes", codes(empty) + ". Students can't register until there are class times.", '<a class="btn btn--sm" href="schedule.html?term=' + TERM.id + "&new=" + empty[0].id + '">Add classes</a>', "warn"));
    if (full.length) list.push(notice("users", plural(full.length, "course") + " full", codes(full) + ". New students join the waitlist.", '<a class="btn btn--sm btn--ghost" href="enrolment.html">Change seats</a>', "warn"));
    if (unset.length) list.unshift(notice("key", plural(unset.length, "new course") + " to set up", codes(unset) + ". Set the seats and fee so students can register.", '<a class="btn btn--sm" href="enrolment.html">Set up enrolment</a>', "warn"));
    return '<div class="notices">' + (list.join("") || notice("check", "Nothing else needs you", TERM.name + " is open, and every course has classes and free seats.", "", "ok")) + "</div>";
  }
  function homeView() {
    const requests = Enrolments.waiting(), ready = requests.filter(function (r) { return !requestIssues(r).length; });
    const table = requests.length ? '<p class="hint">Each request is checked for clashes, prerequisites, class times and seats. Approving takes a held fee; rejecting releases it.</p>' + dataTable(["Learner", "Course", "Seats", "Requested", "Payment", "Check", "Decision"], requests.map(function (r) {
      const c = findCourse(r.id), issues = requestIssues(r), pay = Payments.lineOf(c.id), s = pay && PAY_STATUS[pay.line.status];
      return [learnerName(), courseName(c), c.enrolled + " of " + c.capacity + " taken", formatDate(r.date), pay ? badge(s[0] + (pay.line.status === "held" ? " " + money(pay.line.fee) : ""), s[1]) : '<span class="text-muted">None</span>', issues.length ? '<span class="req-check">' + issues.map(function (x) { return badge(x, "accent"); }).join("") + "</span>" : badge("Ready to approve", "success"),
        '<span class="row-actions"><button class="btn btn--sm' + (issues.length ? " btn--ghost" : "") + '" type="button" data-approve="' + c.id + '">Approve<span class="visually-hidden"> ' + c.code + '</span></button><button class="btn btn--sm btn--quiet" type="button" data-reject="' + c.id + '">Reject<span class="visually-hidden"> ' + c.code + "</span></button></span>"];
    })) : '<p class="text-muted">None waiting. New registrations appear here. To try it, log in as Student and register for a course.</p>';
    const first = setup();
    return (first || attention()) + (first && !requests.length ? "" : panel("req-title", "Registration requests", table, ready.length > 1 ? '<button type="button" class="btn btn--sm" data-approve-all>Approve ' + ready.length + " ready</button>" : "")) +
      (first ? "" : panel("class-title", "Next classes", nextClasses(3), '<a href="schedule.html">Timetable</a>'));
  }
  function approve(ids) {
    /* A waitlisted request only gets in if a seat has opened up */
    const full = ids.map(findCourse).find(function (c) { return enrolmentOf(c.id).status === "Waitlisted" && c.enrolled >= c.capacity; });
    if (full) { toast(full.code + " is still full (" + full.enrolled + "/" + full.capacity + "). Keep the learner on the waitlist.", "error"); return; }
    const codes = ids.map(function (id) { return findCourse(id).code; }).join(", ");
    undoable(["enrolments", "payments"], function () {
      Enrolments.save(Enrolments.all().map(function (x) { return ids.indexOf(x.id) === -1 ? x : Object.assign(x, { status: "Enrolled" }); }));
      ids.forEach(function (id) { Payments.capture(id); }); /* the held fee is taken now */
      Activity.tell("student", { icon: "check", title: "You're enrolled in " + codes, text: "Your registration was approved. Your classes are in your timetable.", href: ids.length === 1 ? "course.html?id=" + ids[0] : "student.html" });
      ids.forEach(function (id) { tellTeacher(id, { icon: "users", title: accountOf("student").name + " joined " + findCourse(id).code, text: "Approved by " + USER.name + ".", href: "class.html" }); });
    }, "Approved: the learner is now enrolled in " + codes + ".", function () { draw(true); });
  }
  /* The student is told why, and the course goes back to their study plan */
  function reject(c) {
    const issues = requestIssues(enrolmentOf(c.id)), reasons = issues.concat(["Course is full", "Prerequisite not met", "Payment details missing", "Other"]).filter(function (x, i, a) { return a.indexOf(x) === i; });
    const d = openDialog("Reject " + c.code + " for " + learnerName() + "?", '<form class="modal-form" novalidate>' + formField("r-why", "Reason", '<select id="r-why">' + optionList(reasons.map(function (r) { return [r, r]; }), reasons[0]) + "</select>") +
      formField("r-note", 'Message to the student <span class="optional">(optional)</span>', '<textarea id="r-note" maxlength="200" aria-describedby="r-note-err"></textarea>', "") + '<p class="hint">They see the reason, and the course goes back to their study plan.</p>' + dialogActions("Reject request").replace('class="btn" type="submit"', 'class="btn btn--danger" type="submit"') + "</form>");
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const why = d.querySelector("#r-why").value, note = d.querySelector("#r-note").value.trim();
      if (why === "Other" && !note) { checkFields(d, [["r-note", "Tell the student why."]]); return; }
      d.close();
      undoable(["enrolments", "plan", "payments"], function () {
        Enrolments.save(Enrolments.all().filter(function (x) { return x.id !== c.id; }));
        Payments.release(c.id);
        Plan.put(c.id, "");
        Activity.tell("student", { icon: "alert", title: c.code + " request not approved", text: (why === "Other" ? "" : why + ". ") + note + (note ? (/[.!?]$/.test(note) ? " " : ". ") : "") + "It's back in your study plan." + (Payments.lineOf(c.id) && Payments.lineOf(c.id).line.status === "released" ? " The held fee is released." : ""), href: "planner.html" });
      }, "Request for " + c.code + " rejected and the seat released.", function () { draw(true); }, "");
    });
  }

  /* Release or close registration. One term is open at a time. */
  function enrolmentView() {
    const open = enrolmentOpen(), next = TERMS.filter(function (t) { return t.starts > todayISO(); }), waiting = Enrolments.waiting().length;
    const top = '<section class="enrol-state' + (open ? " is-open" : "") + '" aria-labelledby="en-title">' + icon(open ? "check" : "lock") + '<div><h2 id="en-title">' + (open ? TERM.name + " is open for enrolment" : "Enrolment is closed") + "</h2><p>" +
      (open ? "Students can register until each course closes. Term starts on " + formatDate(TERM.starts) + "." : "Students can browse and plan, but can't register." + (waiting ? " You can still approve the " + plural(waiting, "request") + " you have." : "")) + "</p></div>" +
      (open ? '<button type="button" class="btn btn--danger" data-enrol="close">Close enrolment</button>' : next.length ? '<div class="enrol-release"><div class="field"><label for="en-term">Term</label><select id="en-term">' + optionList(next.map(function (t) { return [t.id, t.name]; }), TERM.id) + '</select></div><button type="button" class="btn" data-enrol="release">Release enrolment</button></div>' : "<p>No later term is set up.</p>") + "</section>";
    const shown = listedCourses(), writing = COURSES.length - shown.length;
    const more = writing ? '<p class="hint">' + plural(writing, "more course is", "more courses are") + " still being written. They appear here once their teacher publishes them.</p>" : "";
    if (!shown.length) return top + emptyState("No published courses yet", "Teachers create and publish courses. You then set the seats, fee and closing date here.", "") + more;
    const sum = function (key) { return shown.reduce(function (n, c) { return n + c[key]; }, 0); }, full = shown.filter(function (c) { return c.enrolled >= c.capacity; }).length;
    return top + kpis([[sum("enrolled"), "registrations"], [Math.round(sum("enrolled") / sum("capacity") * 100) + "%", "of seats filled"], [full, full === 1 ? "course full" : "courses full"]]) +
      panel("enc-title", "Course by course", dataTable(["Course", "Teacher", "Seats", "Fee", "Closes", "Enrolment", "Change"], shown.map(function (c) {
        const shut = closedReason(c), none = noClasses(c, TERM.id), name = '<span class="visually-hidden"> for ' + c.code + "</span>";
        const edit = '<button class="btn btn--sm' + (c.fee === null ? "" : " btn--ghost") + '" type="button" data-edit="' + c.id + '">' + (c.fee === null ? "Set up" : "Edit") + name + "</button>";
        return [courseName(c), escapeHTML(c.teacher), c.enrolled + " of " + c.capacity, c.fee === null ? "Not set" : money(c.fee), formatDate(c.closes),
          c.fee === null ? badge("New", "accent") : none ? badge("No classes", "accent") : badge(shut ? "Closed" : c.enrolled >= c.capacity ? "Open, waitlist only" : "Open", shut ? "danger" : "success"),
          '<span class="row-actions">' + edit + (c.fee === null ? "" : none ? '<a class="btn btn--sm" href="schedule.html?term=' + TERM.id + "&new=" + c.id + '">Add classes' + name + "</a>" : open ? '<button type="button" class="btn btn--sm btn--quiet" data-course="' + c.id + '">' + (shut ? "Open" : "Close") + '<span class="visually-hidden"> enrolment for ' + c.code + "</span></button>" : "") + "</span>"];
      })) + more);
  }
  function tellEnrolment(open) { Activity.tell("student", { key: "enrolment", icon: open ? "key" : "lock", title: "Registration for " + TERM.name + (open ? " is open" : " has closed"), text: open ? "Choose your courses and register." : "You can still plan ahead.", href: open ? "courses.html" : "planner.html" }); }
  function enrolmentClick(b) {
    const what = b.getAttribute("data-enrol");
    if (what === "close") {
      const waiting = Enrolments.waiting().length;
      confirmAction({
        title: "Close enrolment for " + TERM.name + "?", body: "Students won't be able to register for any course. " + (waiting ? plural(waiting, "request") + " already sent can still be approved. " : "") + "You can release it again at any time.", cancel: "Keep it open", action: "Close enrolment",
        onConfirm: function () { undoable(["enrolmentControl"], function () { setEnrolment({ open: false }); tellEnrolment(false); }, "Enrolment for " + TERM.name + " is closed.", function () { draw(true); }); }
      });
      return;
    }
    if (what === "release") {
      const id = document.getElementById("en-term").value;
      undoable(["enrolmentControl"], function () { setEnrolment({ term: id, open: true, courses: id === TERM.id ? enrolmentControl().courses : {} }); tellEnrolment(true); }, "Enrolment for " + findTerm(id).name + " is open.", function () { draw(true); });
      return;
    }
    const c = findCourse(b.getAttribute("data-course")), courses = enrolmentControl().courses, shut = !!closedReason(c);
    delete courses[c.id];
    setEnrolment({ courses: courses });
    if (shut !== !closedReason(c)) { courses[c.id] = shut; setEnrolment({ courses: courses }); } /* the date alone doesn't give the wanted result */
    toast(c.code + (shut ? " is open for enrolment." : " is closed for enrolment."), "success");
    draw();
    root.querySelector('[data-course="' + c.id + '"]').focus({ preventScroll: true });
  }

  /* Who wants a course in a term: registrations, plus the student's study plan */
  let demandTerm = "t2-2027";
  function demandView() {
    if (!listedCourses().length) return emptyState("No published courses yet", "Once students plan courses, this page compares the interest with your seats.", "");
    const rows = listedCourses().map(function (c) {
      const n = demandTerm === TERM.id ? c.enrolled : 0;
      return { c: c, n: n + (Plan.inTerm(demandTerm).indexOf(c.id) !== -1 ? 1 : 0), mine: Plan.inTerm(demandTerm).indexOf(c.id) !== -1 };
    }).sort(function (a, b) { return b.n / b.c.capacity - a.n / a.c.capacity; });
    const over = rows.filter(function (r) { return r.n > r.c.capacity; });
    return '<div class="field dash-picker"><label for="d-term">Term</label><select id="d-term">' + TERMS.filter(function (t) { return ["open", "later"].indexOf(termState(t)) !== -1; }).map(function (t) { return '<option value="' + t.id + '"' + (t.id === demandTerm ? " selected" : "") + ">" + t.name + "</option>"; }).join("") + "</select></div>" +
      (over.length ? notice("alert", plural(over.length, "course") + " may run out of seats", over.map(function (r) { return r.c.code; }).join(", ") + ". Add seats or a second class.", '<a class="btn btn--sm" href="enrolment.html">Change seats</a>', "warn") : notice("check", "Enough seats for every course", "Based on current study plans.", "", "ok")) +
      panel("dem-title", "Planned students and seats", '<p class="hint">Registrations and study plans saved in this browser.</p><ul class="demand">' + rows.map(function (r) {
        const pct = Math.round(r.n / r.c.capacity * 100);
        return '<li class="' + (pct > 100 ? "is-over" : "") + '"><div>' + courseName(r.c) + (r.mine ? " " + badge("In " + learnerName() + "'s plan", "info") : "") + "</div><span><b>" + r.n + "</b> planned, " + r.c.capacity + ' seats</span><div class="seats-bar' + (pct > 100 ? " is-full" : "") + '" aria-hidden="true"><span style="width:' + Math.min(100, pct) + '%"></span></div></li>';
      }).join("") + "</ul>");
  }

  function editCourse(c) {
    Pickers.set("e-date", { min: todayISO() < c.closes ? todayISO() : c.closes, note: function (d) { return daysBetween(d, TERM.starts) ? plural(daysBetween(d, TERM.starts), "day") + " before term starts" : "The day term starts"; } });
    const held = Math.max(1, c.enrolled);
    const d = openDialog((c.fee === null ? "Set up enrolment for " : "Enrolment for ") + c.code + " " + escapeHTML(c.title), '<form class="modal-form" novalidate>' + formField("e-fee", "Fee in dollars", '<input id="e-fee" type="number" min="0" max="5000" step="1" inputmode="numeric" value="' + (c.fee === null ? "" : c.fee) + '" aria-describedby="e-fee-hint e-fee-err">', "0 makes it free. The same fee is used in every term.") + '<div class="field"><label for="e-cap">Seats</label><input id="e-cap" type="number" min="' + held + '" max="200" step="1" value="' + c.capacity + '" aria-describedby="e-hint e-err"><span class="hint" id="e-hint">' + (c.enrolled ? plural(c.enrolled, "seat") + " taken, so this can\'t be lower." : "No seats are taken yet.") + '</span><span class="field-error" id="e-err"></span></div>' +
      '<div class="field"><label for="e-date">Registration closes</label><input id="e-date" type="date" max="' + TERM.starts + '" value="' + c.closes + '" aria-describedby="e-date-err"><span class="field-error" id="e-date-err"></span></div><div class="modal-actions"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn" type="submit">Save</button></div></form>');
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const cap = d.querySelector("#e-cap"), date = d.querySelector("#e-date"), fee = d.querySelector("#e-fee"), fresh = c.fee === null;
      const capBad = cap.value === "" || !cap.validity.valid, dateBad = !date.value || !date.validity.valid, feeBad = fee.value === "" || !fee.validity.valid;
      d.querySelector("#e-fee-err").textContent = feeBad ? "Enter a whole number from 0 to 5000." : "";
      fee.setAttribute("aria-invalid", String(feeBad));
      d.querySelector("#e-err").textContent = capBad ? "Enter a whole number from " + held + " to 200." : "";
      d.querySelector("#e-date-err").textContent = dateBad ? "Choose a date on or before " + formatDate(TERM.starts) + ", when term starts." : "";
      cap.setAttribute("aria-invalid", String(capBad)); date.setAttribute("aria-invalid", String(dateBad));
      if (feeBad || capBad || dateBad) { (feeBad ? fee : capBad ? cap : date).focus(); return; }
      const control = enrolmentControl().courses;
      if (control[c.id] === true) { delete control[c.id]; setEnrolment({ courses: control }); } /* from now on the date decides */
      const more = +cap.value > c.capacity && c.enrolled >= c.capacity, wait = enrolmentOf(c.id);
      if (+fee.value !== c.fee) CourseInfo.update(c.id, { fee: +fee.value });
      if (fresh) tellTeacher(c.id, { key: "enrol-" + c.id, icon: "key", title: c.code + " is set up for enrolment", text: plural(+cap.value, "seat") + ", " + money(+fee.value).toLowerCase() + (noClasses(c, TERM.id) ? ". Class times come next." : "."), href: "details.html?course=" + c.id });
      setEntry("courseEdits", editKey(c.id), { capacity: +cap.value, closes: date.value });
      if (more && wait && wait.status === "Waitlisted") Activity.tell("admin", { key: "seat-" + c.id, icon: "users", title: "A seat is free in " + c.code, text: accountOf("student").name + " is on the waitlist and can be approved.", href: "requests.html" });
      d.close();
      toast(c.code + " updated on the website and in the student portal.", "success");
      draw();
      setTimeout(function () { root.querySelector('[data-edit="' + c.id + '"]').focus(); }, 50);
    });
  }

  root.addEventListener("change", function (e) {
    if (e.target.id !== "d-term") return;
    demandTerm = e.target.value;
    draw();
    document.getElementById("d-term").focus();
  });

  root.addEventListener("click", function (e) {
    const enrol = e.target.closest("[data-enrol], [data-course]");
    if (enrol) { enrolmentClick(enrol); return; }
    const edit = e.target.closest("[data-edit]");
    if (edit) { editCourse(findCourse(edit.getAttribute("data-edit"))); return; }
    const btn = e.target.closest("[data-approve], [data-reject], [data-approve-all]");
    if (!btn) return;
    if (btn.hasAttribute("data-approve-all")) approve(Enrolments.waiting().filter(function (r) { return !requestIssues(r).length; }).map(function (r) { return r.id; }));
    else if (btn.hasAttribute("data-approve")) approve([btn.getAttribute("data-approve")]);
    else reject(findCourse(btn.getAttribute("data-reject")));
  });

  const draw = startDashboard({ requests: { html: homeView }, enrolment: { html: enrolmentView }, demand: { html: demandView } });
});
