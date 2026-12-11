/* eduEnroll – contact form validation and feedback */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("contact-form");
  const alertBox = document.getElementById("contact-alert");
  const msg = document.getElementById("c-msg");
  const counter = document.getElementById("c-msg-count");
  const phoneField = document.getElementById("phone-field");
  const phone = document.getElementById("c-phone");
  const courseSel = document.getElementById("c-course");

  courseSel.innerHTML += listedCourses().map(function (c) { return '<option value="' + c.id + '">' + c.code + " – " + escapeHTML(c.title) + "</option>"; }).join("");
  const pre = new URLSearchParams(location.search).get("course");
  if (pre && findCourse(pre)) courseSel.value = pre;

  msg.addEventListener("input", function () {
    counter.textContent = msg.value.length + " / 600";
  });

  /* Phone becomes required only when the visitor asks for a call back */
  form.querySelectorAll('input[name="reply"]').forEach(function (r) {
    r.addEventListener("change", function () {
      const wantsCall = form.querySelector('input[name="reply"]:checked').value === "phone";
      phoneField.hidden = !wantsCall;
      phone.required = wantsCall;
      if (!wantsCall) setError(phone, "");
    });
  });

  const rules = {
    "c-name": { valueMissing: "Please enter your name.", tooShort: "Your name needs at least 2 characters." },
    "c-email": { valueMissing: "Please enter your email.", typeMismatch: "That doesn't look like an email address (name@example.com)." },
    "c-topic": { valueMissing: "Please choose a topic." },
    "c-msg": { valueMissing: "Please write a message.", tooShort: "Please write at least 20 characters so we can help." },
    "c-phone": { valueMissing: "Enter a phone number so we can call you.", patternMismatch: "Use digits, spaces or + only (8–16 characters)." }
  };

  function setError(input, text) {
    input.closest(".field").classList.toggle("has-error", !!text);
    input.setAttribute("aria-invalid", text ? "true" : "false");
    document.getElementById(input.id + "-err").textContent = text;
  }

  /* HTML5 validity first, then what it can't see: an answer that is only spaces,
     or one that is too short once the spaces are trimmed off */
  function check(input) {
    const r = rules[input.id];
    const trimmed = input.value.trim();
    let text = "";
    for (const key in r) { if (input.validity[key]) { text = r[key]; break; } }
    if (!text && input.value && !trimmed && r.valueMissing) text = r.valueMissing;
    else if (!text && trimmed && input.minLength > 0 && trimmed.length < input.minLength && r.tooShort) text = r.tooShort;
    setError(input, text);
    return text;
  }

  Object.keys(rules).forEach(function (id) {
    const el = document.getElementById(id);
    el.addEventListener("blur", function () { if (el.value) check(el); });
    el.addEventListener("input", function () { if (el.getAttribute("aria-invalid") === "true") check(el); });
  });

  const consent = document.getElementById("c-consent");
  function checkConsent() {
    consent.setAttribute("aria-invalid", consent.checked ? "false" : "true");
    document.getElementById("c-consent-err").textContent = consent.checked ? "" : "Please tick the box to continue.";
    return consent.checked;
  }
  consent.addEventListener("change", function () { if (consent.getAttribute("aria-invalid") === "true") checkConsent(); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const problems = [];
    let first = null;
    Object.keys(rules).forEach(function (id) {
      const el = document.getElementById(id);
      if (id === "c-phone" && phoneField.hidden) return;
      const t = check(el);
      if (t) { problems.push(t); first = first || el; }
    });
    checkConsent();
    if (!consent.checked) { problems.push("Please confirm you understand this is a demo form."); first = first || consent; }

    if (problems.length) {
      alertBox.className = "alert alert--error";
      alertBox.innerHTML = "<strong>Your message wasn't sent. Please check " + problems.length + " field" + (problems.length > 1 ? "s" : "") + ":</strong><ul>" +
        problems.map(function (p) { return "<li>" + escapeHTML(p) + "</li>"; }).join("") + "</ul>";
      alertBox.focus();
      return;
    }

    const name = document.getElementById("c-name").value.trim().split(" ")[0];
    alertBox.className = "alert alert--success";
    alertBox.innerHTML = "<strong>Thanks, " + escapeHTML(name) + "!</strong> Your message about “" + escapeHTML(document.getElementById("c-topic").value) +
      "” is ready. We usually reply within one business day. (Demo only – nothing was sent or stored.)";
    alertBox.focus();
    form.reset();
    counter.textContent = "0 / 600";
    phoneField.hidden = true;
    phone.required = false;
    form.querySelectorAll("[aria-invalid]").forEach(function (el) { el.setAttribute("aria-invalid", "false"); });
  });
});
