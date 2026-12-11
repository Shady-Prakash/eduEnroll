/* eduEnroll – demo login and page access.
   Loaded in the <head> WITHOUT defer, so a page that needs a login redirects
   before anything is drawn. Each page says who it is for on its <html> tag:
     data-access="student" (or teacher, admin)   only that role; list several with spaces
     data-access="any"                           forwards to your own dashboard
     data-access="guest"                         the login page
   No attribute = public website page.
   This is a front-end prototype: the accounts below are sample data and can be
   read by anyone. A live system must check passwords and roles on a server. */
"use strict";

const DEMO_PASSWORD = "demo1234";
const ACCOUNTS = [
  { role: "student", name: "Alex Morgan", email: "student@eduenroll.example", studentId: "EE204518", level: "bachelor", started: "t3-2026", finishBy: "t1-2027" /* the last term to finish the program in */ },
  { role: "teacher", name: "Maya Fernando", email: "teacher@eduenroll.example", leads: [] /* filled by Teachers in model.js, from the courses */ },
  { role: "admin", name: "Jordan Lee", email: "admin@eduenroll.example" }
];

const Session = {
  user: function () {
    try {
      const email = JSON.parse(localStorage.getItem(DATA_PREFIX + "session"));
      return ACCOUNTS.find(function (a) { return a.email === email; }) || null;
    } catch (e) { return null; }
  },
  /* Returns the account, or null when the details are wrong or storage is blocked */
  login: function (email, password) {
    const account = ACCOUNTS.find(function (a) { return a.email === email.trim().toLowerCase(); });
    if (!account || password !== DEMO_PASSWORD) return null;
    try { localStorage.setItem(DATA_PREFIX + "session", JSON.stringify(account.email)); } catch (e) { return null; }
    return this.user();
  },
  logout: function () {
    try { localStorage.removeItem(DATA_PREFIX + "session"); } catch (e) { /* ignore */ }
  }
};

/* The dashboard page asked for before logging in. Only plain dashboard file
   names are accepted, so the address can't send people to another site. */
function nextPage() {
  const next = new URLSearchParams(location.search).get("next") || "";
  return /^[a-z]+\.html(\?[a-z]+=[a-z0-9-]+(&[a-z]+=[a-z0-9-]+)?)?$/.test(next) ? next : "index.html";
}

function checkAccess() {
  const access = document.documentElement.getAttribute("data-access");
  if (!access) return;
  const user = Session.user();
  if (access === "guest") {
    if (user) location.replace("dashboard/" + nextPage());
  } else if (!user) {
    const page = location.pathname.split("/").pop() || "index.html";
    location.replace("../login.html" + (page === "index.html" ? "" : "?next=" + encodeURIComponent(page + location.search)));
  } else if (access.split(" ").indexOf(user.role) === -1) {
    location.replace(user.role + ".html"); /* your own dashboard */
  }
}
checkAccess();
/* Check again after Back, and when another tab logs in or out */
window.addEventListener("pageshow", function (e) { if (e.persisted) checkAccess(); });
window.addEventListener("storage", function (e) { if (e.key === DATA_PREFIX + "session" || e.key === null) checkAccess(); });
