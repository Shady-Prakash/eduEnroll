/* eduEnroll – Study planner (planner.html) and My program (program.html).
   Both edit the same study plan. The open term's column is also the Register list,
   so a course is only ever chosen in one place. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");
  let search = "";
  const folded = {}; /* column id -> true when collapsed; terms you can't change start collapsed */
  TERMS.forEach(function (t) { folded[t.id] = ["open", "later"].indexOf(termState(t)) === -1; });

  function credits(ids) { return ids.reduce(function (n, id) { return n + findCourse(id).credits; }, 0); }
  const STATE = { completed: ["Completed", "success"], enrolled: ["Enrolled", "success"], waiting: ["Awaiting approval", "accent"], planned: ["Planned", "info"], chosen: ["Not scheduled", "accent"] };
  function stateBadge(id) { const s = STATE[programState(id)]; return s ? badge(s[0], s[1]) : badge("Not chosen"); }

  /* ---------- Requirements, shown on both pages ---------- */
  /* Finishing on time: program courses left, and room for them in the terms before the deadline */
  function finishNotice() {
    const p = finishPlan();
    if (!p.need || !p.finishBy) return "";
    if (!p.left) return notice("award", "On track to finish", "All your program courses are done.", "", "ok");
    const raise = !Load.of(TERM.id) && enrolmentOpen() && termIds(TERM.id).length >= Load.limit(TERM.id) - 1 ? '<button type="button" class="btn btn--sm" data-load="ask" data-term="' + TERM.id + '">Ask for a higher limit</button>' : "";
    return p.short ? notice("alert", "You may not finish by " + p.finishBy.name, p.left + " courses left and room for " + p.places + " in " + plural(p.terms.length, "term") + ". You'd need about " + p.perTerm + " a term. An admin can raise your limit or extend your finish date.", raise || '<a class="btn btn--sm" href="register.html">Check your load</a>', "warn")
      : notice("clock", "Finish by " + p.finishBy.name, p.left + " courses left over " + plural(p.terms.length, "term") + ", about " + p.perTerm + " a term. Up to " + LOAD.usual + " a term is the usual limit.", "", "");
  }
  function requirements() {
    return '<div class="notices">' + PROGRAM.groups.map(function (g) {
      const p = groupProgress(g);
      if (!groupNeed(g)) return notice("clock", g.title, "No courses yet");
      return notice(p.missing ? "alert" : "check", g.title, p.chosen + " of " + groupNeed(g) + " chosen",
        p.missing ? '<button class="btn btn--sm" type="button" data-choose="' + g.id + '">Choose<span class="visually-hidden"> ' + g.title + "</span></button>" : "", p.missing ? "warn" : "ok");
    }).join("") + "</div>";
  }

  function noCourses() { return emptyState("No courses yet", "The courses in your program appear here once your school publishes them.", '<a class="btn btn--ghost" href="student.html">Back to my learning</a>'); }

  /* ---------- Planner board ---------- */
  function card(id, term, locked) {
    const c = findCourse(id), issue = !locked && term ? clashFor(c, term) : null, need = !locked && term ? missingPrereq(c, term) : null;
    const check = locked ? "" : term && noClasses(c, term) ? '<p class="plan-check is-bad">No classes this term. Move it to another one.</p>' : issue ? '<p class="plan-check is-bad">Clashes with ' + issue.code + "</p>" : need ? '<p class="plan-check is-warn">Needs ' + need.code + " in the same term or earlier</p>"
      : term ? '<p class="plan-check">' + (c.prereq.length ? "Prerequisites met" : "Fits this term") + "</p>" : "";
    const name = '<span class="visually-hidden"> ' + c.code + "</span>";
    return '<li class="plan-card ' + catClass(c) + '" data-id="' + id + '" data-text="' + escapeHTML((c.code + " " + c.title).toLowerCase()) + '"' + (locked ? "" : ' draggable="true"') + '><div class="plan-top"><b>' + c.code + "</b>" + stateBadge(id) + "</div>" +
      '<h3><a href="course.html?id=' + id + '">' + escapeHTML(c.title) + '</a></h3><p class="hint">' + groupOf(id).label + "<br>" + classTime(c, term || TERM.id) + "</p>" + check +
      (locked ? "" : '<div class="plan-actions"><button class="btn btn--sm' + (term ? " btn--ghost" : "") + '" type="button" data-move="' + id + '">' + icon(term ? "move" : "calendar") + (term ? "Move" : "Schedule") + name + '</button><button class="btn btn--sm btn--quiet" type="button" data-remove="' + id + '">Remove' + name + "</button></div>") + "</li>";
  }

  function column(id, title, state) {
    const fixed = id ? Enrolments.inTerm(id) : [], planned = Plan.inTerm(id), all = fixed.concat(planned), shut = !!folded[id];
    const canAdd = !id || state === "open" || state === "later";
    const info = { finished: "", running: "Registration for this term has closed.", open: "Open for registration now.", later: "Registration isn't open. You can plan ahead." }[state];
    return '<section class="plan-col plan-col--' + (state || "none") + (shut ? " is-folded" : "") + '" data-term="' + id + '"' + (canAdd ? " data-drop" : "") + ' aria-labelledby="col-' + (id || "none") + '">' +
      '<div class="plan-head"><div><h2 id="col-' + (id || "none") + '">' + title + "</h2><span>" + plural(all.length, "course") + ", " + credits(all) + " credit points</span></div>" +
      '<button class="icon-btn" type="button" data-fold="' + id + '" aria-expanded="' + !shut + '" aria-label="' + (shut ? "Show " : "Hide ") + title + '">' + icon(shut ? "right" : "left") + "</button></div>" +
      (shut ? "" : '<div class="plan-body">' + (info ? '<p class="hint">' + info + "</p>" : "") + "<ul>" + fixed.map(function (x) { return card(x, id, true); }).join("") + planned.map(function (x) { return card(x, id, false); }).join("") + "</ul>" +
        (all.length ? "" : '<p class="plan-empty">' + (id ? "Drop a course here, or select Add." : "Courses you choose but haven't placed in a term wait here.") + "</p>") +
        (canAdd && (!id || all.length < Load.limit(id)) ? '<button class="btn btn--sm btn--ghost btn--block" type="button" data-add="' + id + '">' + icon("plus") + 'Add<span class="visually-hidden"> a course to ' + title + "</span></button>" : "") +
        (state === "open" && planned.length ? '<a class="btn btn--block" href="register.html">Register for ' + plural(planned.length, "course") + "</a>" : "") + "</div>") + "</section>";
  }

  function plannerView() {
    if (nothingToChoose()) return noCourses();
    return requirements() + '<div class="plan-tools"><div class="field"><label for="plan-q">Find in your plan</label><input id="plan-q" type="search" placeholder="Course code or name" autocomplete="off" value="' + escapeHTML(search) + '"></div>' +
      '<p class="results-line" id="plan-count" role="status"></p><button class="btn btn--sm btn--quiet" type="button" id="plan-reset">Clear plan</button></div>' +
      '<div class="plan-board" tabindex="0" role="group" aria-label="Terms">' + column("", "Not scheduled", "") + TERMS.map(function (t) { return column(t.id, t.name, termState(t)); }).join("") + "</div>" +
      '<p class="hint">Drag a card to another term, or use Schedule and Move.</p>';
  }
  function filterCards() {
    if (!document.getElementById("plan-q")) return; /* no courses yet */
    const q = search.trim().toLowerCase(), n = Plan.all().length;
    let hits = 0;
    root.querySelectorAll(".plan-card").forEach(function (el) { el.hidden = el.getAttribute("data-text").indexOf(q) === -1; hits += el.hidden ? 0 : 1; });
    document.getElementById("plan-count").textContent = q ? plural(hits, "match", "matches") : plural(n, "course") + " in your plan";
    document.getElementById("plan-reset").hidden = !n;
  }

  /* ---------- My program ---------- */
  function programView() {
    if (nothingToChoose()) return noCourses();
    const total = PROGRAM.groups.reduce(function (n, g) { return n + groupNeed(g); }, 0) * 6;
    const by = { completed: 0, enrolled: 0, planned: 0 };
    PROGRAM.groups.forEach(function (g) {
      /* Extra electives don't count twice: only as many as the group needs, furthest along first */
      const rank = ["completed", "enrolled", "waiting", "planned", "chosen"];
      g.courses.map(programState).filter(Boolean).sort(function (a, b) { return rank.indexOf(a) - rank.indexOf(b); }).slice(0, groupNeed(g)).forEach(function (s) {
        by[s === "completed" ? "completed" : s === "enrolled" ? "enrolled" : "planned"] += 6;
      });
    });
    function part(key, label) { return '<li class="is-' + key + '"><b>' + by[key] + "</b> " + label + "</li>"; }
    return '<section class="panel program-top" aria-labelledby="prog-name"><div><h2 id="prog-name">' + PROGRAM.name + '</h2><p class="text-muted">' + escapeHTML(USER.name) + ", " + USER.studentId + ", " + LEVELS.find(function (l) { return l.id === USER.level; }).full + ". " + total + ' credit points, online, part time.</p></div>' +
      '<div class="credit-bar" role="img" aria-label="' + by.completed + " credit points completed, " + by.enrolled + " in progress and " + by.planned + " planned, of " + total + '">' +
      Object.keys(by).map(function (k) { return '<span class="is-' + k + '" style="width:' + by[k] / (total || 1) * 100 + '%"></span>'; }).join("") + "</div>" +
      '<ul class="credit-key">' + part("completed", "completed") + part("enrolled", "in progress") + part("planned", "planned") + "<li><b>" + (total - by.completed - by.enrolled - by.planned) + "</b> still to choose</li></ul></section>" +
      '<div class="notices">' + finishNotice() + '</div><div class="panel"><h2>Course load</h2><div data-load-card="' + TERM.id + '">' + loadCard(TERM.id) + "</div></div>" +
      PROGRAM.groups.map(function (g) {
        const p = groupProgress(g), mine = g.courses.filter(programState);
        return panel("g-" + g.id, g.title, '<p class="hint">' + (groupNeed(g) ? p.chosen + " of " + groupNeed(g) + " chosen" : "No courses yet") + "</p>" + (mine.length ? '<ul class="records">' + mine.map(function (id) {
          const c = findCourse(id), e = enrolmentOf(id), pl = Plan.all().find(function (x) { return x.id === id; }), term = findTerm(e ? e.term : pl.term);
          return '<li class="record ' + catClass(c) + '"><div class="record-main"><span class="hint">' + c.code + "</span><h3><a href=\"course.html?id=" + id + '">' + escapeHTML(c.title) + '</a></h3><p class="hint">' + (term ? term.name : "No term yet") + ", " + c.credits + " credit points</p></div>" +
            '<div class="record-end"><div>' + stateBadge(id) + (e && e.status === "Completed" ? "<b>" + e.mark + "%</b>" : "") + "</div>" +
            (e ? '<a class="btn btn--sm btn--ghost" href="course.html?id=' + id + '">Open<span class="visually-hidden"> ' + c.code + "</span></a>"
              : '<button class="btn btn--sm btn--ghost" type="button" data-move="' + id + '">' + (pl.term ? "Move" : "Schedule") + '<span class="visually-hidden"> ' + c.code + '</span></button><button class="btn btn--sm btn--quiet" type="button" data-remove="' + id + '">Remove<span class="visually-hidden"> ' + c.code + "</span></button>") + "</div></li>";
        }).join("") + "</ul>" : ""), p.missing ? '<button class="btn btn--sm" type="button" data-choose="' + g.id + '">Choose ' + plural(p.missing, "course") + "</button>" : groupNeed(g) ? badge("All chosen", "success") : "");
      }).join("");
  }

  /* ---------- Dialogs ---------- */
  function pickCourse(title, list, term) {
    const free = list.filter(function (id) { return !programState(id) || (term && programState(id) === "chosen"); }).map(findCourse);
    const d = openDialog(title, free.length ? '<div class="field"><label for="pick-q">Search</label><input id="pick-q" type="search" autocomplete="off"></div><ul class="pick-list">' + free.map(function (c) {
      const no = cannotPlace(c, term), other = term && clashFor(c, term);
      return '<li class="' + catClass(c) + '" data-text="' + escapeHTML((c.code + " " + c.title + " " + c.category).toLowerCase()) + '"><div><b>' + c.code + "</b> " + escapeHTML(c.title) + '<span class="hint">' + classTime(c, term || TERM.id) + ", " + money(c.fee).toLowerCase() + ", " + groupOf(c.id).label.toLowerCase() + "</span>" +
        (no || other ? '<span class="plan-check is-' + (no ? "bad" : "warn") + '">' + (no || "Clashes with " + other.code) + "</span>" : "") + '</div><button class="btn btn--sm" type="button" data-pick="' + c.id + '"' + (no ? " disabled" : "") + '>Add<span class="visually-hidden"> ' + c.code + "</span></button></li>";
    }).join("") + '</ul><p class="hint" id="pick-none" role="status"></p>' : "<p>You've already chosen every course here.</p>");
    if (!free.length) return;
    d.querySelector("#pick-q").addEventListener("input", function (e) {
      const q = e.target.value.trim().toLowerCase();
      let n = 0;
      d.querySelectorAll(".pick-list li").forEach(function (li) { li.hidden = li.getAttribute("data-text").indexOf(q) === -1; n += li.hidden ? 0 : 1; });
      d.querySelector("#pick-none").textContent = n ? "" : "No courses match.";
    });
    d.addEventListener("click", function (e) {
      const b = e.target.closest("[data-pick]");
      if (b && place(b.getAttribute("data-pick"), term)) d.close();
    });
  }
  function pickTerm(id) {
    const c = findCourse(id), now = Plan.all().find(function (p) { return p.id === id; }).term;
    const d = openDialog("Move " + c.code, '<p>Choose a term for ' + escapeHTML(c.title) + '.</p><ul class="pick-list">' + [{ id: "", name: "Not scheduled" }].concat(TERMS.filter(function (t) { return ["open", "later"].indexOf(termState(t)) !== -1; })).map(function (t) {
      const no = t.id === now ? "" : cannotPlace(c, t.id), other = t.id && clashFor(c, t.id);
      return "<li><div><b>" + t.name + "</b>" + (t.starts ? '<span class="hint">Starts ' + formatDate(t.starts) + ", " + termIds(t.id, id).length + " of " + Load.limit(t.id) + " courses</span>" : "") + (no || other ? '<span class="plan-check is-' + (no ? "bad" : "warn") + '">' + (no || "Clashes with " + other.code) + "</span>" : "") +
        '</div><button class="btn btn--sm" type="button" data-to="' + t.id + '"' + (t.id === now || no ? " disabled" : "") + ">" + (t.id === now ? "Here now" : "Move here") + '<span class="visually-hidden">: ' + t.name + "</span></button></li>";
    }).join("") + "</ul>");
    d.addEventListener("click", function (e) {
      const b = e.target.closest("[data-to]");
      if (b && place(id, b.getAttribute("data-to"))) d.close();
    });
  }

  /* ---------- Changes ---------- */
  function place(id, term) {
    const c = findCourse(id), no = cannotPlace(c, term);
    if (no) { toast(no, "error"); return false; }
    Plan.put(id, term);
    if (term) folded[term] = false;
    const other = term && clashFor(c, term);
    toast(c.code + (term ? " is in " + findTerm(term).name : " is chosen, but not scheduled yet") + (other ? ", but it clashes with " + other.code : "") + ".", other ? "error" : "success");
    draw();
    /* After a dialog closes the browser returns focus to a button that was redrawn, so move it */
    setTimeout(function () { const b = root.querySelector('[data-move="' + id + '"]'); if (b) b.focus(); }, 50);
    return true;
  }

  function redraw() { draw(true); }
  root.addEventListener("click", function (e) {
    const b = e.target.closest("button");
    if (!b) return;
    const get = function (name) { return b.getAttribute("data-" + name); };
    if (get("fold") !== null) { folded[get("fold")] = !folded[get("fold")]; draw(); root.querySelector('[data-fold="' + get("fold") + '"]').focus(); }
    else if (get("add") !== null) pickCourse(get("add") ? "Add to " + findTerm(get("add")).name : "Choose a course", listedCourses().map(function (c) { return c.id; }), get("add"));
    else if (get("choose")) { const g = PROGRAM.groups.find(function (x) { return x.id === get("choose"); }); pickCourse(g.title, g.courses.filter(function (id) { return isListed(findCourse(id)); }), ""); }
    else if (get("move")) pickTerm(get("move"));
    else if (get("remove")) { const c = findCourse(get("remove")); undoable(["plan"], function () { Plan.remove(c.id); }, c.code + " removed from your plan.", redraw, ""); }
    else if (b.id === "plan-reset") {
      undoable(["plan"], function () { Store.set("plan", []); }, plural(Plan.all().length, "course") + " removed from your plan.", redraw, "");
    }
  });
  root.addEventListener("input", function (e) { if (e.target.id === "plan-q") { search = e.target.value; filterCards(); } });

  /* Drag and drop (mouse). Move and Schedule do the same for touch and keyboard. */
  let dragged = "";
  function target(e) { return dragged ? e.target.closest("[data-drop]") : null; }
  function clearOver() { root.querySelectorAll(".is-over").forEach(function (el) { el.classList.remove("is-over"); }); }
  root.addEventListener("dragstart", function (e) {
    const el = e.target.closest(".plan-card[draggable]");
    if (!el) return;
    dragged = el.getAttribute("data-id");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragged);
    el.classList.add("is-dragged");
  });
  root.addEventListener("dragover", function (e) {
    clearOver();
    const col = target(e);
    if (col) { e.preventDefault(); col.classList.add("is-over"); }
  });
  root.addEventListener("drop", function (e) {
    const col = target(e);
    if (!col) return;
    e.preventDefault();
    const id = dragged, term = col.getAttribute("data-term");
    dragged = "";
    clearOver();
    if (Plan.inTerm(term).indexOf(id) === -1) place(id, term); else draw();
  });
  root.addEventListener("dragend", function () {
    dragged = "";
    clearOver();
    root.querySelectorAll(".is-dragged").forEach(function (el) { el.classList.remove("is-dragged"); });
  });

  document.addEventListener("loadchange", function () { draw(); });
  const draw = startDashboard({ planner: { html: plannerView, after: filterCards }, program: { html: programView } });
});
