# eduEnroll – Online Course Registration (ICT726 Assignment 3)

A static website (HTML5, two external CSS files, vanilla JavaScript) for an online course
registration business, with Moodle-style learning features. No frameworks, no templates,
no server-side code. All "data" lives in the browser's localStorage.

## Run it locally
Needs [Node.js](https://nodejs.org) and Yarn.

```
yarn          # first time only: installs the dev server
yarn start    # opens http://localhost:3000 and reloads when you save a file
```

Press `Ctrl + C` to stop. Yarn only runs the local dev server (`browser-sync`). The website has no
dependencies or build step, and still works by opening `index.html` directly.

## Website and dashboard
The **website** is public and only for browsing. Choosing courses, registering and learning happen in the
**dashboard**, which needs a login.

| Demo account | Password | Opens |
|---|---|---|
| `student@eduenroll.example` | `demo1234` | My learning |
| `teacher@eduenroll.example` | `demo1234` | Teacher dashboard |
| `admin@eduenroll.example` | `demo1234` | Admin dashboard |

- Logging in opens the dashboard for that role. If you're already logged in, `login.html` goes straight there.
- Opening a dashboard page while logged out goes to the login page, then back to the page you wanted.
- Each role can open only its own pages. Logging out also logs out other open tabs.
- **This is a front-end demo, not real security.** The accounts are in `js/auth.js` for anyone to read. A live system would check passwords and roles on a server.

## Who does what
| | Teacher | Admin |
|---|---|---|
| Course | Creates it; writes the details, chapters, lessons, assessments and quizzes; publishes, copies or deletes it | Can't create or edit it |
| Enrolment | Sees it | Seats, fee, closing date, opening and closing, approving students |
| Timetable | Cancels a class or leaves a note | Creates and moves classes |
| Students | Sees who is in the course | Course limit per term (usual 4, up to 6), requests for more, finish-by term |
| Other | Marks, extensions, announcements, replies to reviews | Teachers, branding, demand |

**Students** register and pay for up to 4 courses a term. Only an admin can raise that, for one term, up to 6. See "Course load" below.

## Pages
Every website page has the same header: **Explore** (a menu of courses by study level and by category, with counts), Courses, How it works, Teachers (with the photo gallery), About, Contact, a **search box with suggestions**, and Log in. The current page is marked with `aria-current`. From 1100px wide every link sits on one line; below that the Menu button opens them as a list (`js/explore.js`, `js/main.js`).

- **Study levels:** Diploma, Undergraduate (Bachelor) and Postgraduate (Master). A course's levels come from the classes it is timetabled for, so nothing extra has to be entered.
- **Categories (14):** Web Development, Data & Analytics, AI & Machine Learning, Cloud Computing, Cybersecurity, Game Development, Mobile Development, Design, Business, Entrepreneurship, Finance, Digital Marketing, Personal Transformation and Languages. Each has a colour, an icon and a blurb (`CATEGORY_INFO` in `js/data.js`). Courses saved as "Data Science" now show as Data & Analytics.
- **Search suggestions:** when the box is empty, recent searches and those you repeat most; while typing, matching past searches, courses, categories and study levels, plus "Did you mean" for small typos. Arrow keys move through them, Enter picks, Escape closes and Delete removes a past search. History is kept only in this browser (`searchHistory`) and cleared by "Clear history" or "Delete all my demo data".

| Website (public) | Purpose |
|---|---|
| `index.html` | Home, laid out like LinkedIn Learning's landing page in this site's own brand: a light hero with an "open now" pill, search with suggestions, "Popular" topic chips and an AI-generated photo (`images/hero-learner.webp`); figures; "Explore top courses" (Technology, Business and Creative & personal growth tabs, topic chips, and a sliding row of course tiles); learning paths for Diploma, Undergraduate and Postgraduate; "Popular right now" (best-rated courses still open); "Why learn here"; registration steps; stories; FAQ; call to action |
| `courses.html` | Catalogue with faceted search (`js/browse.js`): study-level tabs in the banner, a scrolling category rail where you can pick several categories (or "All categories"),  a search box (press `/`), quick searches, and a filter panel for availability, study level, category (busiest first, "Show all"), difficulty, price (slider and "free only"), class day, time of day, length, where, and rating. Each choice shows how many courses it would leave. Choices in one group widen the list and groups narrow it. Chosen filters show as removable pills; there are 7 sort orders and grid or list view. Everything is kept in the address, so a filtered list can be shared. When nothing matches, the page suggests which filter to remove. On phones and tablets the panel slides in |
| `course.html?id=…` | Course description, chapters, assessments, "Log in to register" |
| `how-it-works.html` | How it works: the six steps from finding a course to a certificate, the captioned registration video (MP4 + WebM + VTT), what's inside every course, fees and the course limit, term dates, and the welcome audio (MP3 + OGG). Replaces the old Program page |
| `teachers.html` | Teachers: a card for everyone who teaches a published course (study areas, courses, lessons, rating), the 8-photo gallery with filters and a keyboard-accessible lightbox, and "Teach with us". Replaces the old Gallery page |
| `about.html` | Story, roles, teachers, FAQ |
| `contact.html` | Contact details, social links, validated contact form |
| `privacy.html` | Privacy & ethics notice, "Load sample data" and "Delete all my demo data" buttons |
| `404.html` | "Page not found" with links back into the site (GitHub Pages shows it for any missing address) |
| `login.html` | Login form and demo accounts |

| Dashboard (login needed) | Purpose |
|---|---|
| `dashboard/student.html` | Student, My learning: next thing to do, courses, next classes, due next, announcements |
| `dashboard/timetable.html` | Student and teacher: day or week calendar. Students can download it for their calendar app, teachers can cancel a class or leave a note |
| `dashboard/assessments.html` | Student: marks per course, search and filters, submit work (drafts save as you type), ask for more time, read feedback. Teacher: mark the same work and answer extension requests |
| `dashboard/quizzes.html` | Student: quizzes to take. Teacher, one course, **Quizzes**: create them, write questions, show or hide them, read results |
| `dashboard/quiz.html?id=…` | Student: take a timed quiz, marked automatically. Teacher: preview it |
| `dashboard/program.html` | Student, My program: credit points and electives still to choose |
| `dashboard/planner.html` | Student, Study planner: drag courses between terms, with clash and prerequisite checks |
| `dashboard/courses.html` | Student, Find courses: by timetable or the full list with "Fits my timetable" |
| `dashboard/course.html?id=…` | Student: add a course, chapters with lessons, their lengths and your ticks, Resume learning, announcements |
| `dashboard/register.html` | Student: three-step registration form with HTML5 + JS validation, and card checkout (test cards) in step 3 |
| `dashboard/learn.html?id=…` | Student, the course player. Opening a course swaps the dashboard menu for the course: "Back to …" (where you came from), then numbered chapters with their lessons, quizzes and each lesson's downloadable resources. Folds to a slim rail; on a phone the Menu button becomes Contents. Contents with search, lessons, Mux video, progress, resume, notebook, reviews, certificate. Teacher: the same as a preview, nothing saved |
| `dashboard/payments.html` | Student: fees on hold, paid and returned, with receipts. Admin: the same from the school's side |
| `dashboard/students.html` | Admin: each student's course load by term, requests to take more courses, the finish-by term and whether they'll make it |
| `dashboard/teacher.html` | Teacher home: work to mark, extension requests, next classes |
| `dashboard/mycourses.html` | Teacher, My courses: all your courses, and creating one by typing its chapters and lessons (or copying a course) |
| `dashboard/content.html` | Teacher, one course, **Content**: chapters and lessons, lesson editor with Mux video preview and free previews, drafts, publishing, opening dates, chapters in order, copying between courses |
| `dashboard/coursework.html` | Teacher, one course, **Assessments**: what students hand in, due weeks, weights and instructions |
| `dashboard/details.html` | Teacher, one course, **Details**: name, description, skills, length, and a preview of the course card |
| `dashboard/class.html` | Teacher, one course, **Students**: progress and marks |
| `dashboard/announcements.html` | Teacher, one course, **Announcements**: post and see earlier ones |
| `dashboard/admin.html` | Admin dashboard, laid out by UX principles. **Hierarchy:** one large headline figure (registrations) with a plain-language summary and its trend chart. **Action first:** a "Needs you" to-do list beside it, most urgent first, each row one large target, with the term's dates and countdown underneath (on a phone it comes first). **Fewer choices:** four supporting figures with change since the previous period. **Insight over data:** "What stands out" turns the figures into sentences, each with a next step. **Grouping:** charts sit under Money, Courses and seats, and Student feedback. **Progressive disclosure:** the six fullest courses first, the rest one click away; highest and lowest rated courses, with every rating in a table. Choose the term and 7, 30 or 90 days. Every chart has a tooltip and "Show the numbers" |
| `dashboard/requests.html` | Registration requests, checked for clashes, prerequisites and seats. Approve several at once, or reject with a reason |
| `dashboard/enrolment.html` | Admin: open or close enrolment for a term or one course, and set the seats, fee and closing date of each published course |
| `dashboard/schedule.html` | Admin: timetable calendar with day, week, month and list views. Click or drag to create, drag to move or resize, repeating classes, clash checks, free times and rooms, copy a term, undo |
| `dashboard/teachers.html` | Admin: add a teacher, or hand a course over to another one |
| `dashboard/branding.html` | Admin: name, logo, colours, font and corners, with a live preview and a style guide |
| `dashboard/demand.html` | Admin: planned students against seats for each term |

`dashboard/index.html` opens the right dashboard for your role. `register.html` and `dashboard.html` forward from the old addresses.

## Reusable code
See [ARCHITECTURE.md](ARCHITECTURE.md) for the layers, main decisions and limits.

- **Video** (`js/video.js`): one player for Mux, video files, YouTube and Vimeo. `Video.mount(el, address, { start, onTime, onEnd, onLength })`.
- **Checkout** (`js/pay.js`): the card form, its checks and receipts. `Payments` in `js/model.js` keeps the holds and their status.
- **Learning resources** (`js/files.js`): files a teacher attaches to a lesson (PDF, Word, slides, spreadsheets, code, any type, up to 25 MB). The lesson keeps `files: [{ id, name, size, type }]`; the file itself is kept in IndexedDB. `Files.put(file)`, `Files.download(meta)`, `Files.row(meta)` and `bindDownloads(el, lookup)`. "Delete all my demo data" removes them too.
- **Reviews** (`js/reviews.js`): stars, the rating summary, the review form and teacher replies. `ReviewsUI.html(course, { me })` and `ReviewsUI.bind(...)`, used by the course page and the player.
- **Course load** (`Load`, `finishPlan()` in `js/model.js`; `loadCard()` and `askForMore()` in `js/dash-common.js`): the per-term limit, requests to raise it, and the finish-on-time check.
- **Charts** (`js/charts.js`): small SVG charts with no library: `Charts.line`, `columns`, `meters`, `split`, `ranked` and `spark`, plus `Charts.bind(root)` for tooltips and arrow keys. Colours are the `--viz-1` to `--viz-5` tokens, checked for colour-blind separation. Each chart includes a table of its numbers.
- **Course workspace** (`js/dash-course.js`): `courseBar(tab)` puts a course's name, status and tabs on every page about it.
- **One sidebar for all dashboards** (`js/dash-common.js`). To add a page, add one line to the `NAV` list (file, label, icon, optional number) and an HTML file with a `<main>`.
- **One data model** (`js/model.js`): terms, study plan, registration rules, classes, assessments. Pages never keep their own copy.
- **One timetable and one assessments page** serve several roles instead of a copy for each.
- **Type and colour tokens** (top of `css/style.css`): every text size, weight, colour and corner in both stylesheets. Run `yarn check:styles` after changing CSS: it fails on one-off values.
- **Brand** (`js/brand.js`): name, logo, colours and font in one place. Change `BRAND_DEFAULT`, or use Admin, Branding. Shades are worked out from four colours and kept readable.
- **Rich text** (`js/richtext.js`): the lesson editor and the safe way to show what it saves. Nothing is stored as HTML.
- **Action menu** (`popMenu()` in `js/dash-common.js`) for "more" buttons.
- **Quick find and notifications** (`js/dash-find.js`) on every dashboard page. Ctrl+K or ⌘K finds pages, courses, assessments, quizzes and tasks. The bell lists what other roles did that affects you.
- **One Undo** (`undoable()` in `js/main.js`) for changes to saved data.
- **One date and time picker** (`js/pickers.js`) for every date and time field. Pages only add rules, such as which days are outside a term. The timetable's mini calendar uses the same month grid.
- **Building blocks** in `js/dash-common.js`: `panel()`, `kpis()`, `dataTable()`, `notice()`, `listFilters()`, `emptyState()`, `badge()`. The role scripts only describe what each view contains.
- **Shared by website and dashboard** (`js/main.js`, `js/catalogue.js`, `js/course.js`): icons, course cards, weekly timetable, filter bar, course page, dialogs and messages.
- **Layouts follow the space available** (CSS container queries), so the same parts work with the sidebar open, collapsed or on a phone.

## Learning and payments (ideas from Udemy, Moodle and The Course All)
| Idea | From | Where |
|---|---|---|
| **Course player** laid out like Udemy and LinkedIn Learning: opening a course replaces the dashboard menu with **Course contents** (a "Back to …" link that returns where you came from, with a short slide animation), each lesson's **downloadable resources** (PDF, Word, slides or any file the teacher attaches), and **Contents** on the left (numbered chapters, a tick, type and length for each lesson, "Now playing", a search box, and a button to hide them), the lesson in the middle, and **Overview**, **Notebook** and **Reviews** tabs under it | LinkedIn Learning, Udemy | `dashboard/learn.html`, `js/learn.js` |
| **Certificate of completion** in the Overview tab once every lesson is done, printable | LinkedIn Learning | `js/learn.js` |
| **Learning resources**: teachers drop files onto a lesson in the editor; students download them under the lesson and from the course contents | Udemy | `js/files.js`, `js/dash-content.js`, `js/learn.js` |
| **Reviews**: students in a course give 1 to 5 stars and a few words, and can edit or delete them; the teacher can reply. The average shows on the course page and course cards | Udemy, LinkedIn Learning | `js/reviews.js`, `Reviews` in `js/model.js` |
| **Curriculum builder**: every chapter with its lessons in one list, words for each lesson's state (Draft, Published, Unpublished changes), Add Video, Reading, Link, Discussion or Quiz buttons in each chapter, drag and drop, and search. The lesson editor has type cards, a video box and a settings box | Udemy's curriculum page | `dashboard/content.html`, `js/dash-content.js` |
| **Progress by lessons.** A video ticks itself off at 90% watched; other lessons with "Mark as complete" or "Complete and continue". A chapter is done when its lessons are | Udemy, Moodle activity completion | `progressOf()` and `Learning` in `js/model.js` |
| **Resume**: the player opens where you left off, and a video starts where you stopped. When a video ends, the next lesson starts in 5 seconds unless you cancel | Udemy | `js/learn.js` |
| **My notes** beside each lesson. A note on a video keeps the moment, and selecting it plays from there | Udemy | `js/learn.js` |
| **Free preview** lessons anyone can watch from the public course page | Udemy, The Course All (`isFree`) | teacher's lesson editor, `js/course.js` |
| **Open chapters in order**: each opens once the one before is finished. Opening dates still apply | Moodle restrict access | Content overview |
| **Mux video**: paste a playback ID, see the video, and its length is found by itself. MP4, YouTube and Vimeo addresses work too | The Course All (Mux) | `js/video.js`, lesson editor |
| **Card checkout**: the fee is held when the student registers, taken when the admin approves, and released if rejected or withdrawn (refunded before term starts) | Stripe (manual capture), The Course All | `js/pay.js`, Register step 3 |
| **Payments and receipts** for the student and the admin, with a printable receipt | Stripe | `dashboard/payments.html` |

**Mux.** Mux Player 3.14.1 (MIT) loads from jsDelivr the first time a Mux video is shown, with Mux's tracking turned off, so it needs the internet. Uploading needs a Mux account and a server (Mux's API keys must stay secret), so a teacher uploads in the Mux dashboard and pastes the playback ID. "Use a sample video" in the editor fills in Mux's public demo video.

**Checkout is a demonstration.** It takes [Stripe's test cards](https://docs.stripe.com/testing) only, never a real card, and nothing leaves the browser. Only the card's brand and last 4 digits are saved.

| Test card | What happens |
|---|---|
| `4242 4242 4242 4242` | Pays |
| `4000 0025 0000 3155` | Asks you to confirm (a test step, like 3-D Secure) |
| `4000 0000 0000 0002` | Declined |
| `4000 0000 0000 9995` | Not enough money |

Any future expiry date, any 3-digit code (4 for Amex). The test-card buttons above the form fill these in. A live system would use Stripe Elements for the card field, and create and capture the payment on a server.

## Course load: 4 a term, more only with an admin
| Who | What |
|---|---|
| Student | Sees "2 of 4 courses in Term 1, 2027" on Register and My program. At the limit, **Ask for a higher limit**: how many (5 or 6), why (repeating a failed course, finishing the degree on time, catching up after time away, strong results, or something else) and a sentence or two. One request per term at a time; it can be withdrawn |
| Admin | **Students** page: approves (and can give fewer than asked) or declines with a reason, or changes any term's limit directly. Never below what the student already has, never above 6. Each limit is for one term only |
| Both | The student gets a notification either way, and the admin home page lists waiting requests |

**Finishing on time.** Each student has a last term to finish the program in (the demo student: Term 1, 2027). `finishPlan()` compares the program courses left with the places left at the current limits. When they don't fit, the student sees "You may not finish by…" on My program and Register, the admin sees "May not finish on time" with a **Raise limit** button, and the admin can extend the finish date (for leave or illness, say).

Not built: a record of failed results. A student repeating a course says so in the request, and the admin checks it against the student system. A live system would read results from there and could suggest the limit itself.

## Registration rules (built in)
- **Seat limits** per course; full courses go on a **waitlist**
- **Registration deadlines**
- **Prerequisites** (another course first; may be taken in the same term)
- **Timetable clash** detection and a **course load** limit: 4 a term, unless an admin raised it for that term
- **Approval step**: new registrations are "Awaiting approval" until an admin approves or rejects them (Admin dashboard). Approving takes the held fee; rejecting releases it
- **Unenrol / withdraw request** from the Student dashboard, which releases the seat

## Design and UX
The design is built around the weekly timetable, because class time decides which courses fit together.

- **Timetable planner** (Find courses): all courses on one week. Select a class to add it; classes that clash are crossed out.
- **Course cards** show the class time and seats left. In the dashboard they also show any clash or missing prerequisite before you add the course.
- **Catalogue filters** include class day (and "Fits my timetable" in the dashboard), and are kept in the address so Back returns to the same list.
- **Selection bar** at the bottom of the student dashboard shows what you've picked, any problem, and the next step.
- **Registration in three steps** (courses, details, pay and review). Each step is checked before the next; Back keeps your answers.
- **Dashboard sidebar**: icon and label for each page, numbers for what needs attention, and the logged-in user fixed at the bottom. It collapses to icons with tooltips, and the choice is remembered. On phones it is a drawer.
- **Student dashboard** opens with the next thing to do, then your week.
- **Small changes can be undone** from the message that confirms them. Unenrolling, and deleting a chapter, quiz or course, also asks first.
- **My goal** (Assessments) shows the marks a student still needs for a Pass, Credit, Distinction or High Distinction.
- **Phones**: tables become labelled cards and main buttons are at least 44px tall.
- **Colour**: green for actions, one flat colour per study area, and yellow "highlighter" for the learner's own choices and key buttons.

## How the portals connect
Everything is saved in this browser and read through `js/model.js`, so each action shows up elsewhere. The person it affects also gets a notification:

| Someone does this | It appears here |
|---|---|
| Student puts a course in Term 1 in the planner | Register page, and Admin → Demand |
| Student registers | Admin → Requests. Once approved: timetable and assessments |
| Student submits work or asks for more time | Teacher → Marking |
| Teacher releases a mark or approves more time | Student → Assessments (mark, feedback, new due date) |
| Teacher edits or hides a lesson or chapter | Student → course page, progress and class topics |
| Teacher shows a quiz | Student → Quizzes, course page and Assessments |
| Student finishes a quiz that counts | Student → Assessments, Teacher → Marking (the teacher can change the mark) |
| Teacher cancels a class or adds a note | Student → My learning and Timetable |
| Admin releases or closes enrolment | Public website, Find courses, Register and planner |
| Admin adds, moves or deletes a class | Program page, Find courses, planner, clash checks, student and teacher timetables. A course with no classes can't be registered for |
| Teacher publishes a course | Website and program page. The admin is told to set its seats, fee and class times; students can register after that |
| Admin rejects a request | Student gets the reason, the course goes back to the study plan, and the held fee is released |
| Admin approves a request | The held fee is taken: Payments for the student and the admin |
| Student watches or ticks a lesson | Progress on My learning, the course page and Teacher → Students |
| Teacher marks a lesson as a free preview | Public course page, for anyone |
| Admin gives a teacher a course | It moves to that teacher's portal with its lessons, quizzes and marks. Clashing classes are refused |
| Teacher publishes a lesson | Student's course page, with a notification. Until then, students see the earlier version |
| Teacher sets opening dates | Chapters open by themselves on the day, for lessons, quizzes and progress |
| Admin changes seats, a fee or a closing date | Public website, Student → Find courses, and the course's Details for its teacher |

## First use: the starting catalogue, then your own data
On the first visit the site fills itself with a starting catalogue from `js/catalogue-data.js`: **42 published courses**,
three in each of the 14 study areas (one each for diploma, undergraduate and postgraduate students). There are 402 chapters,
and each chapter has notes, a video lesson slot and a discussion forum. Every course also comes with an assessment plan
that adds up to 100% and a weekly class for Term 4 2026 and Terms 1 and 2 2027, and 19 teachers have no clashing classes.
`seedCatalogue()` in `js/model.js` adds each starting course once to any browser that doesn't have it, beside courses a
teacher made (it never replaces one with the same key), and remembers what it added (`seededCourses`), so a starting
course a teacher deletes stays deleted. After that these courses are edited like any other.
Sixteen of the courses have notes written for every chapter (140 chapters) in `js/lesson-content.js`, including the
beginner course in every study area: WEB101, WEB201, DAT110, CYB100, AI110, DES120, DES170, CLD110, GAM110, MOB110,
BUS110, ENT110, FIN110, BUS105, PT110 and LAN101. Each chapter has what you'll learn, an example, a common mistake and a task, plus what the video covers and a forum
question. The others use a general template. A browser that already had the catalogue gets the written notes on its next
visit (`upgradeStartingLessons()`), but only for lessons nobody has edited. Registrations, quizzes and marks still
start empty. Use the demo account buttons on the login page to switch roles. To add a course of your own:

1. **Teacher**: open My courses and select Create a course. Type one chapter per line, and start a line with a dash for a lesson. Open a lesson, write it and publish it.
2. **Teacher**: fill in Details and Assessments, then select Publish course. If something is missing, it tells you what.
3. **Admin**: Home says what's next. Open Enrolment to set the seats and fee, then add class times on the Timetable.
4. **Student**: open Find courses, add the course, then select Register and complete the three steps. Pay with the test card 4242 4242 4242 4242.
5. **Admin**: approve the request on Home.
6. **Student**: select Resume learning to open the course player, watch and tick lessons, take a quiz and submit an assessment. Work can be submitted before its due date.
7. **Teacher**: open Marking and release a mark with feedback.
8. **Everyone**: open the bell after switching roles to see what changed.

### Sample data for testing
The site **loads the sample in every browser** on the first page it opens (`js/demo-data.js`), so the website and every
portal have something to show, and says so in a message. This happens once per sample version (`SAMPLE_VERSION`), even
over data already saved. After that it isn't loaded over someone's own registrations, and never after "Delete all my demo data".
To load it again at any time, open the **Privacy** page and select **Load sample data**. That replaces registrations,
payments, coursework, reviews and notifications in this browser with one student's history. The courses, timetable and branding stay. It loads:

| Term | Alex Morgan (student) |
|---|---|
| Term 3, 2026 | WEB101 (84%) and CYB100 (76%) completed |
| Term 4, 2026 (running) | DAT110, WEB201 and AI110 in progress with lessons done; work marked, handed in late and waiting to be marked, overdue, a draft, an extension request, and an online quiz with two attempts |
| Term 1, 2027 (open) | LAN101 awaiting approval (invoice to employer), DES120 waitlisted (card fee held), and a request to take 5 courses |

That is the program's 7 courses, so the planner and "finish on time" add up. It also adds 6 announcements, 80 reviews covering all 42 courses
(7 with a teacher's reply, so every course page on the website has ratings to show), notifications for all three roles, video notes and recent searches. Then log in as:

- **Student**: Home (an overdue task, three courses in progress), Assessments, Quizzes, Payments, Planner, My program.
- **Teacher**: Marking (one piece of work to mark, one extension to decide), Announcements, the reviews on WEB101.
- **Admin**: Requests (two to approve or reject), Payments (a held fee and an invoice), Students (the course-load request).

Load it again at any time to undo what you changed. "Delete all my demo data" removes it and keeps it off until you load it again.

Data is saved **only in the browser where it was entered**. Somebody who opens the site on another computer sees an empty
catalogue. To start again, use "Delete all my demo data" on the Privacy page.

Terms, study levels, study areas and the program's groups are set in `js/data.js`.

## Pictures and motion
- Each study area has its own illustration in `images/courses/` (original SVGs drawn for this project by
  `python3 tools/make-course-art.py .`, in the area's colours). Course cards, course pages, the home page row and
  My learning use them through `courseArt()` in `js/main.js`. A study area added later falls back to its icon.
- Motion (section 11 of `css/style.css`, and the end of `js/main.js`): the home hero's colour drifts, the highlighted
  words shimmer and get a highlighter stroke, three notes float over the photo, which tilts toward the pointer, and a
  strip of study areas scrolls under it (it pauses under the pointer). Sections and cards rise in as they appear, figures
  count up, cards lift, zoom their picture and catch a soft light under the pointer, filled buttons shine, and a thin
  bar at the top shows how far down the page you are.
- All of it is decoration. With "reduce motion" turned on in the operating system, nothing moves and the strip becomes
  a still list.

## Rubric checklist
- HTML5 semantic structure (`header`, `nav`, `main`, `section`, `article`, `aside`, `figure`, `footer`)
- 2 external stylesheets (`css/style.css` for the whole site, `css/dashboard.css` for dashboards; limit is 2). The font is self-hosted (`fonts/`, loaded by `@font-face` in `style.css`), so no page links a third-party stylesheet
- Mobile-first media queries (`min-width` 600/700/760/900/1000/1100/1200/1280px); the only `max-width` ranges are phone-only overlays, and each says why
- CSS3: transitions, transforms (scale/rotate/translate), rounded corners, shadows, gradients, opacity, multi-column (About, outcomes list)
- Media: a course picture (SVG) drawn for each course, 8 gallery images on `teachers.html` (WebP, thumbnails ~4–8 KB), MP4 + WebM video with VTT captions and MP3 + OGG audio on `how-it-works.html`
- Accessibility: skip link, landmarks, `aria-current`, `aria-expanded`, `aria-live` status/alerts, labelled form errors (`aria-invalid`, `aria-describedby`), accessible tabs and dialog with focus trap, alt text, visible focus, reduced-motion support, AA colour contrast
- All media was created for this project (generated SVG illustrations, video slides built from them, synthesised chime). People and testimonials are fictional.

## Hosting on GitHub Pages
The folder is a git repository, ready to push. `.nojekyll` tells GitHub Pages to serve the files as they are, and `404.html` is shown for any missing address.

1. On GitHub, create a new **public** repository (no README, so the first push is clean).
2. In this folder:
   ```
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```
3. Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)`. Save.
4. After a minute or two the site is at `https://<username>.github.io/<repo>/`. Open it, log in with a demo account, and check the browser console shows no errors.
5. Put that address in Moodle and in the report.

Netlify works too: drag this folder onto app.netlify.com/drop (no build command, publish directory `.`).

## AI use (for the report)
This site was drafted with an AI assistant (Claude). Declare this in the report, keep the
initial versions, and describe your own changes (content, colours, layout, extra features).
