/* ==========================================================================
   eduEnroll – how the school is set up: terms, levels, study areas, program.
   There are no courses or students in here. The starting courses are in js/catalogue-data.js, teachers
   create more (mycourses.html), and registrations come from the form. All are saved in the browser, see js/model.js.
   ========================================================================== */
"use strict";

/* Study periods, oldest first. Courses run from a term's first Monday. */
const TERMS = [
  { id: "t3-2026", name: "Term 3, 2026", starts: "2026-07-06", ends: "2026-09-27" },
  { id: "t4-2026", name: "Term 4, 2026", starts: "2026-10-12", ends: "2027-01-03" },
  { id: "t1-2027", name: "Term 1, 2027", starts: "2027-02-01", ends: "2027-04-25" },
  { id: "t2-2027", name: "Term 2, 2027", starts: "2027-05-03", ends: "2027-07-25", opens: "2027-03-01" }
];
/* People who can teach from the start. Admins add more on the Teachers page.
   This one has the teacher login in js/auth.js. */
const TEACHERS = ["Dr. Maya Fernando"];

/* Study levels. Each class in the timetable is for one or more of them. */
const LEVELS = [
  { id: "diploma", name: "Diploma", full: "Diploma of Information Technology", stage: "Diploma", blurb: "Practical, job-ready foundations" },
  { id: "bachelor", name: "Bachelor", full: "Bachelor of Information Technology", stage: "Undergraduate", blurb: "Build depth for a bachelor's degree" },
  { id: "master", name: "Master", full: "Master of Information Technology", stage: "Postgraduate", blurb: "Specialise and lead at master's level" }
];
/* The program students follow. Its teacher chooses a group for each course.
   need: how many to take, at most. Everyone takes all the core courses. */
const PROGRAM = {
  name: "Digital Skills major",
  about: "Short courses in the Bachelor of Information Technology, studied one evening at a time. Everyone takes the core courses, then chooses electives.",
  groups: [
    { id: "core", title: "Core courses", label: "Core", need: Infinity, courses: [] },
    { id: "tech", title: "Technology electives", label: "Technology elective", need: 2, courses: [] },
    { id: "open", title: "Open electives", label: "Open elective", need: 2, courses: [] }
  ]
};

/* Filled by loadCourses() in js/model.js */
const COURSES = [];
/* Assessments of each course: [title, type, teaching week, weighting %, instructions].
   Work is due at 11:00pm on the Sunday of that week and marked out of its weighting. */
const ASSESSMENT_PLANS = {};

/* Study areas: name, colour class (css/style.css .cat-*), icon (ICONS in js/main.js) and a line for explore menus.
   Teachers file each course under one. Add a row here (and a colour) to open a new area. */
const CATEGORY_INFO = [
  { name: "Web Development", cls: "web", icon: "code", blurb: "HTML, CSS, JavaScript and frameworks" },
  { name: "Data & Analytics", cls: "data", icon: "chart", blurb: "Python, SQL, dashboards and statistics" },
  { name: "AI & Machine Learning", cls: "ai", icon: "spark", blurb: "Models, prompts and responsible AI" },
  { name: "Cloud Computing", cls: "cloud", icon: "cloud", blurb: "AWS, Azure, DevOps and serverless" },
  { name: "Cybersecurity", cls: "cyber", icon: "lock", blurb: "Protect systems, networks and people" },
  { name: "Game Development", cls: "game", icon: "game", blurb: "Game design, Unity and 3D worlds" },
  { name: "Mobile Development", cls: "mobile", icon: "phone", blurb: "iOS, Android and cross-platform apps" },
  { name: "Design", cls: "design", icon: "pencil", blurb: "UX, UI, motion and visual design" },
  { name: "Business", cls: "business", icon: "case", blurb: "Management, projects and strategy" },
  { name: "Entrepreneurship", cls: "startup", icon: "rocket", blurb: "Start, fund and grow a venture" },
  { name: "Finance", cls: "finance", icon: "coin", blurb: "Accounting, investing and fintech" },
  { name: "Digital Marketing", cls: "marketing", icon: "megaphone", blurb: "Search, social, content and email" },
  { name: "Personal Transformation", cls: "growth", icon: "sprout", blurb: "Productivity, leadership and wellbeing" },
  { name: "Languages", cls: "languages", icon: "chat", blurb: "Speak and write with confidence" }
];
const CATEGORIES = CATEGORY_INFO.map(function (c) { return c.name; });
/* Older names, so courses and links saved before a rename still find their area */
const CATEGORY_ALIASES = { "Data Science": "Data & Analytics" };
function categoryName(name) { return CATEGORY_ALIASES[name] || name; }
function categoryInfo(name) { return CATEGORY_INFO.find(function (c) { return c.name === categoryName(name); }) || null; }

/* Instructions for tasks whose teacher hasn't written any */
const ASSESSMENT_BRIEFS = {
  Quiz: "Answer the short questions from this chapter. Write your answers below, numbered to match the question sheet.",
  Assignment: "Complete the practical task from the lesson. Paste your work or a link to it, with a short note on what you did and why.",
  Project: "Bring the course together in one finished piece. Paste a link to your project and explain your main decisions in 300 words or fewer.",
  Presentation: "Prepare a five-minute talk. Paste a link to your slides or recording with a short summary."
};

/* Lookup helper shared by every page */
function findCourse(id) {
  return COURSES.find(function (c) { return c.id === id; }) || null;
}
