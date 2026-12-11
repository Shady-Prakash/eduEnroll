# ICT726 Assignment 3 – Assessment Checklist

How this project meets each requirement and marking criterion of *ICT726 Assignment 3 – Static Website*
(`ICT726_Assignment_3_Updated_Rubric_30_percent.pdf`, weighting 30%, due Week 7).

The PDF contains two rubric tables: an older one out of 35 (in its text layer) and the updated one out of **30** that shows
on the page. This checklist uses the **30-mark** rubric.

**Status key:** **Done** = met and tested. **Partial** = mostly met; what's left is listed. **You** = only the student can
do it (deploying, the report, submitting).

---

## 1. Marking rubric (30 marks)

| Criterion | Marks | Status | What the HD descriptor asks | Where it is met |
|---|---|---|---|---|
| Functionality | 8 | **Done** | "Meets all of the functionality specified" | Every requirement in §2 below. 52 automated functional checks pass (§4) |
| Layout | 3 | **Done** | "Layout and navigation is professional" | One header on every page (Explore menu, Courses, How it works, Teachers, About, Contact, search, Log in), breadcrumbs, `aria-current`, footer site map. `css/style.css` §3–4 |
| Rich media | 2 | **Done** | "Professional inclusion of rich media in the most optimal format" | WebP images with `srcset` and thumbnails, WebM + MP4 video with captions and poster, MP3 + OGG audio, SVG logo, self-hosted WOFF2 font. See §2.4 |
| Code quality | 2 | **Done** | "Exceptionally well-structured, highly readable, best practices" | Valid HTML5 (0 errors), no inline styles, design tokens checked by `yarn check:styles`, `"use strict"` modules, all user text escaped. `ARCHITECTURE.md` |
| Responsiveness | 3 | **Done** | "Mobile-first approach, adapts effortlessly to any screen size" | Mobile-first `min-width` queries; 0 horizontal overflow on every page at 360/768/1280px. §2.7 |
| Accessibility | 4 | **Done** | "Exceptional, meeting or exceeding all relevant standards" | 0 axe-core WCAG 2.1 A/AA violations on every page, for every role, on phone and desktop; skip link, landmarks, ARIA, focus management. §2.8 |
| Hosting and deployment | 2 | **Partial (You)** | "Professionally hosted with seamless accessibility" | Repository prepared (git, `.nojekyll`, `404.html`, steps in `README.md`). **You still need to push it and turn on GitHub Pages** |
| AI use and customisation | 3 | **You** | "Creatively and ethically used, deep customisation and personal understanding" | Written in your report. Outline in `REPORT_NOTES.md` §2 |
| Report and documentation | 3 | **Partial (You)** | "Exceptional report: deep reflection on AI use, customisation, accessibility and hosting" | Technical documentation is done (`README.md`, `ARCHITECTURE.md`, this file). The report itself is yours; `REPORT_NOTES.md` has the factual parts and placeholders |

---

## 2. Requirement-by-requirement checklist

### 2.1 Home page
| Requirement | Status | Evidence |
|---|---|---|
| File is `index.html` | **Done** | `index.html` |
| Purpose clear at once; title of the business | **Done** | Logo and "eduEnroll – Online Course Registration" in the header; hero heading; business name opens the hero paragraph (`index.html`, `.hero`) |
| Short paragraph (20–50 words) about the business | **Done** | Hero `.lead`, **37 words**, starts "eduEnroll is an online course registration service…" (`index.html`) |
| More creative than other pages: images, visual appeal | **Done** | Hero photo (`images/hero-learner.webp`, responsive `srcset`), animated figures band, course carousel by topic, learning-path cards, testimonials, FAQ, scroll-in animations that respect reduced motion (`js/home.js`, `css/style.css` "Site polish") |

### 2.2 Contact page
| Requirement | Status | Evidence |
|---|---|---|
| Appropriate filename, title, heading, subheading | **Done** | `contact.html`, `<title>Contact Us \| eduEnroll</title>`, `<h1>Contact us</h1>`, `<h2>Get in touch</h2>`, `<h2>Send us a message</h2>` |
| Text with links to email and social media | **Done** | `mailto:` and `tel:` links, `<address>`, Facebook / LinkedIn / Instagram / YouTube links that say they open in a new tab |
| HTML `<form>` that is well designed and styled with CSS, clear intent | **Done** | `#contact-form.form-card`, `css/style.css` §5 (forms) |
| HTML5 built-in validation and/or JavaScript validation | **Done** | Both: `required`, `type="email"`, `minlength`, `maxlength`, `pattern`, plus `js/contact.js` (custom messages; rejects answers that are only spaces) |
| Error messages and success feedback | **Done** | Per-field messages linked by `aria-describedby`, `aria-invalid`, an error summary that lists every problem and takes focus, a success message, a live character counter, a phone field that appears only when "Phone call" is chosen (`js/contact.js`) |

### 2.3 Additional pages (at least 3)
| Page | Purpose | File |
|---|---|---|
| Courses | Catalogue with search, filters, sorting and shareable URLs | `courses.html`, `js/browse.js` |
| Course details | One course: chapters, assessments, reviews, free preview lessons | `course.html`, `js/course.js` |
| How it works | Six-step journey, video, fees, term dates, audio | `how-it-works.html`, `js/how.js` |
| Teachers (media page) | Teacher cards and the photo gallery with lightbox | `teachers.html`, `js/faculty.js`, `js/gallery.js` |
| About | Story, roles, FAQ (multi-column text) | `about.html` |
| Privacy & ethics | Data, media and AI notice; "delete my demo data" | `privacy.html` |
| Login + dashboards | Prototype of registration, learning and administration (sample data in the browser only) | `login.html`, `dashboard/*.html` |
| 404 | Friendly "page not found" for the hosted site | `404.html` |

Status: **Done** (8 public pages beyond Home and Contact, plus the dashboard prototype).

### 2.4 Content and media
| Requirement | Status | Evidence |
|---|---|---|
| Appropriate filenames, titles, headings on every page | **Done** | Each page has a unique `<title>` and one `<h1>`, with `<h2>`/`<h3>` in order |
| At least 3 pieces of media | **Done** | 1 hero photo (2 sizes), 8 gallery images (+8 thumbnails), 1 video (WebM + MP4 + VTT captions + poster), 1 audio clip (MP3 + OGG), SVG logo and course illustrations |
| A media page showing photos/videos | **Done** | `teachers.html` → "Classes, workshops and certificate day" gallery |
| Interactive feature: thumbnails that open larger | **Done** | `js/gallery.js`: thumbnail → lightbox dialog; Previous/Next, arrow keys, swipe, Escape, focus trap, focus returns to the thumbnail; filter chips with a live count |
| Media optimised for download | **Done** | Gallery thumbnails 3.5–8.5 KB, full images 9–22 KB (WebP); hero 30 KB (640w) / 75 KB (1280w); video 186 KB (WebM) / 188 KB (MP4) with `preload="none"`; audio 30 KB (OGG) / 65 KB (MP3) with `preload="none"`; thumbnails `loading="lazy"`; full-size gallery images load only when opened; font 47 KB WOFF2 |

### 2.5 Header, navigation, footer
| Requirement | Status | Evidence |
|---|---|---|
| Header with title banner and/or logo | **Done** | `.site-header`: SVG logo + name + tagline on every page |
| Clear, intuitive, consistent navigation | **Done** | Same `<nav aria-label="Main">` on all public pages: Explore (mega-menu by study level and category), Courses, How it works, Teachers, About, Contact, search, Log in. Current page marked with `aria-current="page"`. Breadcrumbs on inner pages. Pages grouped in the footer (Explore / Help) |
| Appropriate, intuitive footer | **Done** | `.site-footer`: about text, two link groups, email, newsletter form with validation, copyright, "Back to top" |

### 2.6 General, HTML, CSS and JavaScript requirements
| Requirement | Status | Evidence |
|---|---|---|
| No templates or frameworks (Bootstrap etc.) | **Done** | Hand-written HTML/CSS/JS. Only runtime library: Mux Player, loaded from a CDN on demand for lesson videos in the dashboard (JavaScript libraries are allowed). **You:** confirm nothing was copied from lab exercise layouts |
| No server-side scripting | **Done** | Static files only; data in `localStorage`/IndexedDB. `package.json` only runs a local dev server |
| Good visual design: colour, type, contrast, white space, alignment | **Done** | Design tokens at the top of `css/style.css` (one type scale, one colour palette, spacing, corners); `yarn check:styles` fails on one-off values |
| Writing for the web | **Done** | Short paragraphs, plain words, descriptive link text, front-loaded headings |
| All files HTML5 syntax | **Done** | `<!DOCTYPE html>` on all 40 HTML files; `html-validate` (standard rules) reports **0 errors** |
| Semantic HTML5 tags rather than `<div>` | **Done** | `header`, `nav`, `main`, `section`, `article`, `aside`, `figure`/`figcaption`, `blockquote`, `address`, `dl`, `details`/`summary`, `time`, `footer`; `id`/`class` used for styling hooks |
| Forms well designed and styled | **Done** | Contact, newsletter, login, catalogue filters, three-step registration (`dashboard/register.html`) |
| All styling in external CSS, max 2 stylesheets | **Done** | `css/style.css` (all pages) + `css/dashboard.css` (dashboard only). **No `style=""` attributes and no `<style>` blocks in any HTML file** (enforced by the validator's `no-inline-style` rule). The web font is self-hosted, so no third-party stylesheet is linked |
| At least 3 CSS3 features | **Done** | All 7: **transitions** (55 rules, e.g. `css/style.css` buttons, cards, lightbox), **transforms** (48, e.g. `.btn:active { transform: scale(0.98) }`, card lift, menu-icon rotate), **rounded corners** (137), **multi-column** (`.outcomes`, `.prose-columns` on About), **opacity** (21, lightbox fade, reveal), **shadows** (66), **gradients** (gallery captions, timetable grid, half stars) |
| JavaScript works client-side | **Done** | 44 vanilla JS files, no build step; 0 console errors on any page (§4) |

### 2.7 Responsive design
| Requirement | Status | Evidence |
|---|---|---|
| Media queries for a responsive layout | **Done** | 34 in `style.css`, 15 in `dashboard.css`; base styles are for phones, `min-width` queries add columns at 600 / 700 / 760 / 900 / 1000 / 1100 / 1200 / 1280px. The two `max-width` ranges are phone-only overlays (stacked tables, filter drawer), commented in the CSS |
| Usable on desktop, tablet and phone | **Done** | Automated: all 39 pages (45 page/role combinations) at 360 / 768 / 1280px, **0 horizontal overflow**. Header: Menu button below 1100px, full nav above. Tables become labelled cards on phones; touch targets ≥ 44px; dashboard sidebar becomes a drawer. **You:** also try it on a real phone and tablet and put screenshots in the report |

### 2.8 Accessibility
| Requirement | Status | Evidence |
|---|---|---|
| Alt text on all images | **Done** | Every `<img>` has `alt`: descriptive for content images (hero, gallery, lightbox), empty for decorative (logos beside the name) |
| ARIA for improved accessibility | **Done** | Landmarks with `aria-label`/`aria-labelledby`; `aria-current`; `aria-expanded`/`aria-controls` on the Menu and Explore buttons; `aria-live`/`role="status"`/`role="alert"` for results and form feedback; `aria-invalid` + `aria-describedby` for errors; `role="dialog"` + `aria-modal` lightbox with focus trap; `aria-pressed` filter chips; tabs with `role="tablist"`/`tab`/`tabpanel` and arrow keys; `aria-keyshortcuts` |
| Contrast suitable for colour-blind and low-vision users | **Done** | Text meets WCAG AA (axe-core reports 0 contrast failures); chart colours checked for colour-blind separation; nothing relies on colour alone (icons + words for states) |
| Other | **Done** | Skip link, visible focus (`:focus-visible`), `prefers-reduced-motion` support, captions for video, transcript for audio, `lang="en"`, labels on every field |

### 2.9 Hosting, AI declaration, report, submission
| Requirement | Status | What's left |
|---|---|---|
| Host on GitHub Pages / Netlify | **Partial (You)** | Repository initialised and committed on `main`, `.nojekyll` and `404.html` added. Push and enable Pages: `README.md` → "Hosting on GitHub Pages" |
| Website link in Moodle | **You** | After deploying |
| AI use declared, drafts vs final shown | **You** | In the report. `README.md` already notes an AI assistant was used |
| Week 4 wireframes and page descriptions | **You** | Milestone deliverable; reuse them in the report's "wireframes to final design" section |
| Report (6 sections) | **You** | Use `REPORT_NOTES.md` as the outline |
| Media in a shared Google Drive folder, tutor given access, link in report | **You** | Upload `images/`, `media/`, `fonts/` |
| Zip of report + code on Moodle | **You** | Zip the folder **without `node_modules/`** and `.git/` |

---

## 3. Changes made in this review

| # | Change | Why (criterion) | Files |
|---|---|---|---|
| 1 | Self-hosted the Schibsted Grotesk font (WOFF2 + OFL licence) with `@font-face`, removed the Google Fonts `<link>` and preconnects from all 36 pages, added a font `preload` | Max 2 external stylesheets (CSS); faster first paint; no third-party request (privacy) | `fonts/*`, `css/style.css` §0, all `*.html`, `dashboard/*.html` |
| 2 | Added **Teachers, About, Contact** to the header of every public page with `aria-current`; desktop nav now starts at 1100px (Menu button below) and never wraps | Navigation, Layout | 9 public `*.html`, `css/style.css` (header rules made mobile-first) |
| 3 | Fixed the lightbox: focus moved into the dialog before it was visible, so Escape, arrow keys and the focus trap didn't work for keyboard users | Functionality, Accessibility | `js/gallery.js`, `css/style.css` (`.lightbox.is-open`) |
| 4 | Fixed the contact form phone `pattern`: it was invalid under the `v` regex flag modern Chrome uses, so phone numbers were never checked | Functionality (validation) | `contact.html` |
| 5 | Contact form rejects names/messages that are only spaces; consent checkbox gets `aria-invalid` and clears its error when ticked; error states reset after success | Functionality, Accessibility | `js/contact.js` |
| 6 | Home hero paragraph now names the business (37 words) | Home page requirement | `index.html` |
| 7 | Removed all 9 inline `style` attributes (replaced with classes) | CSS in external stylesheet; Code quality | `index.html`, `teachers.html`, `course.html`, `dashboard/courses.html`, `css/style.css` |
| 8 | Accessibility fixes found by axe-core: brand link label didn't match its visible text; Quick-find button had no name on phones; chart hit-area `aria-label` on an element with no role; `aria-label` on `<kbd>`; empty `src` on the lightbox image; low-contrast greyed filter options and teacher avatars; timetable and schedule labels that didn't start with the visible text | Accessibility | `js/brand.js`, `js/dash-common.js`, `js/dash-find.js`, `js/charts.js`, `js/main.js`, `js/dash-schedule.js`, `courses.html`, `teachers.html`, `css/style.css`, `css/dashboard.css` |
| 9 | Added `404.html`, `.nojekyll`, favicons on redirect pages; initialised git | Hosting | `404.html`, `.nojekyll`, `dashboard.html`, `register.html`, `dashboard/index.html` |
| 10 | `check:styles` ignores `@font-face` weight ranges | Tooling | `tools/check-styles.js` |
| 11 | Docs: README (header, fonts, mobile-first, hosting steps), this checklist, report outline | Report and documentation | `README.md`, `ASSESSMENT_CHECKLIST.md`, `REPORT_NOTES.md` |
| 12 | **Load sample data** button on the Privacy page: one student's past, current and next-term courses, payments, coursework in every state, a quiz, reviews, announcements and notifications for all three roles. Also fixed "finish on time", which didn't count courses being taught this term | Functionality (testing the dashboards), Code quality | `js/demo-data.js`, `privacy.html`, `finishPlan()` in `js/model.js` |
| 13 | Written lesson content for starting courses: notes with what you'll learn, an example, a common mistake and a task; what each video covers; a forum question. Extended to 16 courses (140 chapters), one written course in every study area. Sample reviews for all 42 courses (80, 7 with a teacher's reply) and more announcements. Also fixed the starting notes showing `##` and `> tip:` as text, because they were saved without the formatting flag | Content quality, Functionality | `js/lesson-content.js`, `upgradeStartingLessons()` in `js/model.js`, `js/demo-data.js` |
| 14 | Sample data loads on the first visit to any page (not over someone's own data; stays off after "Delete all my demo data"). An original SVG illustration for each of the 14 study areas on course cards, course pages, the home row and My learning. Visual refresh: drifting hero colour, shimmering headline highlight, floating notes on the hero photo, a study-area strip, a scroll progress bar, cards that rise in, lift, zoom and catch a pointer light, and a shine on buttons. All movement stops with "reduce motion" | Visual design, Interactivity, Accessibility | `js/demo-data.js` (on every page), `images/courses/`, `tools/make-course-art.py`, `courseArt()` and the motion block in `js/main.js`, section 11 of `css/style.css`, `index.html`, `js/course.js` |
| 15 | Fixed portals with no courses: the starting catalogue was skipped in a browser that already had a course of its own, and the sample (which needs those courses) then failed without a word. Starting courses are now added beside a teacher's own, and the sample tries again. Teacher course cards count students studying now as well as those registered for the open term | Functionality | `seedCatalogue()` in `js/model.js`, `js/demo-data.js`, `studentsLine()` in `js/dash-mycourses.js` |

---

## 4. How it was tested

All run locally in headless Chrome against a static server: 38 pages (45 page/role combinations: public pages logged out,
dashboard pages as each role allowed to see them) at 3 widths = 135 page loads, plus `404.html` added afterwards.

| Check | Tool | Result |
|---|---|---|
| HTML5 validity, no inline styles | `html-validate` (standard preset + `no-inline-style`), 40 files | **0 errors** |
| Design tokens / stylesheet count | `yarn check:styles` | "Styles are fine: 112 tokens, 2 stylesheets, 40 pages" |
| JavaScript errors | Console + uncaught errors, 135 page/role/width loads | **0** |
| Broken files | Failed requests / HTTP ≥ 400 | **0** (apart from the intended login redirects) |
| Responsive layout | Horizontal overflow at 360, 768, 1280px | **0 pages overflow** |
| Accessibility | axe-core 4, WCAG 2.0/2.1 A and AA rules, at 360 and 1280px (plus the admin schedule in all 4 views, and `404.html`) | **0 violations** (was 8 rule types before) |
| Interactive features | 52 scripted checks: contact form (empty, spaces-only, bad email, bad phone, success, reset, HTML escaping), gallery (open, alt, caption, arrows, focus trap, Escape, focus return, filter), header on 8 pages, phone menu (open, `aria-expanded`, Escape), home paragraph length, self-hosted font loaded, stylesheet count, newsletter validation, video/audio sources, login (wrong and right password), planner selection, dashboard brand name on phones | **52 / 52 pass** |

**With sample data loaded** (Privacy → Load sample data, through the real button and confirm dialog): all 27 dashboard pages
opened as every role allowed to see them, at 375 and 1280px: **0 JavaScript errors, 0 overflow, 0 axe violations**, and
each page shows the expected records (e.g. Requests lists LAN101 and DES120, Marking shows one piece of work and one extension,
Payments totals $149 held, $348 paid, $79 to invoice). "Delete all my demo data" afterwards leaves no `ee_` keys.

What was **not** tested automatically: clicking through each workflow step (approve, pay, mark, tick a lesson). The pages
those steps use load cleanly with realistic data; walk through `README.md` → "First use" once before submitting.

---

## 5. Outstanding (needs you)

1. **Deploy** (2 marks): create a public GitHub repo, push, enable Pages (steps in `README.md`). Then open the live site, try a demo login, and check the console.
2. **Report** (about 6 marks with AI use): write it from `REPORT_NOTES.md`. It needs your own AI drafts beside the final versions, wireframes, screenshots, and reflection.
3. **Google Drive** folder with the media, shared with your tutor, link in the report.
4. **Real-device check** on a phone and a tablet, with screenshots for the report.
5. **Originality wording:** `README.md` describes some pages as "laid out like LinkedIn Learning" or "like Udemy". These were ideas, not templates, but the assignment bans templates and checks for similarity. Consider rewording to "inspired by", and explain in the report what you designed yourself.
6. **Submit:** zip code + report without `node_modules/` and `.git/`; put the live URL in Moodle.
