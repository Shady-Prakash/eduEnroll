/* eduEnroll – Admin: Students (students.html)
   Who is studying, how many courses each can take in a term, and whether they'll finish on time.
   The usual limit is LOAD.usual (4). Only an admin can raise it, for one term, up to LOAD.most (6),
   for example for a student repeating a failed course or one who has to finish by a set term.
   This prototype has one student account; the page lists every student account there is. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");

  function students() { return ACCOUNTS.filter(function (a) { return a.role === "student"; }); }
  /* Terms a limit can still be changed for: open for registration or later */
  function openTerms() { return TERMS.filter(function (t) { return ["open", "later"].indexOf(termState(t)) !== -1; }); }
  function taken(term) { return termIds(term).length; }
  function shortDate(at) { return formatDate(isoOf(new Date(at)), { day: "numeric", month: "short" }); }
  function tell(note) { Activity.tell("student", Object.assign({ icon: "award", href: "register.html" }, note)); }

  /* ---------- Requests to take more courses ---------- */
  function requestCard(r) {
    const t = findTerm(r.term), s = students()[0], plan = finishPlan();
    return '<li class="load-req panel"><div class="load-req-head"><span class="avatar" aria-hidden="true">' + escapeHTML(initials(s.name)) + "</span><div><h3>" + escapeHTML(s.name) + ' asks for <b>' + r.want + " courses</b> in " + t.name + '</h3><p class="hint">' + escapeHTML(s.studentId) + ", sent " + shortDate(r.at) + ". Has " + taken(r.term) + " of " + Load.limit(r.term) + " now.</p></div></div>" +
      '<p class="load-why">' + badge(escapeHTML(reasonName(r.reason)), "accent") + "</p><blockquote>" + escapeHTML(r.why) + "</blockquote>" +
      (plan.need ? '<p class="hint">' + icon(plan.short ? "alert" : "check") + plan.left + " program courses left, " + plural(plan.terms.length, "term") + " until " + plan.finishBy.name + (plan.short ? ": not enough room at " + LOAD.usual + " a term." : ".") + "</p>" : "") +
      '<div class="load-req-do"><button type="button" class="btn btn--quiet" data-do="decline" data-id="' + r.id + '">Decline</button><button type="button" class="btn" data-do="approve" data-id="' + r.id + '">Approve ' + r.want + " courses</button></div></li>";
  }

  /* ---------- One student ---------- */
  function studentCard(s) {
    const plan = finishPlan(), rec = studentRecord(), held = Payments.all().reduce(function (n, p) { return n + Payments.total(p, ["held"]); }, 0);
    const rows = openTerms().map(function (t) {
      const o = Load.of(t.id), n = taken(t.id), max = Load.limit(t.id);
      return "<tr><th scope=\"row\">" + t.name + (t.id === TERM.id ? ' <span class="hint">(open now)</span>' : "") + "</th><td>" + n + " of " + max + (n >= max ? " " + badge("Full", "accent") : "") + "</td><td>" + (o ? badge("Raised to " + o.limit, "info") + '<small class="hint load-reason">' + escapeHTML(reasonName(o.reason)) + (o.note ? ": " + escapeHTML(o.note) : "") + "</small>" : '<span class="text-muted">Usual (' + LOAD.usual + ")</span>") + "</td>" +
        '<td><button type="button" class="btn btn--sm btn--ghost" data-do="limit" data-term="' + t.id + '">Change<span class="visually-hidden"> limit for ' + t.name + "</span></button></td></tr>";
    }).join("");
    const past = Load.requests().filter(function (r) { return r.status !== "waiting"; }).sort(function (a, b) { return b.at.localeCompare(a.at); });
    return '<article class="student-card panel" aria-labelledby="st-' + s.studentId + '"><div class="student-head"><span class="avatar avatar--lg" aria-hidden="true">' + escapeHTML(initials(s.name)) + '</span><div><h2 id="st-' + s.studentId + '">' + escapeHTML(s.name) + '</h2><p class="hint">' + escapeHTML(s.studentId) + " · " + escapeHTML(LEVELS.find(function (l) { return l.id === s.level; }).full) + "</p></div>" +
      (plan.short ? badge("May not finish on time", "accent") : plan.need ? badge("On track", "success") : "") + "</div>" +
      '<dl class="facts student-facts"><dt>Started</dt><dd>' + (findTerm(rec.started) ? findTerm(rec.started).name : "Before these records") + "</dd><dt>Must finish by</dt><dd>" + (plan.finishBy ? plan.finishBy.name : "Not set") + ' <button type="button" class="link-btn" data-do="finish">Change</button></dd>' +
      "<dt>Program</dt><dd>" + (plan.need ? plan.done + " of " + plan.need + " courses done, " + plan.left + " left" : "No program courses yet") + "</dd><dt>Room before finishing</dt><dd>" + plural(plan.places, "place") + " in " + plural(plan.terms.length, "term") + (plan.short ? ' <b class="text-danger">' + plan.short + " short</b>" : "") + "</dd>" +
      "<dt>Fees on hold</dt><dd>" + (held ? money(held) + ' <a href="payments.html">Payments</a>' : "None") + "</dd></dl>" +
      (plan.short ? notice("alert", "Needs about " + plan.perTerm + " courses a term", "To finish by " + plan.finishBy.name + ", raise the limit for a term, or extend the finish date.", '<button type="button" class="btn btn--sm" data-do="limit" data-term="' + TERM.id + '">Raise limit</button>', "warn") : "") +
      '<div class="table-wrap"><table><caption>Course load by term</caption><thead><tr><th scope="col">Term</th><th scope="col">Courses</th><th scope="col">Limit</th><th scope="col"><span class="visually-hidden">Change</span></th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      (past.length ? '<details class="load-history"><summary>Earlier requests (' + past.length + ')</summary><ul>' + past.map(function (r) {
        return "<li>" + badge(r.status === "approved" ? "Approved" : "Declined", r.status === "approved" ? "success" : "") + "<span>" + r.want + " courses in " + findTerm(r.term).name + ", " + escapeHTML(reasonName(r.reason).toLowerCase()) + ". " + (r.answer ? "“" + escapeHTML(r.answer) + "” " : "") + '<small class="hint">' + shortDate(r.decided || r.at) + "</small></span></li>";
      }).join("") + "</ul></details>" : "") + "</article>";
  }

  function html() {
    const list = students(), waiting = Load.waiting(), plan = finishPlan(), raised = openTerms().filter(function (t) { return Load.of(t.id); }).length;
    return kpis([[list.length, list.length === 1 ? "Student" : "Students"], [waiting.length, "Asking for more courses"], [raised, raised === 1 ? "Term with a raised limit" : "Terms with a raised limit"], [plan.short ? 1 : 0, "May not finish on time"]]) +
      (waiting.length ? '<section aria-labelledby="req-h"><h2 id="req-h" class="section-h">Requests to take more courses</h2><ul class="load-reqs">' + waiting.map(requestCard).join("") + "</ul></section>" : "") +
      list.map(studentCard).join("") +
      '<p class="hint">' + icon("award") + "The usual limit is " + LOAD.usual + " courses a term. You can raise it to " + LOAD.most + " for one term at a time, never below what the student already has. The student gets a notification either way.</p>";
  }

  /* ---------- Deciding ---------- */
  function limitDialog(term, r) {
    const t = findTerm(term), n = taken(term), now = Load.limit(term), o = Load.of(term), low = Math.max(LOAD.usual, n);
    const options = []; for (let i = low; i <= LOAD.most; i++) options.push([String(i), i + " courses" + (i === LOAD.usual ? " (usual)" : "")]);
    const pick = r ? r.want : o ? o.limit : Math.min(LOAD.most, Math.max(LOAD.usual + 1, finishPlan().perTerm));
    const d = openDialog((r ? "Approve: " : "Course limit, ") + t.name, '<form class="modal-form" novalidate>' + (r ? "<p>" + escapeHTML(students()[0].name) + " asked for " + r.want + ". They have " + plural(n, "course") + " in " + t.name + " now.</p>" : "<p>" + plural(n, "course") + " taken or planned. The limit can't go below that.</p>") +
      formField("m-limit", "Courses allowed in " + t.name, '<select id="m-limit">' + optionList(options, String(Math.max(low, pick))) + "</select>") +
      '<fieldset id="m-why-set"><legend>Reason</legend><div class="reason-list">' + LOAD_REASONS.map(function (x) { const on = r ? x[0] === r.reason : o ? x[0] === o.reason : x[0] === (finishPlan().short ? "finish" : "repeat"); return '<div class="choice"><input type="radio" name="m-why" id="m-' + x[0] + '" value="' + x[0] + '"' + (on ? " checked" : "") + '><label for="m-' + x[0] + '">' + x[1] + "</label></div>"; }).join("") + "</div></fieldset>" +
      formField("m-note", 'Message to the student <span class="optional">(optional)</span>', '<textarea id="m-note" rows="2" maxlength="200">' + escapeHTML(o && !r ? o.note : "") + "</textarea>", "For example: approved for this term only, as you repeat DATA210.") + dialogActions(r ? "Approve" : "Save limit") + "</form>");
    const sel = d.querySelector("#m-limit"), why = d.querySelector("#m-why-set");
    function sync() { why.hidden = +sel.value <= LOAD.usual; }
    sync(); sel.addEventListener("change", sync);
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const limit = +sel.value, reason = d.querySelector("[name=m-why]:checked").value, note = d.querySelector("#m-note").value.trim();
      if (limit < n) return;
      d.close();
      undoable(["loadLimits", "loadRequests"], function () {
        if (r) Load.answer(r.id, limit, note); else Load.set(term, limit, reason, note);
        if (r && limit !== r.want) Load.set(term, limit, reason, note);
        Activity.forget("load-" + term);
        tell(limit > LOAD.usual ? { key: "load-ok-" + term, icon: "check", title: "You can take " + limit + " courses in " + t.name, text: (note || reasonName(reason) + ".") + " This applies to " + t.name + " only." } : { key: "load-ok-" + term, title: "Your limit for " + t.name + " is back to " + LOAD.usual, text: note || "Set by an admin." });
      }, limit === now && !r ? "No change." : limit > LOAD.usual ? "Limit for " + t.name + " is now " + limit + "." : "Limit for " + t.name + " is back to " + LOAD.usual + ".", draw);
    });
  }
  function declineDialog(r) {
    const t = findTerm(r.term);
    const d = openDialog("Decline request", '<form class="modal-form" novalidate><p>' + escapeHTML(students()[0].name) + " keeps the usual limit of " + Load.limit(r.term) + " in " + t.name + ".</p>" +
      formField("x-note", "Tell them why", '<textarea id="x-note" rows="3" maxlength="200" aria-describedby="x-note-hint x-note-err"></textarea>', "For example: take DATA210 again in Term 2, when it runs at a time that suits you.") +
      dialogActions("Decline request").replace('class="btn" type="submit"', 'class="btn btn--danger" type="submit"') + "</form>");
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const note = d.querySelector("#x-note").value.trim();
      if (!checkFields(d, [["x-note", note.length < 5 ? "Give the student a reason." : ""]])) return;
      d.close();
      undoable(["loadRequests"], function () {
        Load.answer(r.id, 0, note);
        Activity.forget("load-" + r.term);
        tell({ key: "load-ok-" + r.term, icon: "alert", title: "Request for " + r.want + " courses not approved", text: note });
      }, "Request declined.", draw);
    });
  }
  function finishDialog() {
    const rec = studentRecord(), from = termPosition(TERM.id);
    const d = openDialog("Change the finish date", '<form class="modal-form" novalidate><p>The last term ' + escapeHTML(students()[0].name) + " can finish the program in. Extend it for an approved leave, illness or a reduced load.</p>" +
      formField("f-term", "Must finish by", '<select id="f-term">' + optionList(TERMS.filter(function (t, i) { return i >= from; }).map(function (t) { return [t.id, t.name]; }), rec.finishBy) + "</select>") + dialogActions("Save") + "</form>");
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const v = d.querySelector("#f-term").value;
      d.close();
      undoable(["studentRecord"], function () { Store.set("studentRecord", Object.assign(Store.get("studentRecord", {}), { finishBy: v })); tell({ key: "finish", icon: "calendar", title: "Finish by " + findTerm(v).name, text: "An admin changed the last term you can finish your program in.", href: "program.html" }); }, "Finish date is now " + findTerm(v).name + ".", draw);
    });
  }

  root.addEventListener("click", function (e) {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    const what = b.getAttribute("data-do"), r = Load.requests().find(function (x) { return x.id === b.getAttribute("data-id"); });
    if (what === "approve" && r) limitDialog(r.term, r);
    if (what === "decline" && r) declineDialog(r);
    if (what === "limit") limitDialog(b.getAttribute("data-term"), null);
    if (what === "finish") finishDialog();
  });
  const draw = startDashboard({ students: { html: html } });
  window.addEventListener("storage", function (e) { if ([DATA_PREFIX + "loadRequests", DATA_PREFIX + "loadLimits", DATA_PREFIX + "enrolments", DATA_PREFIX + "plan"].indexOf(e.key) !== -1) draw(); });
});
