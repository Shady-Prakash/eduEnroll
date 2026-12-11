# eduEnroll architecture

A static site (HTML, two stylesheets, plain JavaScript) with three role portals. There is no server: all saved data is in the browser's localStorage, under names that start with `ee_`.

## Layers
| Layer | Files | Job |
|---|---|---|
| Access | `js/auth.js` | Demo login, and which role can open which page |
| Brand | `js/brand.js`, tokens in `css/style.css` | One school's name, logo, colours and type. Loaded before the page is drawn |
| School setup | `js/data.js` | Terms, study levels, study areas and program groups. No courses or students: those are entered in the portals |
| Model | `js/model.js` | Saved data and every rule: registration, clashes, quizzes, marks, activity |
| Shared interface | `js/main.js`, `js/pickers.js`, `js/richtext.js`, `js/dash-common.js`, `js/dash-course.js`, `js/dash-find.js` | Cards, dialogs, Undo, date picker, sidebar, Quick find, notifications |
| Learning and payments | `js/video.js`, `js/pay.js`, with `Learning` and `Payments` in `js/model.js` | Video player, card checkout and receipts |
| Pages | `js/dash-*.js`, `js/catalogue.js`, `js/course.js`, `js/learn.js` ... | What one page shows and what its buttons do |

A page may use the layers above it. It doesn't reach into another page. Pages affect each other only through the model.

## How one action reaches the other roles
```
Admin approves a request
  → undoable()           keeps a copy of what will change
  → Enrolments.save()    the student's timetable, marks and progress now include the course
  → Activity.tell()      the student and teacher each get a notification
  → draw()               the page redraws; the message offers Undo
```

## Main decisions
| Decision | Why | Cost |
|---|---|---|
| One activity log, written by the page that makes the change | People are told, not left to notice. A note with the same key replaces the older one, so moving a class five times gives one note | Each new feature has to remember to call it |
| Undo instead of "Are you sure?" for small changes | Faster, and it also helps after a mistake. Questions stay for changes that are hard to judge, such as unenrolling | Undo lasts 9 seconds, and is refused if the same data has changed since |
| Course records become the `COURSES` list when a page loads | Every page reads the same list, so none of them needs to know who wrote a course | A change made in another tab appears after a reload |
| The course belongs to its teacher, enrolment to the admin | Each field has one owner: the course record is the teacher's, and seats, fee, dates and classes are the admin's | A published course waits until an admin has set it up. Only the fee sits in the teacher's record |
| Chapters are separate from teaching weeks | A course can have any number of chapters. They are spread evenly over its weeks, which gives each class its topic | A teacher can't say that one chapter takes three weeks and the next one week |
| Drafts use the registration rules that already exist | `closedReason()` is the single gate, so a draft can't be registered for anywhere | Lists for students must use `listedCourses()` |
| The number, type and weight of assessments lock once a student is registered | Marks are saved by position, so changing the plan would attach them to the wrong task | The teacher makes a copy of the course for big changes |
| Lessons are saved as marked-up text, not HTML | A pasted page can't carry a script to a student, and the text can move to a database as it is | The editor converts both ways, and supports only the formats it knows |
| Changes to a published lesson wait in `item.draft` | Saving by itself is safe, because students never see half a sentence | Teachers have to press Publish |
| A course names its teacher, and the teacher's list is worked out from that | One teacher can have any number of courses, and the two can't disagree | One teacher per course |
| A brand is two colours plus a few choices, shared by the website and all three portals | A school can't make unreadable pages: shades and contrast are calculated | Less freedom than editing CSS |
| The admin lands on charts, and approvals have their own page | The first screen answers "how is the term going?"; the "needs you" strip still puts waiting work one click away | One more page in the sidebar |
| The website catalogue has its own faceted search (`browse.js`); the dashboard keeps `catalogue.js` | Visitors browse, so they get every filter with live counts; students in the portal choose against their timetable, which the planner already shows | Two catalogue scripts, both built on `courseCard()` and `listedCourses()` |
| A course's study level comes from its timetabled classes | Classes already say which levels they are for, so the Explore menu and filters can't disagree with the timetable | A course with no classes yet has no study level |
| Categories are one list in `data.js` (name, colour, icon, blurb), with aliases for old names | Adding an area is one row plus a colour; renaming never strands saved courses or links | Colours are chosen by hand to keep contrast |
| Search suggestions come from this browser's search history | Useful suggestions with no server, and nothing leaves the browser | Suggestions are per browser; a live system could add school-wide popular searches |
| Colour only where it means something | Green marks actions and what is chosen; red, amber and green mark status (seats, closed, done); category colours appear only in timetables and calendars, where they tell classes apart. Cards, icons, banners and bands stay neutral, and the home hero is the one dark brand block | Categories are told apart by name and icon rather than colour elsewhere |
| A starting catalogue is copied in once (`catalogue-data.js`, `seedCatalogue()`) | The site shows 42 real-looking courses with chapters from the first visit, yet they are ordinary saved records that teachers and admins edit, unpublish or delete | It is copied only into a browser with no courses, so a browser that already has courses never receives later additions to the file |
| No framework or build step | It opens from disk and runs on GitHub Pages | Redraws are written by hand |

## Learning and payments
| Decision | Why | Cost |
|---|---|---|
| Progress counted in lessons, ticked off by watching or by hand | Students see small steps, as on Udemy. Older progress (whole chapters) still counts: a ticked chapter counts all its lessons | Two kinds of progress in the data (`e.completed`, `e.lessons`) |
| A video ticks itself off at 90% | People skip the credits | YouTube and Vimeo frames can't report how far someone watched, so those are ticked by hand |
| Mux Player loaded only when a Mux video is shown, from a pinned version | Pages without video stay light, and the player can't change under us | Needs the internet; a CDN outage shows a message instead of the video |
| Pasting a Mux playback ID instead of uploading | Uploading needs Mux's secret keys, which can't be in a static site | One extra step for teachers |
| Fee held at registration, taken on approval | The student pays once, and nobody pays for a course they don't get. Same as Stripe's manual capture | Holds expire after about 7 days with real cards, so a live system has to approve sooner or ask again |
| Test cards only | A real card must never be typed into a prototype | None for the demo |
| Course limit stored per term, not per student setting | Raising it for a repeat or a final term must not carry into later terms. Requests and decisions are kept, so there's a record | One prototype student, so the stores aren't keyed by student yet |
| Limit capped at 6 and never below what's taken | An overload is an exception, and lowering a limit must not drop courses a student already has | A school with other rules changes `LOAD` in `model.js` |
| Reviews only from students in the course, teacher replies shown under them | Ratings come from people who took it, and the teacher can answer in public | One review per student per course |
| The curriculum builder replaces the outline on the overview | One place to see and arrange everything; the outline stays as navigation while a lesson is open | Two lists to keep in step in `dash-content.js` (same drag code for both) |
| Teachers preview the player with nothing saved and every open chapter unlocked | They check what students see without changing anyone's progress | The "in order" rule is tested as a student |
| Opening a course swaps the dashboard menu for the course's contents | The course is the whole job while learning, as on Udemy; a "Back to …" link returns to the page you came from, and the menu slides back | `learn.js` hides the dashboard menu and puts its own in the same drawer |
| Resource files kept in IndexedDB, only their name, size and type in the lesson | localStorage holds about 5 MB; IndexedDB holds files of 25 MB and works from disk | Files stay in one browser: a live system uploads them to storage and keeps the same list |

## Limits, and what a live system needs
- **Security:** accounts and rules are in the browser, where anyone can change them. A server has to check the password, role and every rule again.
- **Sharing:** data lives in one browser, so there is one demo person per role. The functions in `model.js` (`Enrolments`, `Timetable`, `Quizzes`, `CourseInfo`, `Activity`) are the place to call an API instead.
- **Two people editing at once:** the last save wins. A server would give each record a version number.
- **Notifications:** they appear only in the portal. Email needs a server.
- **Payments:** the checkout only pretends. A live system creates a Stripe PaymentIntent with manual capture on the server, captures it when an admin approves, cancels it on rejection, refunds on withdrawal, and listens to Stripe's webhooks.
- **Course load:** limits and requests are in the browser. A server has to check the limit again at registration, and read failed results from the student system.
- **Reviews:** a live system needs moderation (reporting and hiding a review).
- **Resources:** files are in this browser only. A live system uploads them to storage (for example S3) and gives enrolled students short-lived download links.
- **Video:** a live system creates Mux direct uploads on the server, saves the asset and playback ID from Mux's webhook, and uses signed playback for paid lessons, so only enrolled students can watch.

## From this prototype to a SaaS product
It isn't one yet: there is one school, in one browser. These parts are ready for it, and these are still needed.

| Need | Ready now | Still to build |
|---|---|---|
| Many schools | All branding is data in one record, and every saved name starts with `DATA_PREFIX` | A school id on every record, checked by the server, and an address per school (`banksia.example.com`) |
| Accounts | Three roles, and one list of which role opens which page | Real sign-in, password reset, single sign-on, people with more than one role |
| Data | Rules and data access are together in `js/model.js` | A database and an API with the same functions. They become asynchronous, so pages need loading and error states |
| Files | Pictures are made smaller and kept apart from lessons | File storage with limits and virus checks, documents and video |
| Trust | Text is shown safely, colours stay readable | Backups, an audit log, privacy rules for student records, security testing |
| Business | | Plans and payment, usage limits, support |

Suggested order: API and sign-in for one school, then the school id, then files, then billing. Build the second school early, because it shows what was assumed about the first.
