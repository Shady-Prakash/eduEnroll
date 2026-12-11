/* eduEnroll – login page */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("login-form");
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const alertBox = document.getElementById("login-alert");
  const show = document.getElementById("show-password");

  function showError(input, text) {
    document.getElementById(input.id + "-err").textContent = text;
    input.closest(".field").classList.toggle("has-error", !!text);
    input.setAttribute("aria-invalid", text ? "true" : "false");
  }

  function enter(mail, pass) {
    if (Session.login(mail, pass)) { checkAccess(); return; } /* opens the dashboard */
    alertBox.textContent = "That email and password don't match an account. Check both, or use a demo account.";
    password.value = "";
    password.focus();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    alertBox.textContent = "";
    showError(email, !email.value.trim() ? "Enter your email address." : email.validity.typeMismatch ? "Enter an email like name@example.com." : "");
    showError(password, password.value ? "" : "Enter your password.");
    const bad = form.querySelector('[aria-invalid="true"]');
    if (bad) { bad.focus(); return; }
    enter(email.value, password.value);
  });
  [email, password].forEach(function (input) {
    input.addEventListener("input", function () { if (input.getAttribute("aria-invalid") === "true") showError(input, ""); });
  });

  show.addEventListener("change", function () { password.type = show.checked ? "text" : "password"; });

  document.getElementById("demo-accounts").addEventListener("click", function (e) {
    const btn = e.target.closest("[data-role]");
    if (!btn) return;
    enter(ACCOUNTS.find(function (a) { return a.role === btn.getAttribute("data-role"); }).email, DEMO_PASSWORD);
  });
});
