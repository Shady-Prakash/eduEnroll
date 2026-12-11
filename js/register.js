/* eduEnroll – registration form: course rules + HTML5/JS validation */
/* Three steps in one <form>: courses, details, payment + review. Each step is
   checked before the next one opens; the browser's Back button steps back too. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  /* 192 months: students must be 16 or older */
  Pickers.set("dob", { min: addDays(todayISO(), -36525), max: Pickers.shiftMonth(todayISO(), -192), start: "2000-01-01" });
  const form = document.getElementById("reg-form");
  const picked = document.getElementById("picked");
  const addSel = document.getElementById("add-course");
  const addBtn = document.getElementById("add-course-btn");
  const summary = document.getElementById("summary");
  const alertBox = document.getElementById("reg-alert");
  const week = document.getElementById("reg-week");
  const checks = document.getElementById("checks");
  let step = 1;
  let finished = false;

  document.addEventListener("loadchange", function () { renderCourses(); });

  /* ---------- Selected courses ---------- */
  function renderCourses() {
    const ids = Cart.ids();
    if (!ids.length) {
      picked.innerHTML = '<li><span>You haven\'t added any courses yet. <a href="courses.html">Browse the catalogue</a> or add one below.</span></li>';
    } else {
      picked.innerHTML = ids.map(function (id) {
        const c = findCourse(id);
        const problems = checkRules(c, ids.filter(function (x) { return x !== id; }));
        const full = courseStatus(c).key === "full";
        return '<li><div><strong>' + c.code + " " + escapeHTML(c.title) + "</strong>" +
          "<small>" + classTime(c) + ", " + money(c.fee).toLowerCase() + (full ? ", joins the waitlist" : "") + "</small>" +
          problems.map(function (p) { return '<span class="course-warn">' + icon("alert") + "<span>" + escapeHTML(p) + "</span></span>"; }).join("") +
          '</div><button type="button" class="btn btn--sm btn--quiet" data-remove="' + id + '">Remove<span class="visually-hidden"> ' + c.code + "</span></button></li>";
      }).join("");
    }

    const taken = Enrolments.ids();
    addSel.innerHTML = '<option value="">Choose a course…</option>' + listedCourses().filter(function (c) {
      return ids.indexOf(c.id) === -1 && taken.indexOf(c.id) === -1 && courseStatus(c).key !== "closed";
    }).map(function (c) { return '<option value="' + c.id + '">' + c.code + " – " + escapeHTML(c.title) + " (" + classTime(c) + ")" + (clashFor(c) ? ", clashes" : "") + "</option>"; }).join("");

    drawWeek(week, COURSES.filter(function (c) { return termIds(TERM.id).indexOf(c.id) !== -1; }), "show");
    renderSummary();
    renderChecks(ids);
    document.getElementById("load-card").innerHTML = loadCard(TERM.id);
  }

  /* The registration rules, checked live rather than listed */
  function renderChecks(ids) {
    const all = [].concat.apply([], ids.map(function (id) { return checkRules(findCourse(id), ids.filter(function (x) { return x !== id; })); }));
    function has(word) { return all.some(function (p) { return p.indexOf(word) === 0; }); }
    const n = termIds(TERM.id).length;
    checks.innerHTML = [
      [n > Load.limit(TERM.id), n + " of " + Load.limit(TERM.id) + " courses used this term" + (Load.of(TERM.id) ? " (limit raised by an admin)" : "")],
      [has("Timetable"), has("Timetable") ? "Two classes overlap" : "No timetable clashes"],
      [has("Requires"), has("Requires") ? "A prerequisite is missing" : "Prerequisites met"],
      [has("Registration"), has("Registration") ? "A course has closed" : "Registration is open"]
    ].map(function (r) {
      const bad = r[0], idle = !ids.length;
      return '<li class="' + (idle ? "is-idle" : bad ? "is-bad" : "") + '">' + icon(bad ? "alert" : "check") + "<span>" + r[1] + "</span></li>";
    }).join("");
  }

  function renderSummary() {
    const courses = Cart.ids().map(findCourse);
    const fees = courses.reduce(function (s, c) { return s + c.fee; }, 0);
    const credits = courses.reduce(function (s, c) { return s + c.credits; }, 0);
    summary.innerHTML =
      '<div class="summary-row"><span>Term</span><span>' + TERM.name + "</span></div>" +
      '<div class="summary-row"><span>Courses</span><span>' + courses.length + "</span></div>" +
      '<div class="summary-row"><span>Credit points</span><span>' + credits + "</span></div>" +
      '<div class="summary-row total"><span>Total fees</span><span>' + money(fees) + "</span></div>";
  }

  picked.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    Cart.remove(btn.getAttribute("data-remove"));
    renderCourses();
    toast("Course removed.");
    addSel.focus();
  });

  addBtn.addEventListener("click", function () {
    if (!addSel.value) { toast("Choose a course from the list first.", "error"); addSel.focus(); return; }
    if (termIds(TERM.id).length >= Load.limit(TERM.id)) {
      toast(Load.full(TERM.id), "error");
      return;
    }
    Cart.add(addSel.value);
    renderCourses();
    toast("Course added.", "success");
  });

  /* ---------- Field validation ---------- */
  const messages = {
    first: { valueMissing: "Enter your first name.", tooShort: "First name needs at least 2 letters." },
    last: { valueMissing: "Enter your last name.", tooShort: "Last name needs at least 2 letters." },
    email: { valueMissing: "Enter your email address.", typeMismatch: "Enter an email like name@example.com." },
    phone: { patternMismatch: "Enter an Australian mobile number, e.g. 0412345678." },
    sid: { patternMismatch: "Student ID is 2 letters then 6 digits, e.g. EE123456." },
    dob: { valueMissing: "Enter your date of birth." }
  };

  function showError(input, text) {
    const err = document.getElementById(input.id + "-err");
    input.closest(".field").classList.toggle("has-error", !!text);
    input.setAttribute("aria-invalid", text ? "true" : "false");
    if (err) err.textContent = text || "";
  }

  function validateField(input) {
    if (input.id === "phone") input.value = input.value.replace(/\s+/g, "");
    let text = "";
    const v = input.validity;
    const m = messages[input.id] || {};
    for (const key in m) { if (v[key]) { text = m[key]; break; } }
    if (!text && input.id === "dob" && input.value) {
      const dob = new Date(input.value);
      const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
      if (dob > new Date()) text = "Date of birth can't be in the future.";
      else if (age < 16) text = "You must be at least 16 to register.";
      else if (age > 110) text = "Please check the year you entered.";
    }
    showError(input, text);
    return text;
  }

  Object.keys(messages).forEach(function (id) {
    const input = document.getElementById(id);
    input.addEventListener("blur", function () { if (input.value) validateField(input); });
    input.addEventListener("input", function () { if (input.getAttribute("aria-invalid") === "true") validateField(input); });
  });

  /* Clear these errors as soon as they're fixed */
  form.addEventListener("change", function (e) {
    if (e.target.name === "pay") document.getElementById("pay-err").textContent = "";
    if (e.target.id === "terms" && e.target.checked) document.getElementById("terms-err").textContent = "";
  });

  /* ---------- Moving between steps ---------- */
  function show(n, moveFocus) {
    step = n;
    form.querySelectorAll(".reg-step").forEach(function (el) { el.hidden = +el.getAttribute("data-step") !== n; });
    document.querySelectorAll(".stepper li").forEach(function (li, i) {
      li.classList.toggle("done", i + 1 < n);
      if (i + 1 === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    alertBox.innerHTML = "";
    if (n === 3) { renderReview(); renderPay(); }
    if (moveFocus) {
      window.scrollTo(0, document.querySelector(".stepper").getBoundingClientRect().top + window.scrollY - 90);
      form.querySelector('[data-step="' + n + '"] h2').focus({ preventScroll: true });
    }
  }
  function go(n) {
    try { history.pushState({ step: n }, ""); } catch (e) { /* not available from disk */ }
    show(n, true);
  }
  window.addEventListener("popstate", function (e) {
    if (!finished) show((e.state && e.state.step) || 1, true);
  });
  form.addEventListener("click", function (e) { if (e.target.closest("[data-back]")) go(step - 1); });

  function renderReview() {
    const val = function (id) { return document.getElementById(id).value.trim(); };
    const rows = [["Name", val("first") + " " + val("last")], ["Email", val("email")], ["Mobile", val("phone")], ["Student ID", val("sid").toUpperCase()],
      ["Date of birth", val("dob") ? formatDate(val("dob")) : ""], ["Support needs", val("needs")]];
    document.getElementById("review").innerHTML = rows.filter(function (r) { return r[1]; })
      .map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + escapeHTML(r[1]) + "</dd>"; }).join("");
  }

  /* ---------- Payment: card now (held until approval), employer invoice or fee waiver ---------- */
  const payPanel = document.getElementById("pay-panel"), submitBtn = document.getElementById("reg-submit");
  [["pay-card", "card"], ["pay-employer", "file"], ["pay-scholar", "award"]].forEach(function (x) { document.querySelector('label[for="' + x[0] + '"]').insertAdjacentHTML("afterbegin", icon(x[1])); });
  function total() { return Cart.ids().reduce(function (s, id) { return s + findCourse(id).fee; }, 0); }
  function method() { const p = form.querySelector('input[name="pay"]:checked'); return total() ? (p ? p.value : "") : "card"; }
  let shownMethod = "";
  function renderPay() {
    const m = method(), fees = total();
    document.querySelector(".pay-methods").closest(".field").hidden = !fees;
    submitBtn.textContent = m === "card" && fees ? "Pay " + money(fees) : "Submit registration";
    if (m === shownMethod && payPanel.dataset.total === String(fees)) return;
    shownMethod = m; payPanel.dataset.total = String(fees);
    payPanel.innerHTML = !fees ? '<p class="pay-note">' + icon("check") + "<span>These courses are free. There's nothing to pay.</span></p>"
      : m === "card" ? Checkout.fields() + '<p class="pay-note">' + icon("lock") + "<span>" + money(fees) + " is held on your card now and taken only when each course is approved. If a course isn't approved, or you withdraw before term starts, that part comes back to you.</span></p>"
      : m === "invoice" ? '<p class="pay-note">' + icon("file") + "<span>We'll invoice your employer for " + money(fees) + " once your courses are approved. Your place is held while the invoice is paid.</span></p>"
      : '<p class="pay-note">' + icon("award") + "<span>An administrator checks your scholarship or fee waiver with your request. You won't be charged.</span></p>";
    if (m === "card" && fees) Checkout.bind(payPanel);
  }
  form.addEventListener("change", function (e) { if (e.target.name === "pay") renderPay(); });

  /* ---------- Checks for one step: returns the errors and the first field to fix ---------- */
  function checkStep(n) {
    const errors = [];
    let firstBad = null;
    const pay = form.querySelector('input[name="pay"]:checked');
    const terms = document.getElementById("terms");
    if (n === 1) {
      const ids = Cart.ids();
      if (!ids.length) errors.push("Add at least one course.");
      ids.forEach(function (id) {
        checkRules(findCourse(id), ids.filter(function (x) { return x !== id; })).forEach(function (p) { errors.push(findCourse(id).code + ": " + p); });
      });
      if (errors.length) firstBad = addSel;
    } else if (n === 2) {
      Object.keys(messages).forEach(function (id) {
        const input = document.getElementById(id);
        const msg = validateField(input);
        if (msg) { errors.push(msg); firstBad = firstBad || input; }
      });
    } else {
      document.getElementById("pay-err").textContent = pay ? "" : "Choose how you will pay.";
      if (!pay) { errors.push("Choose how you will pay."); firstBad = document.getElementById("pay-card"); }
      document.getElementById("terms-err").textContent = terms.checked ? "" : "You need to agree to the terms to register.";
      if (!terms.checked) { errors.push("Agree to the terms and privacy notice."); firstBad = firstBad || terms; }
      if (pay && method() === "card" && total()) { const bad = Checkout.check(payPanel); errors.unshift.apply(errors, bad.map(function (x) { return x[1]; })); if (bad.length) firstBad = document.getElementById(bad[0][0]); }
      if (firstBad && firstBad.id && firstBad.id.indexOf("cc-") === 0) firstBad = payPanel.querySelector('[aria-invalid="true"]');
    }
    return { errors: errors, firstBad: firstBad };
  }

  function report(result) {
    alertBox.innerHTML = "<strong>Please fix " + plural(result.errors.length, "problem") + "</strong><ul>" +
      result.errors.map(function (x) { return "<li>" + escapeHTML(x) + "</li>"; }).join("") + "</ul>";
    alertBox.scrollIntoView({ block: "center" });
    result.firstBad.focus({ preventScroll: step === 1 });
  }

  /* ---------- Continue / Submit ---------- */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    /* On the last step re-check everything: another tab may have changed the courses */
    for (let n = step === 3 ? 1 : step; n <= step; n++) {
      const result = checkStep(n);
      if (result.errors.length) { if (n !== step) { renderCourses(); show(n, true); } report(result); return; }
    }
    if (step < 3) { go(step + 1); return; }
    alertBox.innerHTML = "";
    const m = method(), fees = total();
    if (m === "card" && fees) {
      if (submitBtn.disabled) return;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Processing…';
      Checkout.charge(payPanel, fees, function (r) {
        submitBtn.disabled = false;
        renderPay();
        if (!r.ok) {
          Checkout.say(payPanel, r.field, r.message);
          alertBox.innerHTML = "<strong>Payment not made</strong><ul><li>" + escapeHTML(r.message) + "</li></ul>";
          alertBox.scrollIntoView({ block: "center" });
          document.getElementById(r.field).focus({ preventScroll: true });
          return;
        }
        finish(m, r.card);
      });
      return;
    }
    finish(m, null);
  });

  function finish(m, card) {
    const ids = Cart.ids();

    /* Success: turn the selection into enrolments (waitlist if full) */
    const now = todayISO();
    const list = Enrolments.all();
    const added = ids.map(function (id) {
      const c = findCourse(id);
      const status = courseStatus(c).key === "full" ? "Waitlisted" : "Pending approval";
      list.push({ id: id, term: TERM.id, status: status, date: now, completed: [] });
      return { c: c, status: status };
    });
    Enrolments.save(list);
    Cart.clear();
    Activity.tell("admin", { icon: "inbox", title: plural(added.length, "new registration request"), text: user.name + ", " + added.map(function (a) { return a.c.code; }).join(", ") + " for " + TERM.name + ".", href: "requests.html" });

    const name = document.getElementById("first").value.trim();
    Store.set("firstName", name);
    const fees = added.reduce(function (s, a) { return s + a.c.fee; }, 0);
    const paid = Payments.add(m, card, added.map(function (a) { return { id: a.c.id, term: TERM.id, fee: a.c.fee }; })), ref = paid.ref;

    document.getElementById("conf-body").innerHTML =
      "<p>Thanks, " + escapeHTML(name) + ". Your reference is <strong class=\"num\">" + ref + "</strong>.</p>" +
      '<h3>What happens next</h3><ol class="next-steps"><li>A course administrator checks each request. To try that step yourself, log out and log in with the Admin demo account.</li>' +
      "<li>A live system would email the decision to <strong>" + escapeHTML(document.getElementById("email").value) + "</strong>. Nothing is sent here.</li>" +
      "<li>Once approved, lessons unlock in your dashboard. Term starts on " + formatDate(TERM.starts) + ".</li></ol>" +
      '<div class="table-wrap"><table><caption>Your courses for ' + TERM.name + '</caption><thead><tr><th scope="col">Course</th><th scope="col">Class time</th><th scope="col">Status</th><th scope="col">Fee</th></tr></thead><tbody>' +
      added.map(function (a) {
        return "<tr><td>" + a.c.code + " " + escapeHTML(a.c.title) + "</td><td>" + classTime(a.c) + "</td><td><span class=\"badge badge--accent\">" + enrolLabel(a.status) + "</span></td><td>" + money(a.c.fee) + "</td></tr>";
      }).join("") +
      "</tbody></table></div><p class=\"pay-done\"><strong>Total:</strong> " + money(fees) + "<br><strong>Payment:</strong> " + escapeHTML(Checkout.method(paid)) + (m === "card" && fees ? ", " + money(fees) + " held until approval" : "") + '</p><p><button type="button" class="btn btn--ghost" id="see-receipt">' + icon("file") + 'See receipt</button> <a class="btn btn--quiet" href="payments.html">All payments</a></p>';
    document.getElementById("see-receipt").addEventListener("click", function () { Checkout.receipt(paid); });

    finished = true;
    stackTables(document.getElementById("confirmation"));
    form.closest(".reg-layout").hidden = true;
    document.querySelector(".stepper").hidden = true;
    const conf = document.getElementById("confirmation");
    conf.hidden = false;
    window.scrollTo(0, 0);
    conf.focus({ preventScroll: true });
  }

  /* Starting point for the Back button (a reload always begins at step 1) */
  try { history.replaceState({ step: 1 }, ""); } catch (e) { /* not available from disk */ }
  /* Start with what the account already knows; the learner can change it */
  const user = Session.user();
  if (user) {
    document.getElementById("first").value = user.name.split(" ")[0];
    document.getElementById("last").value = user.name.split(" ").slice(1).join(" ");
    document.getElementById("email").value = user.email;
  }
  renderCourses();
  if (nothingToChoose()) document.querySelector("[data-enrolment-notice]").innerHTML = '<div class="empty-state"><h2>No courses yet</h2><p>You can register here once your school publishes its courses.</p></div>';
  if (!enrolmentOpen() || nothingToChoose()) { /* the notice above says why */
    form.closest(".reg-layout").hidden = true;
    document.querySelector(".stepper").hidden = true;
  }
});
