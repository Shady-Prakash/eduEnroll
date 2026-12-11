# Report outline – ICT726 Assignment 3

An outline for the final report, in the order the assignment asks for. The **facts** about the website are filled in, so
you can check and reuse them. Everything marked **[YOU: …]** must be written by you: the report is marked on *your*
reflection, *your* AI drafts and *your* understanding, and the rubric's HD level asks for "deep reflection" and "personal
understanding". Don't submit this file as the report.

Marks this supports: AI use and customisation (3), Report and documentation (3), plus evidence for Hosting (2),
Accessibility (4) and Responsiveness (3).

---

## Cover details
- Student name and ID: **[YOU]**
- Live website: **[YOU: https://<username>.github.io/<repo>/ after deploying]**
- Source code repository: **[YOU: GitHub URL]**
- Google Drive media folder (shared with tutor): **[YOU: link]**

## 1. Introduction

### 1.1 The business
eduEnroll is an online course registration service for diploma, undergraduate and postgraduate students: learners find
short courses taught live by working professionals, register and pay for up to four a term, and study chapter by chapter
until they earn a certificate. **[YOU: say how this business was assigned to you and who its users are, in your words.]**

### 1.2 Website structure
Public website (no login):

| Page | File | Purpose |
|---|---|---|
| Home | `index.html` | What eduEnroll is, search, top courses, learning paths, testimonials, FAQ |
| Courses | `courses.html` | Catalogue with search, filters and sorting |
| Course details | `course.html?id=…` | One course: chapters, assessments, reviews |
| How it works | `how-it-works.html` | Six steps, video, fees, term dates, audio |
| Teachers (media page) | `teachers.html` | Teacher cards and the photo gallery with lightbox |
| About | `about.html` | Story, roles, FAQ |
| Contact | `contact.html` | Contact details, social links, validated form |
| Privacy & ethics | `privacy.html` | Data, media and AI notice |
| Log in | `login.html` | Demo accounts for student, teacher and admin |
| Not found | `404.html` | Links back into the site |

Dashboard prototype (login needed): student, teacher and admin areas under `dashboard/`, using sample data kept only in
the browser (see `README.md`).

Navigation: the same header on every page (Explore menu, Courses, How it works, Teachers, About, Contact, search, Log in),
breadcrumbs on inner pages, and a footer grouped into Explore and Help.

**[YOU: insert a site map diagram.]**

### 1.3 Design decisions
Facts you can build on:
- The weekly timetable is the central idea, because class times decide which courses fit together (clash warnings,
  "fits my timetable" filter).
- One colour for actions (deep green), one flat colour per study area, and a yellow "highlighter" only for the learner's
  own choices.
- Every colour, text size and corner comes from design tokens at the top of `css/style.css`; `yarn check:styles` stops
  one-off values.
- Two stylesheets only (`style.css` for everything, `dashboard.css` for the logged-in area); the font is self-hosted
  so no third-party stylesheet is needed.

- **Sample content** (`js/lesson-content.js`, `js/demo-data.js`): lesson notes follow the same pattern in every chapter,
  because learners studying around work mostly read on a phone in short breaks: three things you'll learn, one real
  example, the common mistake, and one small task before the live class. Sample reviews mention what learners said
  matters most when choosing a course: fitting it around work, quick and specific feedback, and a real project to show.
  **[YOU: if you ran your own interviews or survey, replace this with what your participants actually said.]**

**[YOU: explain *why* you chose these, what alternatives you considered, and how they reflect the business.]**

### 1.4 Challenges
Examples from the development history you can discuss if they match your experience:
- Fitting six navigation links, search and Log in into one header line: solved by showing the full header from 1100px
  and the Menu button below that.
- Keeping everything static (no server) while still showing registration, payments and approval: sample data in
  `localStorage`, clearly labelled as a demo.
- A keyboard-accessibility bug in the gallery lightbox (focus moved before the dialog was visible) and a phone-number
  `pattern` that modern browsers silently ignored. Both were found by automated testing and fixed.

**[YOU: describe the challenges *you* met and how you solved them.]**

## 2. AI assistance declaration
The rubric (3 marks) wants: which tools, the initial outputs, how you changed them, side-by-side comparisons.

- Tools used: **[YOU: e.g. Claude (Anthropic), for … ; any others]**
- What you asked for at each stage: **[YOU]**

Side-by-side comparisons (add at least 3–4, with screenshots or code excerpts):

| Part of the site | Initial AI draft | Your final version | What you changed and why |
|---|---|---|---|
| **[YOU]** e.g. home hero text | | | |
| **[YOU]** e.g. colour palette / tokens | | | |
| **[YOU]** e.g. contact form validation | | | |
| **[YOU]** e.g. gallery / lightbox | | | |

Note: the hero photo `images/hero-learner.webp` is AI-generated (stated in `README.md`); declare it.

**[YOU: explain how you checked AI output for correctness, and what you wrote or decided yourself.]**

## 3. Accessibility and usability
Facts (with evidence in `ASSESSMENT_CHECKLIST.md` §2.8 and §4):
- Tested with axe-core against WCAG 2.0/2.1 A and AA on every page, for every role, at phone and desktop widths:
  **0 violations**.
- Skip link; landmarks (`header`, `nav`, `main`, `footer`) with labels; one `h1` per page and headings in order.
- Alt text on all content images; decorative images have empty `alt`.
- ARIA: `aria-current` for the current page, `aria-expanded`/`aria-controls` on menus, `aria-live` and `role="status"`
  for results, `role="alert"` and `aria-invalid` + `aria-describedby` for form errors, an `aria-modal` dialog for the
  lightbox with a focus trap, `aria-pressed` filter chips, keyboard-operable tabs.
- Text contrast meets WCAG AA; chart colours checked for colour-blind users; states use icons and words, not colour alone.
- Visible focus outlines, `prefers-reduced-motion` support, captions on the video and a transcript for the audio.
- Forms: every field has a label, errors are explained in words and listed in a summary that receives focus.

Responsive design:
- Mobile-first CSS: base styles for phones, `min-width` media queries add layout at 600–1280px.
- Checked automatically at 360, 768 and 1280px with no sideways scrolling on any page.
- Phone-specific patterns: Menu button, tables that become labelled cards, a slide-in filter panel, a dashboard drawer,
  touch targets at least 44px.

**[YOU: describe how you tested by hand (keyboard only, a screen reader such as VoiceOver, zoom to 200%, real phone and
tablet) and what you found.]**

## 4. Screenshots and visuals
Suggested set (desktop and phone for each):
1. Home, top of page
2. Header menu open on a phone
3. Courses with filters applied
4. Course details
5. How it works: video and audio
6. Teachers: gallery and lightbox open
7. Contact: form showing errors, and the success message
8. A dashboard page (e.g. Find courses timetable)

**[YOU: wireframes from Week 4 beside the matching final pages, with a sentence on what changed and why.]**

## 5. Ethics and privacy
Facts:
- No real user data is collected. Forms say they are demos; nothing is sent to a server. Sample data stays in the
  browser's `localStorage`/IndexedDB and can be removed with "Delete all my demo data" on `privacy.html`.
- The checkout accepts only Stripe's published test card numbers; only the card brand and last four digits are saved.
- People, teachers and testimonials are fictional and labelled as samples.
- Media: gallery illustrations, video slides and audio chime were created for this project; the hero photo is
  AI-generated; the font is Schibsted Grotesk under the SIL Open Font License (`fonts/OFL.txt`).
- No third-party tracking; the self-hosted font means no request to Google; Mux video loads with its tracking off.

**[YOU: explain how you kept content respectful, inclusive and accurate to the business, and confirm the above.]**

## 6. Hosting
Facts: static files, no build step; `.nojekyll` so GitHub Pages serves files as they are; `404.html` for missing pages;
steps in `README.md` → "Hosting on GitHub Pages".

**[YOU: describe what you actually did to deploy, any problems (paths, caching, case-sensitive file names), how you
checked the live site, and add a screenshot of the Pages settings and the live URL.]**

## 7. Reflection and learning
**[YOU: what you learned; how AI helped and where it didn't; feedback from the design review (Week 4) and how it changed
the final site; what you would do differently.]**
