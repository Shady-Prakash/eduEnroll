/* eduEnroll – card checkout and receipts (js/pay.js)
   A Stripe-style card form for this prototype. It takes Stripe's public test card numbers
   only, so a real card is never typed in, and nothing leaves the browser. Only the card's
   brand and last 4 digits are kept. A live system would put Stripe's own card field here
   (Stripe Elements) and create the payment on a server, with capture on approval.
   Uses Payments and PAY_STATUS from model.js. */
"use strict";

const Checkout = {
  /* Stripe's test numbers, and what each one does */
  TEST: {
    "4242424242424242": { brand: "Visa" },
    "5555555555554444": { brand: "Mastercard" },
    "378282246310005": { brand: "Amex" },
    "4000002500003155": { brand: "Visa", authenticate: true },
    "4000000000000002": { brand: "Visa", fail: ["number", "Your card was declined. Try another card."] },
    "4000000000009995": { brand: "Visa", fail: ["number", "Your card doesn't have enough money for this payment."] },
    "4000000000000069": { brand: "Visa", fail: ["exp", "Your card has expired. Check the date or use another card."] },
    "4000000000000127": { brand: "Visa", fail: ["cvc", "The security code is wrong."] }
  },
  CHIPS: [["4242424242424242", "Pays"], ["4000002500003155", "Asks to confirm"], ["4000000000000002", "Declined"]],
  digits: function (v) { return String(v || "").replace(/\D/g, ""); },
  brandOf: function (n) { return /^3[47]/.test(n) ? "Amex" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : /^4/.test(n) ? "Visa" : ""; },
  luhn: function (n) { let sum = 0; for (let i = 0; i < n.length; i++) { let d = +n[n.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } sum += d; } return n.length >= 13 && sum % 10 === 0; },
  group: function (n) { const b = this.brandOf(n); return (b === "Amex" ? [4, 6, 5] : [4, 4, 4, 4, 3]).reduce(function (a, size) { const at = a.used; a.parts.push(n.slice(at, at + size)); a.used += size; return a; }, { parts: [], used: 0 }).parts.filter(Boolean).join(" "); },

  /* The card fields. autocomplete is off on purpose: this demo must not invite a saved real card */
  fields: function () {
    return '<div class="card-form" data-card-form>' +
      '<p class="card-test">' + icon("alert") + '<span><b>Test mode.</b> No money moves. Use a test card:</span></p><div class="card-chips">' + this.CHIPS.map(function (c) { return '<button type="button" class="chip" data-test-card="' + c[0] + '"><span class="num">' + c[0].slice(-4) + "</span> " + c[1] + "</button>"; }).join("") + "</div>" +
      '<div class="field"><label for="cc-number">Card number</label><div class="card-number"><input id="cc-number" type="text" inputmode="numeric" autocomplete="off" maxlength="23" placeholder="1234 1234 1234 1234" aria-describedby="cc-number-err"><span class="card-brand" id="cc-brand" aria-live="polite"></span></div><span class="field-error" id="cc-number-err"></span></div>' +
      '<div class="card-row"><div class="field"><label for="cc-exp">Expiry date</label><input id="cc-exp" type="text" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="MM / YY" aria-describedby="cc-exp-err"><span class="field-error" id="cc-exp-err"></span></div>' +
      '<div class="field"><label for="cc-cvc">Security code</label><input id="cc-cvc" type="text" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="CVC" aria-describedby="cc-cvc-hint cc-cvc-err"><span class="hint" id="cc-cvc-hint">3 digits on the back, 4 on the front for Amex</span><span class="field-error" id="cc-cvc-err"></span></div></div>' +
      '<div class="field"><label for="cc-name">Name on card</label><input id="cc-name" type="text" autocomplete="off" maxlength="60" aria-describedby="cc-name-err"><span class="field-error" id="cc-name-err"></span></div></div>';
  },
  bind: function (root) {
    const num = root.querySelector("#cc-number"), exp = root.querySelector("#cc-exp"), cvc = root.querySelector("#cc-cvc"), brand = root.querySelector("#cc-brand");
    function showBrand() { const b = Checkout.brandOf(Checkout.digits(num.value)); brand.textContent = b; brand.hidden = !b; cvc.maxLength = b === "Amex" ? 4 : 3; }
    num.addEventListener("input", function () {
      const at = num.selectionStart, before = Checkout.digits(num.value.slice(0, at)).length, n = Checkout.digits(num.value).slice(0, 19);
      num.value = Checkout.group(n);
      let pos = 0, seen = 0; while (pos < num.value.length && seen < before) { if (/\d/.test(num.value[pos])) seen++; pos++; }
      if (document.activeElement === num) num.setSelectionRange(pos, pos);
      showBrand();
      if (n.length >= (Checkout.brandOf(n) === "Amex" ? 15 : 16) && Checkout.luhn(n)) exp.focus();
    });
    exp.addEventListener("input", function (e) {
      let d = Checkout.digits(exp.value).slice(0, 4);
      if (d.length === 1 && +d > 1) d = "0" + d;
      exp.value = d.length > 2 || (d.length === 2 && e.inputType !== "deleteContentBackward") ? d.slice(0, 2) + " / " + d.slice(2) : d;
      if (d.length === 4) cvc.focus();
    });
    cvc.addEventListener("input", function () { cvc.value = Checkout.digits(cvc.value).slice(0, cvc.maxLength); });
    root.addEventListener("click", function (e) {
      const b = e.target.closest("[data-test-card]");
      if (!b) return;
      num.value = Checkout.group(b.getAttribute("data-test-card"));
      const y = (new Date().getFullYear() + 3) % 100;
      exp.value = "12 / " + String(y).padStart(2, "0");
      showBrand();
      cvc.value = Checkout.brandOf(Checkout.digits(num.value)) === "Amex" ? "1234" : "123";
      ["cc-number", "cc-exp", "cc-cvc"].forEach(function (id) { Checkout.say(root, id, ""); });
      root.querySelector("#cc-name").focus();
    });
    showBrand();
  },
  say: function (root, id, text) {
    const input = root.querySelector("#" + id), err = root.querySelector("#" + id + "-err");
    input.setAttribute("aria-invalid", String(!!text));
    input.closest(".field").classList.toggle("has-error", !!text);
    err.textContent = text;
  },
  /* Checks the fields as typed. Returns [[field id, message]] */
  check: function (root) {
    const n = this.digits(root.querySelector("#cc-number").value), e = this.digits(root.querySelector("#cc-exp").value), cvc = root.querySelector("#cc-cvc").value, name = root.querySelector("#cc-name").value.trim();
    const mm = +e.slice(0, 2), yy = 2000 + +e.slice(2), now = new Date(), amex = this.brandOf(n) === "Amex";
    const out = [
      ["cc-number", !n ? "Enter your card number." : !this.luhn(n) ? "That card number isn't valid. Check the digits." : !this.TEST[n] ? "This prototype takes test cards only. Use 4242 4242 4242 4242." : ""],
      ["cc-exp", e.length < 4 ? "Enter the expiry date as MM / YY." : mm < 1 || mm > 12 ? "The month must be 01 to 12." : yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1) ? "This card has expired." : yy > now.getFullYear() + 20 ? "Check the year." : ""],
      ["cc-cvc", cvc.length !== (amex ? 4 : 3) ? "Enter the " + (amex ? "4" : "3") + "-digit security code." : ""],
      ["cc-name", name.length < 2 ? "Enter the name on the card." : ""]
    ];
    out.forEach(function (x) { Checkout.say(root, x[0], x[1]); });
    return out.filter(function (x) { return x[1]; });
  },
  /* Pretends to talk to the card network. Calls done({ ok, card }) or done({ ok: false, field, message }) */
  charge: function (root, amount, done) {
    const n = this.digits(root.querySelector("#cc-number").value), t = this.TEST[n], card = { brand: t.brand, last4: n.slice(-4) };
    setTimeout(function () {
      if (t.fail) { done({ ok: false, field: "cc-" + t.fail[0], message: t.fail[1] }); return; }
      if (!t.authenticate) { done({ ok: true, card: card }); return; }
      Checkout.authenticate(amount, card, function (yes) { done(yes ? { ok: true, card: card } : { ok: false, field: "cc-number", message: "The payment wasn't confirmed, so nothing was charged. Try again or use another card." }); });
    }, 1100);
  },
  /* A card that needs the bank to confirm (3-D Secure). Shown as a test step, not as a bank */
  authenticate: function (amount, card, done) {
    let answered = false;
    const d = openDialog("Confirm this payment", '<div class="auth-box"><p class="card-test">' + icon("lock") + "<span><b>Test confirmation.</b> Your bank would show this step for some cards.</span></p>" +
      '<dl class="facts"><dt>Amount</dt><dd class="num">' + money(amount) + "</dd><dt>Card</dt><dd>" + escapeHTML(card.brand) + " ending " + card.last4 + "</dd></dl>" +
      '<div class="modal-actions"><button type="button" class="btn btn--ghost" data-auth="no">Fail it</button><button type="button" class="btn" data-auth="yes">Confirm</button></div></div>');
    d.addEventListener("click", function (e) { const b = e.target.closest("[data-auth]"); if (b) { answered = true; d.close(); done(b.getAttribute("data-auth") === "yes"); } });
    d.addEventListener("close", function () { if (!answered) done(false); });
  },

  /* ---------- Receipts ---------- */
  method: function (p) { return p.method === "card" ? (p.card ? p.card.brand + " ending " + p.card.last4 : "Card") : p.method === "invoice" ? "Invoice to employer" : "Scholarship or fee waiver"; },
  receipt: function (p) {
    const name = Session.user() && Session.user().role === "student" ? Session.user().name : accountOf("student").name;
    const d = openDialog("Receipt " + p.ref, '<div class="receipt"><div class="receipt-head"><span data-brand="name">' + escapeHTML(Brand.get().name) + "</span><span>" + formatDate(isoOf(new Date(p.at))) + "</span></div>" +
      "<p>" + escapeHTML(name) + "<br>" + escapeHTML(this.method(p)) + "</p>" +
      '<table class="receipt-lines"><caption class="visually-hidden">Courses</caption><thead><tr><th scope="col">Course</th><th scope="col">Status</th><th scope="col" class="num">Fee</th></tr></thead><tbody>' + p.lines.map(function (l) {
        const c = findCourse(l.course), s = PAY_STATUS[l.status];
        return "<tr><td>" + (c ? escapeHTML(c.code + " " + c.title) : "Removed course") + "<br><small>" + escapeHTML(findTerm(l.term).name) + "</small></td><td>" + badge(s[0], s[1]) + '</td><td class="num">' + money(l.fee) + "</td></tr>";
      }).join("") + "</tbody><tfoot>" +
      [["Charged", ["paid"]], ["On hold", ["held"]], ["Returned", ["released", "refunded"]], ["To be invoiced", ["invoiced"]]].map(function (r) { const v = Payments.total(p, r[1]); return v ? '<tr><th scope="row" colspan="2">' + r[0] + '</th><td class="num">' + money(v) + "</td></tr>" : ""; }).join("") +
      '</tfoot></table><p class="hint">Prototype receipt: no money was taken.</p></div><div class="modal-actions"><button type="button" class="btn btn--ghost" data-print>' + icon("download") + "Print or save as PDF</button></div>", "modal--receipt");
    d.querySelector("[data-print]").addEventListener("click", function () { document.body.classList.add("printing-receipt"); window.print(); document.body.classList.remove("printing-receipt"); });
    return d;
  }
};
