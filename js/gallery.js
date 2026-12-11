/* eduEnroll – media gallery: filterable thumbnails + accessible lightbox */
"use strict";

const PHOTOS = [
  { file: "campus", cat: "Spaces", title: "Our learning hub", alt: "Illustration of a bright learning hub with tall windows, plants and study desks" },
  { file: "study-group", cat: "Learners", title: "Study group session", alt: "Illustration of four learners collaborating around a table with laptops and notes" },
  { file: "online-class", cat: "Online", title: "Live online class", alt: "Illustration of a video call with a teacher and a grid of learners on a laptop screen" },
  { file: "library", cat: "Spaces", title: "Quiet library corner", alt: "Illustration of bookshelves, a reading lamp and an armchair in a quiet library corner" },
  { file: "graduation", cat: "Events", title: "Certificate day", alt: "Illustration of graduation caps thrown into the air with confetti" },
  { file: "workshop", cat: "Events", title: "Hands-on workshop", alt: "Illustration of a presenter at a whiteboard showing a chart to a seated audience" },
  { file: "mobile", cat: "Online", title: "Learning on the go", alt: "Illustration of a phone showing the eduEnroll dashboard with a progress ring" },
  { file: "mentor", cat: "Learners", title: "One-to-one mentoring", alt: "Illustration of a mentor and a learner talking beside a laptop with speech bubbles" }
];

document.addEventListener("DOMContentLoaded", function () {
  const grid = document.getElementById("gallery");
  const filter = document.getElementById("gallery-filter");
  const count = document.getElementById("gallery-count");
  const box = document.getElementById("lightbox");
  const img = document.getElementById("lb-img");
  const cap = document.getElementById("lb-cap");
  let visible = PHOTOS.slice();
  let index = 0;
  let lastFocus = null;

  grid.innerHTML = PHOTOS.map(function (p, i) {
    return '<li data-cat="' + p.cat + '"><button type="button" data-index="' + i + '" aria-label="View larger: ' + p.title + '">' +
      '<img src="images/gallery/' + p.file + '-thumb.webp" alt="' + p.alt + '" width="480" height="360" loading="lazy">' +
      '<span class="cap" aria-hidden="true">' + p.title + "</span></button></li>";
  }).join("");

  const cats = ["All"].concat(PHOTOS.map(function (p) { return p.cat; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
  filter.innerHTML = cats.map(function (c, i) { return '<button type="button" class="chip" data-cat="' + c + '" aria-pressed="' + (i === 0) + '">' + c + "</button>"; }).join("");

  function applyFilter(cat) {
    visible = PHOTOS.filter(function (p) { return cat === "All" || p.cat === cat; });
    grid.querySelectorAll("li").forEach(function (li) { li.hidden = cat !== "All" && li.getAttribute("data-cat") !== cat; });
    count.textContent = "Showing " + visible.length + " of " + PHOTOS.length + " photos";
  }
  filter.addEventListener("click", function (e) {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    filter.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === chip); });
    applyFilter(chip.getAttribute("data-cat"));
  });
  applyFilter("All");

  /* ---------- Lightbox ---------- */
  function show(i) {
    index = (i + visible.length) % visible.length;
    const p = visible[index];
    img.src = "images/gallery/" + p.file + ".webp";
    img.alt = p.alt;
    cap.textContent = p.title + " (" + (index + 1) + " of " + visible.length + ")";
  }
  function open(photo) {
    lastFocus = document.activeElement;
    box.hidden = false;
    show(visible.indexOf(photo));
    document.body.style.overflow = "hidden";
    /* Focus only once the dialog is visible: a hidden element can't take focus,
       and without focus inside, Escape, the arrow keys and the Tab trap don't work */
    requestAnimationFrame(function () {
      box.classList.add("is-open");
      box.querySelector(".lb-close").focus();
    });
  }
  function close() {
    box.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(function () { box.hidden = true; }, 250);
    if (lastFocus) lastFocus.focus();
  }

  grid.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-index]");
    if (btn) open(PHOTOS[+btn.getAttribute("data-index")]);
  });
  box.querySelector(".lb-close").addEventListener("click", close);
  box.querySelector(".lb-prev").addEventListener("click", function () { show(index - 1); });
  box.querySelector(".lb-next").addEventListener("click", function () { show(index + 1); });
  box.addEventListener("click", function (e) { if (e.target === box) close(); });

  /* Keyboard: Esc closes, arrows move, Tab stays inside the dialog */
  box.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "Tab") {
      const f = box.querySelectorAll("button");
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* Simple swipe support on touch screens */
  let startX = null;
  box.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    startX = null;
  });
});
