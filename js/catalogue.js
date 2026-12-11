/* eduEnroll – course catalogue: search, filter and sort.
   Used by courses.html (browse) and dashboard/courses.html, which adds the
   timetable planner, the "Fits my timetable" filter and the Add buttons. */
"use strict";

/* The filter bar, shared by both pages */
function filterBar() {
  function select(id, label, options) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><select id="' + id + '" name="' + id + '">' +
      options.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; }).join("") + "</select></div>";
  }
  function tick(id, label) { return '<div class="choice"><input type="checkbox" id="' + id + '"><label for="' + id + '">' + label + "</label></div>"; }
  return '<form class="toolbar" id="filters" role="search" aria-label="Filter courses">' +
    '<div class="field"><label for="q">Search</label><input id="q" name="q" type="search" placeholder="Course name, code or teacher" autocomplete="off"></div>' +
    select("day", "Class day", [["", "Any day"]].concat(Object.keys(DAY_NAMES).map(function (d) { return [d, DAY_NAMES[d]]; }))) +
    select("level", "Level", [["", "All levels"], ["Beginner", "Beginner"], ["Intermediate", "Intermediate"], ["Advanced", "Advanced"]]) +
    select("sort", "Sort by", [["popular", "Most popular"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["title", "Title A–Z"]]) +
    '</form><div class="chips" id="category-chips" role="group" aria-label="Filter by subject"></div>' +
    '<div class="filter-line"><p class="results-line" id="results-count" role="status" aria-live="polite"></p><div class="filter-checks">' +
    (IN_DASH ? tick("only-fits", "Fits my timetable") : "") + tick("only-open", "Has seats left") + "</div></div>";
}

document.addEventListener("DOMContentLoaded", function () {
  document.getElementById("catalogue-filters").innerHTML = filterBar();
  if (!listedCourses().length) { /* nothing to search or filter */
    const box = document.getElementById("choose-tabs") || document.getElementById("catalogue-filters");
    box.hidden = true;
    (IN_DASH ? box : document.getElementById("course-list")).insertAdjacentHTML(IN_DASH ? "afterend" : "beforeend", '<div class="empty-state"><h2>No courses yet</h2><p>Courses appear here as soon as ' + (IN_DASH ? "your" : "the") + " school publishes them.</p></div>");
    return;
  }
  const form = document.getElementById("filters");
  const q = document.getElementById("q");
  const level = document.getElementById("level");
  const day = document.getElementById("day");
  const fits = document.getElementById("only-fits") || { checked: false };
  const planner = document.getElementById("planner-week");
  const sort = document.getElementById("sort");
  const onlyOpen = document.getElementById("only-open");
  const chips = document.getElementById("category-chips");
  const list = document.getElementById("course-list");
  const count = document.getElementById("results-count");
  const listTab = document.getElementById("t-list"); /* dashboard only */
  let category = "";

  /* Read initial values from the URL so search links work (e.g. from the home page) */
  const params = new URLSearchParams(location.search);
  q.value = params.get("q") || "";
  category = CATEGORIES.indexOf(categoryName(params.get("cat"))) !== -1 ? categoryName(params.get("cat")) : "";
  [level, day, sort].forEach(function (sel) {
    const v = params.get(sel.id);
    if (v && Array.prototype.some.call(sel.options, function (o) { return o.value === v; })) sel.value = v;
  });
  onlyOpen.checked = params.get("seats") === "1";
  fits.checked = IN_DASH && params.get("fits") === "1";

  /* Keep filters in the address, so Back from a course returns to the same list */
  function saveToURL() {
    const p = new URLSearchParams();
    if (q.value.trim()) p.set("q", q.value.trim());
    if (category) p.set("cat", category);
    if (level.value) p.set("level", level.value);
    if (day.value) p.set("day", day.value);
    if (sort.value !== "popular") p.set("sort", sort.value);
    if (onlyOpen.checked) p.set("seats", "1");
    if (fits.checked) p.set("fits", "1");
    if (listTab && listTab.getAttribute("aria-selected") === "true") p.set("view", "list");
    const text = p.toString();
    try { history.replaceState(null, "", text ? "?" + text : location.pathname); } catch (e) { /* not available from disk */ }
  }

  chips.innerHTML = ["All subjects"].concat(CATEGORIES.filter(function (n) { return n === category || listedCourses().some(function (c) { return c.category === n; }); })).map(function (name) {
    const value = name === "All subjects" ? "" : name;
    return '<button type="button" class="chip" data-cat="' + value + '" aria-pressed="' + (value === category) + '">' + name + "</button>";
  }).join("");

  chips.addEventListener("click", function (e) {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    category = chip.getAttribute("data-cat");
    chips.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === chip); });
    render();
  });

  function render() {
    const term = q.value.trim().toLowerCase();
    let results = listedCourses().filter(function (c) {
      const text = (c.title + " " + c.code + " " + c.category + " " + c.teacher + " " + c.summary).toLowerCase();
      return (!term || text.indexOf(term) !== -1) &&
        (!category || c.category === category) &&
        (!level.value || c.level === level.value) &&
        (!day.value || classesOf(c, TERM.id).some(function (r) { return r.day === day.value; })) &&
        (!fits.checked || Cart.has(c.id) || Enrolments.has(c.id) || !clashFor(c)) &&
        (!onlyOpen.checked || ["open", "few"].indexOf(courseStatus(c, !IN_DASH).key) !== -1);
    });

    const sorters = {
      popular: function (a, b) { return b.enrolled / b.capacity - a.enrolled / a.capacity; },
      "price-asc": function (a, b) { return a.fee - b.fee; },
      "price-desc": function (a, b) { return b.fee - a.fee; },
      title: function (a, b) { return a.title.localeCompare(b.title); }
    };
    results.sort(sorters[sort.value]);

    saveToURL();
    if (planner) drawWeek(planner, listedCourses(), "pick");
    count.textContent = plural(results.length, "course") + (category ? " in " + category : "");
    list.innerHTML = results.length
      ? results.map(courseCard).join("")
      : '<div class="empty-state"><h3>No courses match these filters</h3><p>Try a different word or day, or start again with the full list.</p><button class="btn" type="button" id="reset">Clear filters</button></div>';
  }

  form.addEventListener("input", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
  onlyOpen.addEventListener("change", render);
  list.addEventListener("click", function (e) {
    if (e.target.id !== "reset") return;
    form.reset(); onlyOpen.checked = false; fits.checked = false; category = "";
    chips.querySelectorAll(".chip").forEach(function (c, i) { c.setAttribute("aria-pressed", i === 0); });
    render();
    q.focus();
  });
  if (IN_DASH) {
    const tabs = document.getElementById("choose-tabs");
    initTabs(tabs);
    if (params.get("view") === "list") listTab.click();
    tabs.querySelector('[role="tablist"]').addEventListener("click", saveToURL);
    tabs.querySelector('[role="tablist"]').addEventListener("keyup", saveToURL);
    fits.addEventListener("change", render);
    bindCartButtons(list, render);
    bindCartButtons(planner, render);
  }
  render();
});
