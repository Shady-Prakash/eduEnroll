/* eduEnroll – Teachers (teachers.html): everyone who teaches a published course, from the course records.
   Each card shows their study areas, courses, lessons and the average of their courses' reviews. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const grid = document.getElementById("faculty");
  const people = Teachers.names().map(function (name) {
    const courses = Teachers.coursesOf(name).filter(isListed);
    const areas = courses.map(function (c) { return c.category; }).filter(function (a, i, l) { return l.indexOf(a) === i; });
    const rated = courses.map(function (c) { return Reviews.summary(c.id); }).filter(function (r) { return r.count; });
    const n = rated.reduce(function (s, r) { return s + r.count; }, 0);
    return { name: name, courses: courses, areas: areas, lessons: courses.reduce(function (s, c) { return s + visibleContent(c).reduce(function (n, w) { return n + w.items.length; }, 0); }, 0), reviews: n, average: n ? rated.reduce(function (s, r) { return s + r.average * r.count; }, 0) / n : 0 };
  }).filter(function (p) { return p.courses.length; }).sort(function (a, b) { return b.courses.length - a.courses.length || plainName(a.name).localeCompare(plainName(b.name)); });

  document.getElementById("faculty-count").textContent = people.length ? plural(people.length, "teacher") + " · " + plural(listedCourses().length, "course") + " · " + plural(CATEGORIES.filter(function (c) { return listedCourses().some(function (x) { return x.category === c; }); }).length, "study area") : "";
  grid.innerHTML = people.length ? people.map(function (p) {
    const lead = p.courses[0];
    return '<li class="faculty-card ' + catClass(lead) + '" data-reveal><div class="faculty-top"><span class="faculty-avatar" aria-hidden="true">' + escapeHTML(initials(plainName(p.name))) + '</span><div><h3>' + escapeHTML(p.name) + "</h3><p>" + escapeHTML(p.areas.join(" · ")) + " teacher</p></div></div>" +
      '<dl class="faculty-facts"><div><dt>Courses</dt><dd>' + p.courses.length + "</dd></div><div><dt>Lessons</dt><dd>" + p.lessons + "</dd></div><div><dt>Rating</dt><dd>" + (p.reviews ? starsHTML(p.average, "Rated " + p.average.toFixed(1) + " out of 5") + " " + p.average.toFixed(1) : "New") + "</dd></div></dl>" +
      '<ul class="faculty-courses">' + p.courses.map(function (c) { return '<li><a href="course.html?id=' + c.id + '"><b>' + escapeHTML(c.code) + "</b> " + escapeHTML(c.title) + icon("right") + "</a></li>"; }).join("") + "</ul></li>";
  }).join("") : '<li class="empty-state"><h3>No teachers yet</h3><p>Teachers appear here once they publish a course.</p></li>';
});
