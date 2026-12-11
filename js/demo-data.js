/* ==========================================================================
   eduEnroll – sample data for testing
   "Load sample data" on the Privacy page fills this browser with one student's
   history, so every dashboard has something to show without clicking through
   registration, approval, payment, lessons and marking first:
     Term 3, 2026  WEB101 and CYB100 completed with a final mark
     Term 4, 2026  DAT110, WEB201 and AI110 in progress: lessons done, work
                   handed in, marked, late, a draft, an extension request, a quiz
     Term 1, 2027  LAN101 awaiting approval (invoiced), DES120 waitlisted (fee
                   held), and a request to take more courses than usual
   That is all 7 courses of the program (3 core, 2 of each elective group), so
   the student finishes by their finish date and the planner adds up.
   It also adds payments, announcements, reviews (one with a teacher's reply),
   notifications for all three roles, lesson notes and recent searches.
   The catalogue, timetable, branding and login are left as they are.
   Everything stays in localStorage and "Delete all my demo data" removes it.
   Needs js/model.js. Dates come from the terms in js/data.js.
   ========================================================================== */
"use strict";

const SampleData = (function () {
  /* Data that belongs to people, not to the catalogue: replaced on every load */
  const KEYS = ["enrolments", "payments", "plan", "submissions", "marks", "drafts", "extensions", "announcements", "reviews", "quizzes", "quizAttempts", "quizRuns",
    "activity", "loadRequests", "loadLimits", "studentRecord", "searchHistory", "notes", "watch", "lastLesson", "firstName", "goal"];

  const PAST = "t3-2026", NOW = "t4-2026", NEXT = "t1-2027";

  function at(iso, time) { return new Date(iso + "T" + (time || "10:00") + ":00").toISOString(); }
  function chapters(from, to) { const out = []; for (let i = from; i <= to; i++) out.push("w" + i); return out; }
  function due(course, term, part) { return addDays(findTerm(term).starts, (ASSESSMENT_PLANS[course][part][2] - 1) * 7 + 6); }
  function weight(course, part) { return ASSESSMENT_PLANS[course][part][3]; }
  /* A mark as a share of the task's weighting, rounded to half a mark like the marking form */
  function markOf(course, part, share) { return Math.round(weight(course, part) * share * 2) / 2; }
  function code(id) { return findCourse(id).code; }

  /* Courses the sample needs. A teacher may have deleted some: say which */
  const NEEDED = ["web101", "cyb100", "dat110", "web201", "ai110", "lan101", "des120"];
  function missing() { return NEEDED.filter(function (id) { return !findCourse(id) || !ASSESSMENT_PLANS[id]; }); }

  function build() {
    const me = accountOf("student");

    /* ---------- Enrolments ---------- */
    const enrolments = [
      { id: "web101", term: PAST, status: "Completed", date: "2026-06-15", mark: 84, completed: chapters(1, 10) },
      { id: "cyb100", term: PAST, status: "Completed", date: "2026-06-15", mark: 76, completed: chapters(1, 8) },
      { id: "dat110", term: NOW, status: "Enrolled", date: "2026-09-21", completed: chapters(1, 8), lessons: ["w9-1"] },
      { id: "web201", term: NOW, status: "Enrolled", date: "2026-09-21", completed: chapters(1, 7), lessons: ["w8-1", "w8-2"] },
      { id: "ai110", term: NOW, status: "Enrolled", date: "2026-09-24", completed: chapters(1, 6) },
      { id: "lan101", term: NEXT, status: "Pending approval", date: "2026-12-02", completed: [] },
      { id: "des120", term: NEXT, status: "Waitlisted", date: "2026-12-04", completed: [] }
    ];

    /* ---------- Payments: { id, ref, at, method, card, lines } ---------- */
    function line(course, term, status, when) { return { course: course, term: term, fee: findCourse(course).fee || 0, status: status, at: at(when) }; }
    const visa = { brand: "Visa", last4: "4242" };
    const payments = [
      { id: "p-sample-5", ref: "EE-S1D4C9", at: at("2026-12-04", "19:12"), method: "card", card: { brand: "Mastercard", last4: "4444" }, lines: [line("des120", NEXT, "held", "2026-12-04")] },
      { id: "p-sample-3", ref: "EE-S1D2B8", at: at("2026-12-02", "20:41"), method: "invoice", card: null, lines: [line("lan101", NEXT, "invoiced", "2026-12-02")] },
      { id: "p-sample-2", ref: "EE-S0921A", at: at("2026-09-21", "18:05"), method: "card", card: visa, lines: [line("dat110", NOW, "paid", "2026-09-28"), line("web201", NOW, "paid", "2026-09-28"), line("ai110", NOW, "paid", "2026-09-28")] },
      { id: "p-sample-1", ref: "EE-S0615F", at: at("2026-06-15", "12:30"), method: "card", card: visa, lines: [line("web101", PAST, "paid", "2026-06-22"), line("cyb100", PAST, "paid", "2026-06-22")] }
    ];

    /* ---------- Coursework this term ----------
       DAT110: 1 marked, 2 a draft, 3 not started with an extension request (awaiting the teacher)
       WEB201: 1 marked, 2 handed in late and waiting to be marked, 3 not started
       AI110:  1 an online quiz marked automatically, 2 marked, 3 overdue and not handed in */
    const submissions = {}, marks = {}, drafts = {}, extensions = {};
    function handIn(course, part, daysEarly, text, late) {
      const id = course + "-" + (part + 1);
      submissions[id] = { date: addDays(due(course, NOW, part), -daysEarly), text: text, file: "", late: !!late };
      return id;
    }
    function mark(id, course, part, share, feedback, daysAfter) {
      marks[id] = { mark: markOf(course, part, share), feedback: feedback, date: addDays(due(course, NOW, part), daysAfter || 6) };
    }
    mark(handIn("dat110", 0, 1, "Notebook analysis of the café sales data: https://example.com/alex/dat110-sales. I converted the dates with pd.to_datetime, tidied the item names, grouped sales by weekday and wrote three findings."),
      "dat110", 0, 0.82, "Clear findings and a tidy groupby. Label the chart axes next time, and say how you handled the two rows with no total.");
    drafts["dat110-2"] = "1. dropna() removed 14 rows, so I filled the missing prices from the menu table instead.\n2. \"Latte \" and \"latte\" were counted as two items until I used str.strip().str.lower()…";
    extensions["dat110-3"] = { days: 7, reason: "I'm working night shifts in week 11 and 12, and my manager can confirm the roster.", status: "Requested" };

    mark(handIn("web201", 0, 2, "Answers to the DOM quiz: 1 b, 2 querySelectorAll, 3 c, 4 event delegation, 5 a."),
      "web201", 0, 0.9, "Great work. Question 4 is exactly right: one listener on the list, not one on every item.");
    handIn("web201", 1, -1, "Form validator: https://example.com/alex/validator. It checks every field on blur and on submit, shows messages under each field and moves focus to the first error.", true);

    const quiz = {
      id: "qz-sample-ai110", course: "ai110", week: "w2", visible: true, minutes: 10, attempts: 2, assessment: "ai110-1",
      title: ASSESSMENT_PLANS.ai110[0][0], about: "Five questions on what AI is, and what it isn't. You have two attempts and your best one counts.",
      questions: [
        { id: "q1", kind: "one", text: "Machine learning finds patterns in data instead of following rules a person wrote.", options: ["True", "False"], correct: [0], points: 1, why: "That's the difference between a learned model and a hand-written program." },
        { id: "q2", kind: "one", text: "Which of these is generative AI?", options: ["A spam filter", "A chatbot that writes an email", "A thermostat", "A spreadsheet formula"], correct: [1], points: 1, why: "It creates new text rather than sorting what's there." },
        { id: "q3", kind: "many", text: "Which are good habits when you use an AI tool? Pick all that apply.", options: ["Check facts it gives you", "Paste in customers' private data", "Say when you used it", "Treat its answer as final"], correct: [0, 2], points: 2, why: "Check its work, protect private data and be open about using it." },
        { id: "q4", kind: "text", text: "What do we call the text you give a language model to tell it what to do?", accept: ["prompt", "a prompt"], points: 1, why: "A prompt." }
      ]
    };
    const tries = [
      { answers: { q1: [0], q2: [1], q3: [0], q4: "instruction" }, date: addDays(due("ai110", NOW, 0), -3) },
      { answers: { q1: [0], q2: [1], q3: [0, 2], q4: "Prompt" }, date: addDays(due("ai110", NOW, 0), -1) }
    ].map(function (t) {
      const score = quiz.questions.reduce(function (n, q) { return n + (isRight(q, t.answers[q.id]) ? q.points : 0); }, 0);
      return { late: false, date: t.date, score: score, total: quizPoints(quiz.questions), answers: t.answers, questions: quiz.questions };
    });
    const best = tries[1];
    submissions["ai110-1"] = { date: best.date, text: "Online quiz: " + best.score + " of " + best.total + " points.", file: "", late: false };
    marks["ai110-1"] = { mark: markOf("ai110", 0, best.score / best.total), feedback: "Marked automatically from your online quiz.", date: best.date, auto: true };
    mark(handIn("ai110", 1, 0, "Prompt comparison: I asked the same question five ways and scored each answer for accuracy and tone. Table and notes: https://example.com/alex/prompts."),
      "ai110", 1, 0.7, "Good method. Your conclusion needs one more example to back it up.", 5);

    /* ---------- The course load ---------- */
    const loadRequests = [{ id: "load-sample-1", term: NEXT, want: 5, reason: "merit", why: "My marks are strong and I'd like to take three extra electives next term while I can study full time.", status: "waiting", at: at("2026-12-05", "09:15") }];

    /* ---------- Announcements, newest first ---------- */
    const announcements = [
      { course: "ai110", title: "Prompt portfolio feedback is out", body: "Marks and comments are in Assessments. The strongest portfolios showed a weak prompt, a better one and why it worked. Use that pattern in your final plan.", date: "2026-12-09" },
      { course: "web201", title: "Project brief is up", body: "The brief for the interactive app is in chapter 9. Bring one idea to Wednesday's class and we'll pick scopes together.", date: "2026-12-08" },
      { course: "web201", title: "Office hours moved to Thursday", body: "This week's drop-in help is Thursday 6 to 7pm instead of Tuesday. Bring any validator bugs and we'll fix them together.", date: "2026-11-26" },
      { course: "dat110", title: "No class on Tuesday 22 December", body: "Tuesday's class is cancelled for the holidays. The recording from last year is in chapter 11 instead.", date: "2026-12-07" },
      { course: "dat110", title: "Statistics quiz opens Monday", body: "The quiz covers chapters 7 to 9 and is due Sunday at 11pm. Notes and calculators are fine.", date: "2026-12-03" },
      { course: "ai110", title: "Welcome to AI110", body: "Start with chapter 1 and introduce yourself in the forum. Our first live class is Monday at 6pm.", date: "2026-10-09" }
    ];

    /* ---------- Reviews: { courseId: [{ id, by, name, stars, text, at, edited, reply }] } ---------- */
    function review(id, by, name, stars, text, when, reply) { return { id: id, by: by, name: name, stars: stars, text: text, at: at(when), edited: false, reply: reply || null }; }
    const reviews = {
      web101: [
        review("rev-s1", me.email, me.name, 5, "The best start I could have had. Every class built a real page, and the feedback on my portfolio was specific.", "2026-09-30",
          { name: findCourse("web101").teacher, text: "Thank you, Alex. Your portfolio was a pleasure to mark.", at: at("2026-10-02") }),
        review("rev-s2", "sam.patel@learner.example", "Sam Patel", 4, "Clear and well paced. I wanted a little more on CSS grid.", "2026-09-28"),
        review("rev-s3", "lena.novak@learner.example", "Lena Novak", 5, "I'd never written HTML before. Now I've built and published my own site.", "2026-09-26")
      ],
      cyb100: [
        review("rev-s4", me.email, me.name, 4, "Practical and calm. The phishing exercise was an eye-opener.", "2026-09-29"),
        review("rev-s5", "tom.reyes@learner.example", "Tom Reyes", 3, "Useful content, but the project brief came out late.", "2026-09-27")
      ],
      dat110: [
        review("rev-s7", "mei.chen@learner.example", "Mei Chen", 4, "Halfway through and really enjoying it. The weekly datasets are fun.", "2026-11-20"),
        review("rev-s8", "jordan.blake@learner.example", "Jordan Blake", 5, "I use pandas at work now. The cleaning chapter alone saved me hours every week.", "2026-09-25",
          { name: findCourse("dat110").teacher, text: "That's the best kind of feedback, Jordan. Thanks for sharing it.", at: at("2026-09-27") }),
        review("rev-s9", "aroha.ngata@learner.example", "Aroha Ngata", 4, "Tuesday evenings suit my shifts and the recordings are up the next morning. More practice data, please.", "2026-09-22")
      ]
    };
    /* Other learners' reviews from last term, so course pages on the website have something to show.
       The wording reflects what learners said matters most: fitting study around work, quick feedback, and real projects. */
    [
      ["des120", "rev-o1", "nina.kowalski", "Nina Kowalski", 5, "I ran my first user interviews in week 2. The usability test changed my whole design, and that's now my portfolio piece.", "2026-09-24", "Your test plan was one of the best I've seen, Nina."],
      ["des120", "rev-o2", "omar.haddad", "Omar Haddad", 5, "Practical from the first class. The feedback on my wireframes was specific and quick.", "2026-09-23"],
      ["des170", "rev-o3", "grace.liu", "Grace Liu", 5, "The affinity-mapping session finally made synthesis click. I used the readout template at work the next week.", "2026-09-26"],
      ["des170", "rev-o4", "ethan.moore", "Ethan Moore", 4, "Great content. Recruiting five testers in a week was harder than I expected, so start early.", "2026-09-21", "Good tip for future students. We've added a recruiting checklist to chapter 2."],
      ["dat150", "rev-o5", "sara.ali", "Sara Ali", 5, "My dashboards are clearer and I stopped using 3D pie charts. The redesign task was eye-opening.", "2026-09-25"],
      ["ai210", "rev-o6", "kai.tanaka", "Kai Tanaka", 5, "Clear explanations, and the project clinic in week 11 got my model working.", "2026-09-26"],
      ["cld110", "rev-o7", "ben.walsh", "Ben Walsh", 4, "Launched my first server in week 3. A cost alert from chapter 8 already saved me money.", "2026-09-22"],
      ["fin110", "rev-o8", "lucy.evans", "Lucy Evans", 5, "Free, plain-language and useful. I've kept my budget for three months now.", "2026-09-27"],
      ["fin110", "rev-o9", "dev.sharma", "Dev Sharma", 4, "Good on super and tax basics. I'd like a chapter on renting versus buying.", "2026-09-20"],
      ["pt210", "rev-o10", "chloe.martin", "Chloe Martin", 5, "I dreaded presentations. Recording a talk each week and getting notes on it made the difference.", "2026-09-24"],
      ["bus105", "rev-o11", "liam.hughes", "Liam Hughes", 4, "Useful for my small business. The campaign brief template is the thing I use most.", "2026-09-23"],
      ["ai110", "rev-o12", "rosa.diaz", "Rosa Diaz", 5, "The prompting chapter alone was worth it, and it's free. Great for people who aren't technical.", "2026-09-25"]
    ].forEach(function (r) {
      if (!findCourse(r[0])) return;
      (reviews[r[0]] = reviews[r[0]] || []).push(review(r[1], r[2] + "@learner.example", r[3], r[4], r[5], r[6], r[7] ? { name: findCourse(r[0]).teacher, text: r[7], at: at(addDays(r[6], 2)) } : null));
    });
    /* Two more for every other course, so no course page says "New course": [course, name, stars, text, teacher's reply] */
    [
      ["web201", "Hamish Reid", 5, "The form validator assignment taught me more than any tutorial. Wednesday classes were the highlight of my week."],
      ["web201", "Yuki Mori", 4, "Great pace. Async/await finally makes sense, but the project sprint felt short.", "Thanks, Yuki. We've moved the project brief two weeks earlier this term."],
      ["web330", "Fatima Zahra", 5, "I deployed a full app with sign-in and tests. It's now the first thing on my CV."],
      ["web330", "Connor Walsh", 4, "Hard but fair. Budget extra hours for the authentication chapter."],
      ["dat220", "Anika Desai", 5, "The fairness chapter changed how I think about models at work."],
      ["dat220", "Marco Bianchi", 4, "Solid foundations. I'd have liked more time on feature engineering."],
      ["bus210", "Rebecca Stone", 5, "Saturday mornings on campus worked well alongside my full-time job. I used the risk register at work straight away."],
      ["bus210", "Tariq Aziz", 4, "Practical and clear. The Agile chapter was the most useful for me."],
      ["des230", "Ella Fitzgerald", 5, "Learning to respect reduced-motion settings made my animations better, not worse."],
      ["des230", "Samir Khan", 4, "Fun and creative. The showcase was a great finish."],
      ["cyb240", "Jack Thompson", 5, "The lab was safe, legal and genuinely challenging. The report-writing feedback was gold.", "Your penetration test report was excellent, Jack. Well done."],
      ["cyb240", "Priyanka Rao", 5, "The CTF practice was the best part. Clear rules about what's in scope from day one."],
      ["lan101", "Carlos Mendes", 5, "My emails are shorter and I get faster replies. The meeting phrases helped me speak up."],
      ["lan101", "Linh Tran", 4, "Friendly teacher and useful role plays. I wanted more practice with phone calls."],
      ["lan150", "Sophie Turner", 5, "I read hiragana in four weeks and ordered dinner in Japanese on my trip."],
      ["lan150", "Raj Patel", 5, "Patient, fun and well organised. The kanji flashcards were great."],
      ["cyb180", "Daniel Ortiz", 4, "The hardening lab was the most practical thing I've done in a course."],
      ["cyb180", "Mia Johansson", 5, "Firewalls and VPNs finally make sense. Clear explanations every week."],
      ["bus110", "Grace Okoye", 4, "A good start for someone with no business background. The case studies were relatable."],
      ["bus110", "Peter Novak", 4, "Clear and practical. The profit and loss chapter was the most useful for my side business."],
      ["bus320", "Hannah Weiss", 5, "The case workshop was the closest thing to real consulting work I've done."],
      ["bus320", "Arjun Mehta", 4, "Demanding reading, but the frameworks stuck. I'd recommend it for anyone moving into management."],
      ["mkt210", "Zoe Clarke", 5, "My blog traffic doubled in two months after the keyword chapter."],
      ["mkt210", "Ibrahim Yusuf", 4, "Useful templates. I'd like more on technical SEO."],
      ["mkt320", "Olivia Chen", 5, "A/B testing properly changed how my team makes decisions."],
      ["mkt320", "Noah Williams", 4, "Strong on attribution. The growth plan presentation was nerve-racking but worth it."],
      ["lan220", "Ana Silva", 5, "Plain English changed my reports. My manager noticed in a week."],
      ["lan220", "Wei Zhang", 4, "Good feedback on every piece of writing. The proposals chapter was the hardest."],
      ["ai330", "Lucas Martin", 5, "From backpropagation to fine-tuning in one term. Tough, but the best course I've taken."],
      ["ai330", "Aisha Bello", 5, "The evaluation and safety chapter should be required for everyone working with AI.", "Thank you, Aisha. That's the chapter I care most about too."],
      ["cld210", "Ryan O'Brien", 4, "The infrastructure as code lab was excellent. Some readings were long."],
      ["cld210", "Leila Hosseini", 5, "Designing for failure is now how I think about every system."],
      ["cld320", "Tom Nguyen", 5, "My team now deploys several times a day. The incident review chapter was a highlight."],
      ["cld320", "Sarah Kim", 4, "Kubernetes is hard, and this course made it manageable."],
      ["gam110", "Max Fischer", 5, "Paper prototyping felt silly at first. Then it saved me weeks."],
      ["gam110", "Isla Brown", 4, "Great playtesting advice. I'd like a little more on level design."],
      ["gam210", "Ethan Park", 5, "I published my first game on itch.io in week 10."],
      ["gam210", "Amara Obi", 5, "Godot was easier than I expected with this teacher. Great weekly challenges."],
      ["gam320", "Oscar Lindqvist", 4, "The team project was hard work but realistic. Shaders were the toughest week."],
      ["gam320", "Freya Wilson", 5, "Enemy AI and pathfinding finally clicked. Brilliant teacher."],
      ["mob110", "Jasmine Lee", 4, "A friendly first step into apps. Testing on real phones taught me a lot."],
      ["mob110", "Ali Rahimi", 5, "I went from no experience to a working app with three screens."],
      ["mob210", "Chris Evans", 5, "One codebase on both phones. The state management chapter was excellent."],
      ["mob210", "Nadia Petrova", 4, "Clear and well paced. The release builds week needed more time."],
      ["mob320", "Ben Taylor", 5, "The accessibility audit changed how I build apps. Very practical."],
      ["mob320", "Keisha Grant", 4, "Deep and demanding, and worth it for anyone building native apps professionally."],
      ["ent110", "Rosa Martinez", 5, "I made my first three sales before the course ended. Customer interviews were the key."],
      ["ent110", "Tom Hughes", 4, "Encouraging and practical. Pitch night was a great finish."],
      ["ent210", "Mei Lin", 5, "Testing assumptions saved me from building the wrong product."],
      ["ent210", "Josh Adams", 4, "Great experiments framework. Demo day feedback was honest and useful."],
      ["ent320", "Victoria Hale", 5, "The term sheet chapter alone was worth the fee. Real investors on the final panel."],
      ["ent320", "Kwame Asante", 4, "Excellent content on valuation. Fast-paced for beginners."],
      ["fin210", "Laura Bennett", 4, "Double-entry finally makes sense. Plenty of practice questions."],
      ["fin210", "Sanjay Gupta", 5, "I can now read a balance sheet with confidence. Clear and patient teaching."],
      ["fin320", "Matthew Cole", 5, "The DCF model assignment was tough and very realistic."],
      ["fin320", "Elena Rossi", 4, "Great on portfolio theory. The behavioural finance chapter was eye-opening."],
      ["pt110", "Jade Murphy", 5, "The two-minute start trick changed how I study. Short and practical every week."],
      ["pt110", "Ahmed Saleh", 4, "Useful and easy to follow. I kept the weekly review habit after the course."],
      ["pt320", "Nicole Harris", 5, "The difficult conversations chapter helped me handle a hard situation at work the following week."],
      ["pt320", "Samuel Osei", 5, "Thoughtful, practical and kind. I'm a better manager for it."]
    ].forEach(function (r, i) {
      if (!findCourse(r[0])) return;
      const when = addDays("2026-09-19", i % 9), by = r[1].toLowerCase().replace(/[^a-z ]/g, "").replace(/ /g, ".") + "@learner.example";
      (reviews[r[0]] = reviews[r[0]] || []).push(review("rev-m" + (i + 1), by, r[1], r[2], r[3], when, r[4] ? { name: findCourse(r[0]).teacher, text: r[4], at: at(addDays(when, 2)) } : null));
    });

    /* ---------- Notifications for each role, newest first ---------- */
    function note(to, when, n) { return Object.assign({ id: "n-sample-" + to + "-" + when.replace(/\D/g, ""), to: to, at: at(when.slice(0, 10), when.slice(11) || "10:00"), read: false }, n); }
    const activity = [
      note("admin", "2026-12-05T09:15", { icon: "inbox", title: "Course load request", text: me.name + " asks to take 5 courses in " + findTerm(NEXT).name + ".", href: "students.html", key: "load-" + NEXT }),
      note("admin", "2026-12-04T19:12", { icon: "inbox", title: "1 new registration request", text: me.name + ", " + code("des120") + " for " + findTerm(NEXT).name + ".", href: "requests.html" }),
      note("admin", "2026-12-02T20:41", { icon: "inbox", title: "1 new registration request", text: me.name + ", " + code("lan101") + " for " + findTerm(NEXT).name + ".", href: "requests.html" }),
      note("teacher", "2026-12-06T21:30", { icon: "calendar", title: "Extension requested", text: me.name + " asks for 7 more days for " + ASSESSMENT_PLANS.dat110[2][0] + " (" + code("dat110") + ").", href: "assessments.html?open=dat110-3", key: "ext-dat110-3" }),
      note("teacher", "2026-11-23T08:10", { icon: "file", title: ASSESSMENT_PLANS.web201[1][0] + " handed in", text: me.name + " handed in " + code("web201") + " work a day late. It's ready to mark.", href: "assessments.html?open=web201-2", key: "work-web201-2" }),
      note("student", "2026-11-21T16:00", { icon: "check", title: ASSESSMENT_PLANS.ai110[1][0] + " marked", text: code("ai110") + ": " + marks["ai110-2"].mark + " out of " + weight("ai110", 1) + ".", href: "assessments.html?open=ai110-2", key: "mark-ai110-2" }),
      note("student", "2026-12-08T09:00", { icon: "megaphone", title: "Project brief is up", text: code("web201") + ": the brief for the interactive app is in chapter 9.", href: "announcements.html" }),
      Object.assign(note("student", "2026-11-21T09:00", { icon: "check", title: ASSESSMENT_PLANS.dat110[0][0] + " marked", text: code("dat110") + ": " + marks["dat110-1"].mark + " out of " + weight("dat110", 0) + ".", href: "assessments.html?open=dat110-1", key: "mark-dat110-1" }), { read: true })
    ];

    /* ---------- Lessons: notes beside a video, where it was left, the last lesson opened ---------- */
    const notes = { "w3-2": [
      { id: "note-s1", t: 95, text: "loc uses labels, iloc uses positions. df.loc[0:5] includes row 5, df.iloc[0:5] doesn't.", at: at("2026-10-27", "19:40") },
      { id: "note-s2", t: 412, text: "Ask in class: when is pivot_table better than groupby?", at: at("2026-10-27", "19:52") }
    ] };

    return {
      enrolments: enrolments, payments: payments, submissions: submissions, marks: marks, drafts: drafts, extensions: extensions,
      announcements: announcements, reviews: reviews, quizzes: [quiz], quizAttempts: { "qz-sample-ai110": tries }, activity: activity,
      loadRequests: loadRequests, notes: notes, watch: { "w9-2": 260 }, lastLesson: { dat110: "w9-1", web201: "w8-2", ai110: "w7-1" }, firstName: me.name.split(" ")[0], goal: "75",
      searchHistory: [
        { q: "data", n: 3, at: at("2026-12-09", "20:10") }, { q: "cloud", n: 1, at: at("2026-12-02", "20:30") },
        { q: "design", n: 2, at: at("2026-12-01", "21:00") }, { q: "javascript", n: 1, at: at("2026-11-18", "19:00") }
      ]
    };
  }

  return {
    /* Replace people's data with the sample. Returns "" when it worked, or why it didn't */
    load: function () {
      const gone = missing();
      if (gone.length) return "The sample needs courses that aren't in this browser any more (" + gone.join(", ") + "). Delete all demo data, reload the page, then try again.";
      const data = build();
      KEYS.forEach(function (k) { Store.remove(k); });
      Object.keys(data).forEach(function (k) { if (KEYS.indexOf(k) !== -1) Store.set(k, data[k]); });
      return "";
    }
  };
})();

/* Every browser gets the sample once, so the website and all three portals have something to show.
   SAMPLE_VERSION goes up when the sample changes enough that every browser should get it again; that load
   replaces what's saved, like "Load sample data". Apart from that, it loads on a first visit unless the
   browser already has someone's own registrations, payments, plans or reviews, and never after "Delete all
   my demo data" (which sets sample to "off"). If courses it needs are missing, it tries again next time. */
const SAMPLE_VERSION = 2;
(function loadSampleOnce() {
  const was = Store.get("sample", ""), newer = Store.get("sampleVersion", 0) < SAMPLE_VERSION;
  let go = newer;
  if (!newer) {
    if (was && was !== "failed") return;
    go = !["enrolments", "payments", "plan", "submissions", "reviews"].some(function (k) {
      const v = Store.get(k, null);
      return v && (Array.isArray(v) ? v.length : Object.keys(v).length);
    });
    if (!go) { Store.set("sample", "skipped"); return; }
  }
  const problem = SampleData.load();
  Store.set("sample", problem ? "failed" : "loaded");
  if (problem) return;
  Store.set("sampleVersion", SAMPLE_VERSION);
  /* Say so once, on the page where it happened */
  document.addEventListener("DOMContentLoaded", function () {
    if (typeof toast === "function") toast("Sample data loaded. Log in as the student, teacher or admin to see it in the portals.", "success");
  });
})();

document.addEventListener("DOMContentLoaded", function () {
  const btn = document.getElementById("load-sample");
  if (!btn) return;
  btn.addEventListener("click", function () {
    confirmAction({
      title: "Load sample data?",
      body: "This replaces registrations, payments, coursework, reviews and notifications in this browser with a sample student's. The courses, timetable and branding stay.",
      cancel: "Cancel", action: "Load sample data",
      onConfirm: function () {
        const problem = SampleData.load();
        if (problem) { toast(problem, "error"); return; }
        Store.set("sample", "loaded");
        Store.set("sampleVersion", SAMPLE_VERSION);
        toast("Sample data loaded. Log in as the student, teacher or admin to see it.", "success");
      }
    });
  });
});
