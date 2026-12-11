/* eduEnroll – Payments (payments.html)
   Student: what's held, paid and returned, with a receipt for each payment.
   Admin: the same payments from the school's side. Approving a request takes its held fee. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const admin = ROLE === "admin";

  function sum(status) { return Payments.all().reduce(function (s, p) { return s + Payments.total(p, status); }, 0); }
  function dollars(n) { return n ? money(n) : "$0"; }
  function lines(p) {
    return '<ul class="pay-lines">' + p.lines.map(function (l) {
      const c = findCourse(l.course), s = PAY_STATUS[l.status];
      return "<li><span>" + (c ? "<strong>" + escapeHTML(c.code) + "</strong> " + escapeHTML(c.title) : "Removed course") + '<small class="hint">' + escapeHTML(findTerm(l.term).name) + (l.status !== "held" && l.status !== "invoiced" && l.status !== "waived" ? ", " + formatDate(isoOf(new Date(l.at)), { day: "numeric", month: "short" }) : "") + "</small></span>" + badge(s[0], s[1]) + '<span class="num">' + money(l.fee) + "</span></li>";
    }).join("") + "</ul>";
  }
  function card(p) {
    const held = Payments.total(p, ["held"]);
    return '<li class="pay-card panel"><div class="pay-card-head"><div><h3>' + formatDate(isoOf(new Date(p.at))) + ' <span class="hint num">' + p.ref + "</span></h3><p class=\"hint\">" + (admin ? learnerName() + ", " : "") + escapeHTML(Checkout.method(p)) + '</p></div><span class="pay-total num">' + money(Payments.total(p)) + "</span></div>" +
      lines(p) + '<div class="pay-card-foot">' + (held ? '<p class="hint">' + icon("clock") + money(held) + (admin ? " is waiting for your decision." : " is held until an admin approves the course.") + "</p>" : "<span></span>") +
      '<button type="button" class="btn btn--sm btn--ghost" data-receipt="' + p.id + '">' + icon("file") + "Receipt<span class=\"visually-hidden\"> " + p.ref + "</span></button></div></li>";
  }
  function html() {
    const all = Payments.all();
    const figures = kpis([[dollars(sum(["held"])), admin ? "Held for approval" : "On hold"], [dollars(sum(["paid"])), admin ? "Received" : "Paid"], [dollars(sum(["released", "refunded"])), "Returned"], [dollars(sum(["invoiced"])), "To invoice"]]);
    if (!all.length) return figures + emptyState(admin ? "No payments yet" : "Nothing paid yet", admin ? "When a student registers, the fee they pay appears here." : "When you register for courses, your payments and receipts appear here.", admin ? '<a class="btn" href="requests.html">Registration requests</a>' : '<a class="btn" href="register.html">Register for courses</a>');
    return figures +
      (admin && Enrolments.waiting().length ? '<div class="notices">' + notice("inbox", plural(Enrolments.waiting().length, "request") + " waiting", "Approving a request takes its held fee. Rejecting it releases the hold.", '<a class="btn btn--sm" href="requests.html">Decide now</a>', "warn") + "</div>" : "") +
      '<ul class="pay-list">' + all.map(card).join("") + "</ul>" +
      '<p class="hint">' + (admin ? "A live system takes these payments with Stripe on a server, and sends the receipts by email." : "Fees held on your card are taken when a course is approved. Withdraw before term starts and the fee comes back.") + "</p>";
  }
  document.getElementById("dash-root").addEventListener("click", function (e) {
    const b = e.target.closest("[data-receipt]");
    if (!b) return;
    const p = Payments.all().find(function (x) { return x.id === b.getAttribute("data-receipt"); });
    if (p) Checkout.receipt(p);
  });
  if (admin) document.getElementById("dash-sub").textContent = "Fees students paid, held or were returned.";
  const draw = startDashboard({ payments: { html: html } });
  window.addEventListener("storage", function (e) { if (e.key === DATA_PREFIX + "payments") draw(); });
});
