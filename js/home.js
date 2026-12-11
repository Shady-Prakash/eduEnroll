/* eduEnroll – home page: hero search with popular topics, figures, "Explore top courses" (area tabs,
   topic chips and a sliding row of courses), learning paths by study level, and popular courses.
   Everything shown comes from the courses teachers have published. */
"use strict";

/* Broad areas for the "Explore top courses" tabs. Each lists study areas from CATEGORY_INFO;
   an area that isn't listed here falls into the last tab, so a new category still shows. */
const HOME_AREAS = [
  { id: "tech", name: "Technology", cats: ["Web Development", "Data & Analytics", "AI & Machine Learning", "Cloud Computing", "Cybersecurity", "Mobile Development", "Game Development"] },
  { id: "business", name: "Business", cats: ["Business", "Entrepreneurship", "Finance", "Digital Marketing"] },
  { id: "creative", name: "Creative & personal growth", cats: ["Design", "Personal Transformation", "Languages"] }
];

document.addEventListener("DOMContentLoaded", function () {
  const all = listedCourses(), open = enrolmentOpen();
  const lessonsOf = function (c) { return visibleContent(c).reduce(function (n, w) { return n + w.items.length; }, 0); };
  const counts = exploreCounts();
  const byRating = function (a, b) { return (b.rating || 0) - (a.rating || 0) || a.code.localeCompare(b.code); };
  const catLink = function (cats) { return "courses.html?cat=" + cats.map(encodeURIComponent).join(","); };

  /* ---------- Hero: what's open, search with suggestions, and popular topics ---------- */
  attachSuggest(document.getElementById("hero-q"), { anchor: document.querySelector(".hero-search") });
  document.getElementById("hero-eyebrow-text").textContent = open ? "Registration for " + TERM.name + " is open" : "Browse courses for " + TERM.name;
  const popular = SearchHistory.popular(2).map(function (h) { return '<li><a href="courses.html?q=' + encodeURIComponent(h.q) + '">' + escapeHTML(h.q) + "</a></li>"; })
    .concat(CATEGORY_INFO.filter(function (c) { return counts.cat[c.name]; }).sort(function (a, b) { return counts.cat[b.name] - counts.cat[a.name]; }).slice(0, 5)
      .map(function (c) { return '<li><a href="' + catLink([c.name]) + '">' + escapeHTML(c.name) + "</a></li>"; }));
  if (popular.length) {
    const box = document.getElementById("hero-popular");
    box.querySelector("ul").innerHTML = popular.slice(0, 6).join("");
    box.hidden = false;
  }

  /* ---------- Figures ---------- */
  const areas = CATEGORIES.filter(function (cat) { return all.some(function (c) { return c.category === cat; }); });
  const teachers = Teachers.names().filter(function (n) { return Teachers.coursesOf(n).some(isListed); });
  const lessons = all.reduce(function (n, c) { return n + lessonsOf(c); }, 0);
  const stats = [[all.length, all.length === 1 ? "course open to you" : "courses to choose from"], [areas.length, areas.length === 1 ? "study area" : "study areas"], [teachers.length, teachers.length === 1 ? "expert teacher" : "expert teachers"], [lessons, lessons === 1 ? "lesson inside" : "lessons inside"]].filter(function (s) { return s[0] > 0; });
  if (stats.length) {
    document.getElementById("stats").innerHTML = stats.map(function (s) { return '<li data-reveal><b data-count="' + s[0] + '">' + s[0].toLocaleString("en-AU") + "</b><span>" + s[1] + "</span></li>"; }).join("");
    document.getElementById("stats-band").hidden = false;
  }

  /* ---------- Explore top courses: area tabs, then topic chips, then a row of courses ---------- */
  const known = HOME_AREAS.reduce(function (list, a) { return list.concat(a.cats); }, []);
  const groups = HOME_AREAS.map(function (a, i) {
    const extra = i === HOME_AREAS.length - 1 ? CATEGORIES.filter(function (c) { return known.indexOf(c) === -1; }) : [];
    return { id: a.id, name: a.name, cats: a.cats.concat(extra).filter(function (c) { return counts.cat[c]; }) };
  }).filter(function (g) { return g.cats.length; });
  const top = { group: 0, topic: "" };
  const rail = document.getElementById("tc-rail");
  function tile(c) {
    return '<li><a class="tc-card" href="course.html?id=' + encodeURIComponent(c.id) + '"><span class="tc-thumb"><img src="' + courseArt(c) + '" alt="" width="640" height="360" loading="lazy">' +
      '<span class="tc-badge">Course</span><span class="tc-len">' + plural(c.weeks, "week") + "</span></span>" +
      '<span class="tc-body"><span class="tc-cat">' + escapeHTML(c.category) + '</span><b class="tc-title">' + escapeHTML(c.title) + '</b><span class="tc-by">' + escapeHTML(c.teacher) + "</span>" +
      '<span class="tc-meta"><span>' + escapeHTML(c.level) + "</span><span>" + escapeHTML(c.mode) + "</span><b>" + money(c.fee) + "</b></span></span></a></li>";
  }
  function navState() {
    const max = rail.scrollWidth - rail.clientWidth - 2;
    document.querySelector('[data-tc-nav="-1"]').disabled = rail.scrollLeft <= 2;
    document.querySelector('[data-tc-nav="1"]').disabled = rail.scrollLeft >= max;
  }
  function drawTop() {
    const g = groups[top.group], cats = top.topic ? [top.topic] : g.cats;
    const list = all.filter(function (c) { return cats.indexOf(c.category) !== -1; }).sort(byRating);
    document.querySelectorAll("#tc-groups [role=tab]").forEach(function (t, i) { t.setAttribute("aria-selected", String(i === top.group)); t.tabIndex = i === top.group ? 0 : -1; });
    document.getElementById("tc-panel").setAttribute("aria-labelledby", "tc-tab-" + g.id);
    document.getElementById("tc-topics").innerHTML = ['<button type="button" data-topic="" aria-pressed="' + !top.topic + '">All ' + escapeHTML(g.name) + "</button>"].concat(g.cats.map(function (c) {
      return '<button type="button" data-topic="' + escapeHTML(c) + '" aria-pressed="' + (top.topic === c) + '">' + escapeHTML(c) + "</button>";
    })).join("");
    rail.innerHTML = list.map(tile).join("");
    rail.scrollLeft = 0;
    const link = document.getElementById("tc-all");
    link.href = catLink(cats);
    link.textContent = "Show all " + plural(list.length, top.topic ? top.topic + " course" : g.name + " course");
    navState();
  }
  if (groups.length) {
    document.getElementById("top-courses").hidden = false;
    const tabs = document.getElementById("tc-groups");
    tabs.innerHTML = groups.map(function (g, i) {
      const n = all.filter(function (c) { return g.cats.indexOf(c.category) !== -1; }).length;
      return '<button type="button" role="tab" id="tc-tab-' + g.id + '" aria-controls="tc-panel" data-group="' + i + '">' + escapeHTML(g.name) + ' <span class="tc-count">' + n + "</span></button>";
    }).join("");
    tabs.addEventListener("click", function (e) { const t = e.target.closest("[data-group]"); if (t) { top.group = +t.getAttribute("data-group"); top.topic = ""; drawTop(); } });
    tabs.addEventListener("keydown", function (e) {
      const to = { ArrowRight: top.group + 1, ArrowLeft: top.group - 1, Home: 0, End: groups.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      top.group = (to + groups.length) % groups.length; top.topic = "";
      drawTop();
      tabs.querySelectorAll("[role=tab]")[top.group].focus();
    });
    document.getElementById("tc-topics").addEventListener("click", function (e) {
      const b = e.target.closest("[data-topic]");
      if (b) { top.topic = b.getAttribute("data-topic"); drawTop(); }
    });
    document.querySelectorAll("[data-tc-nav]").forEach(function (b) {
      b.innerHTML = icon(b.getAttribute("data-tc-nav") === "1" ? "right" : "left");
      b.addEventListener("click", function () { rail.scrollBy({ left: +b.getAttribute("data-tc-nav") * rail.clientWidth * 0.9, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
    });
    rail.addEventListener("scroll", navState, { passive: true });
    window.addEventListener("resize", navState);
    drawTop();
  }

  /* ---------- Learning paths: one for each study level ---------- */
  document.getElementById("level-cards").innerHTML = LEVELS.map(function (l) {
    const mine = all.filter(function (c) { return studyLevelsOf(c).indexOf(l.id) !== -1; });
    const tops = CATEGORIES.filter(function (cat) { return mine.some(function (c) { return c.category === cat; }); });
    const weeks = mine.reduce(function (n, c) { return n + c.weeks; }, 0);
    return '<li data-reveal><a class="level-card" href="courses.html?edu=' + l.id + '"><span class="level-card-badge" aria-hidden="true">' + l.stage.charAt(0) + "</span>" +
      '<span class="level-card-kicker">Learning path · ' + escapeHTML(l.full) + "</span><strong>" + l.stage + "</strong><span class=\"level-card-blurb\">" + l.blurb + "</span>" +
      (tops.length ? '<span class="level-card-tags">' + tops.slice(0, 3).map(function (t) { return "<span>" + escapeHTML(t) + "</span>"; }).join("") + (tops.length > 3 ? "<span>+" + (tops.length - 3) + " more</span>" : "") + "</span>" : "") +
      '<span class="level-card-foot"><b>' + (mine.length ? plural(mine.length, "course") + " · " + weeks + " weeks of study" : "Courses coming soon") + '</b><span aria-hidden="true">→</span></span></a></li>';
  }).join("");

  /* ---------- Popular right now: best rated, and only those you can still join while enrolment is open ---------- */
  const joinable = all.filter(function (c) { return !open || ["open", "few"].indexOf(courseStatus(c, true).key) !== -1; }).sort(byRating);
  const featured = (joinable.length ? joinable : all.slice().sort(byRating)).slice(0, 4);
  if (!joinable.length) document.getElementById("featured-sub").textContent = "The best-rated courses in the catalogue.";
  document.getElementById("featured-all").hidden = !all.length;
  document.getElementById("featured-all").textContent = all.length === 1 ? "See the course →" : "See all " + all.length + " courses →";
  document.getElementById("featured").innerHTML = featured.map(courseCard).join("") ||
    '<div class="empty-state"><h3>No courses yet</h3><p>Courses appear here as soon as the school publishes them.</p></div>';
});
