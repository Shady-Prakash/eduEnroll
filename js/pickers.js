/* eduEnroll – date and time picker component.
   Every <input type="date"> and <input type="time"> on a page that loads this file gets it,
   including ones added later. The field stays a normal field: you can still type in it, and
   its value, validation and input/change events work as before.

   Pages can add rules for a field by its id (all optional):
     Pickers.set("f-date", {
       min, max, start,            first and last date, and the month to open when empty
       off:  iso => "reason",      a date that can't be chosen
       dot:  iso => true,          a date to mark with a dot
       note: iso => "Term 1...",   a line of text about the date
       from: () => "18:00"         time fields: list lengths counted from this time
     })
   Without browser support for popovers, the browser's own picker is used. iPhones and iPads
   keep theirs too, because it opens as soon as a field is selected. */
"use strict";

const Pickers = (function () {
  const rules = {};
  const ios = window.CSS && CSS.supports("-webkit-touch-callout", "none");
  const supported = "showPopover" in HTMLElement.prototype && !ios;
  let pop = null, input = null, month = "", focusDay = "";

  function rule() { return rules[input.id] || {}; }
  function min() { return rule().min || input.min || ""; }
  function max() { return rule().max || input.max || ""; }
  function shiftMonth(iso, n) { /* 31 January + 1 month = 28 February */
    const d = new Date(iso + "T00:00:00"), date = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(date, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return isoOf(d);
  }
  function longDay(iso) { return formatDate(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }
  function offReason(iso) {
    return min() && iso < min() ? "Too early" : max() && iso > max() ? "Too late" : rule().off ? rule().off(iso) : "";
  }

  /* ---------- Month grid, also used by the mini calendar in the admin timetable ----------
     describe(iso) returns { cls, label, attrs } to add to a day */
  function monthGrid(iso, tabDay, describe) {
    const first = new Date(iso.slice(0, 8) + "01T00:00:00"), start = addDays(isoOf(first), -((first.getDay() + 6) % 7));
    let cells = "";
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i), x = describe(d);
      cells += '<button type="button" data-day="' + d + '" tabindex="' + (d === tabDay ? 0 : -1) + '" class="' + (d.slice(0, 7) !== iso.slice(0, 7) ? "is-other " : "") + (d === todayISO() ? "is-today " : "") + (x.cls || "") + '" aria-label="' + longDay(d) + (d === todayISO() ? ", today" : "") + (x.label ? ", " + escapeHTML(x.label) : "") + '" ' + (x.attrs || "") + ">" + new Date(d + "T00:00:00").getDate() + "</button>";
    }
    return '<div class="month-names" aria-hidden="true">' + ["M", "T", "W", "T", "F", "S", "S"].map(function (n) { return "<span>" + n + "</span>"; }).join("") + '</div><div class="month-days" role="group" aria-label="' + formatDate(iso, { month: "long", year: "numeric" }) + '">' + cells + "</div>";
  }
  /* The day an arrow key moves to, or "" for other keys */
  function dayForKey(e, iso) {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], weekday = (new Date(iso + "T00:00:00").getDay() + 6) % 7;
    if (by) return addDays(iso, by);
    if (e.key === "Home") return addDays(iso, -weekday);
    if (e.key === "End") return addDays(iso, 6 - weekday);
    if (e.key === "PageUp" || e.key === "PageDown") return shiftMonth(iso, (e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1));
    return "";
  }

  /* ---------- Date ---------- */
  function drawDate(focus) {
    const y = +month.slice(0, 4), low = +(min() || y - 5 + "").slice(0, 4), high = +(max() || y + 5 + "").slice(0, 4), names = [], years = [];
    for (let m = 0; m < 12; m++) names.push('<option value="' + m + '"' + (m === +month.slice(5, 7) - 1 ? " selected" : "") + ">" + new Date(2026, m, 1).toLocaleDateString("en-AU", { month: "long" }) + "</option>");
    for (let n = Math.min(low, y); n <= Math.max(high, y); n++) years.push("<option" + (n === y ? " selected" : "") + ">" + n + "</option>");
    const prevOff = min() && month.slice(0, 7) <= min().slice(0, 7), nextOff = max() && month.slice(0, 7) >= max().slice(0, 7), now = todayISO();
    pop.innerHTML = '<div class="picker-head"><button type="button" data-go="-1" aria-label="Previous month"' + (prevOff ? " disabled" : "") + ">" + icon("left") + '</button><select aria-label="Month" data-part="month">' + names.join("") + '</select><select aria-label="Year" data-part="year">' + years.join("") + '</select><button type="button" data-go="1" aria-label="Next month"' + (nextOff ? " disabled" : "") + ">" + icon("right") + "</button></div>" +
      monthGrid(month, focusDay, function (d) {
        const no = offReason(d), dot = !no && rule().dot && rule().dot(d);
        return { cls: (d === input.value ? "is-picked " : "") + (dot ? "has-class" : ""), label: no || (dot ? "has classes" : ""), attrs: (no ? 'aria-disabled="true" title="' + escapeHTML(no) + '" ' : "") + (d === input.value ? 'aria-current="date"' : "") };
      }) + '<p class="picker-note" role="status"></p><div class="picker-foot">' + (offReason(now) ? "" : '<button type="button" data-day="' + now + '" class="picker-link">Today</button>') + "</div>";
    note(input.value || focusDay);
    if (focus) pop.querySelector('.month-days [data-day="' + focusDay + '"]').focus();
  }
  function note(iso) {
    const el = pop.querySelector(".picker-note");
    if (el) el.textContent = offReason(iso) || (rule().note ? rule().note(iso) : "");
  }

  /* ---------- Time: every half hour, with lengths when the field has a start time ---------- */
  function timeName(t) { return new Date("2026-01-01T" + t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  function drawTime(focus) {
    const from = rule().from ? rule().from() : "", list = [];
    const first = from ? toMinutes(from) + 30 : toMinutes(min() || "07:00"), last = toMinutes(max() || "22:00");
    for (let m = first; m <= last; m += 30) list.push(String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"));
    const near = list.filter(function (t) { return t <= input.value; }).pop() || list[0];
    pop.innerHTML = list.length ? '<div class="picker-times" role="group" aria-label="Times">' + list.map(function (t) {
      const length = from ? (toMinutes(t) - toMinutes(from)) / 60 : 0;
      return '<button type="button" data-time-value="' + t + '" tabindex="' + (t === near ? 0 : -1) + '"' + (t === input.value ? ' class="is-picked" aria-current="true"' : "") + "><span>" + timeName(t) + "</span>" + (length ? "<small>" + (length < 1 ? "30 min" : length + (length === 1 ? " hour" : " hours")) + "</small>" : "") + "</button>";
    }).join("") + "</div>" : '<p class="picker-note">No later times that day.</p>';
    const el = pop.querySelector('[tabindex="0"]');
    if (!el) return;
    pop.firstChild.scrollTop = el.offsetTop - 70;
    if (focus) el.focus();
  }

  /* ---------- Open, place, choose, close ---------- */
  function place() {
    if (!pop) return;
    const b = input.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth, below = window.innerHeight - b.bottom;
    const top = below >= h + 12 || below >= b.top ? b.bottom + 6 : b.top - h - 6;
    pop.style.top = Math.max(8, Math.min(top, window.innerHeight - h - 8)) + "px";
    pop.style.left = Math.max(8, Math.min(b.left, window.innerWidth - w - 8)) + "px";
  }
  function open(el, focus) {
    if (pop && input === el) { if (focus) draw(true); return; }
    close();
    if (el.disabled || el.readOnly) return;
    input = el;
    const time = el.type === "time";
    pop = document.createElement("div");
    pop.className = "picker" + (time ? " picker--time" : "");
    pop.setAttribute("popover", "manual");
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", time ? "Choose a time" : "Choose a date");
    if (time) pop.style.width = Math.max(210, el.offsetWidth) + "px";
    (el.closest("dialog") || document.body).appendChild(pop); /* inside an open dialog, or it couldn't be used */
    focusDay = month = el.value || rule().start || (min() && todayISO() < min() ? min() : max() && todayISO() > max() ? max() : todayISO());
    pop.addEventListener("click", onClick);
    pop.addEventListener("change", onPart);
    pop.addEventListener("input", function (e) { e.stopPropagation(); }); /* the month and year lists aren't form fields */
    pop.addEventListener("keydown", onKey);
    pop.addEventListener("focusin", function (e) { const d = e.target.getAttribute("data-day"); if (d) note(d); });
    pop.showPopover();
    el.setAttribute("aria-expanded", "true");
    draw(focus);
  }
  function draw(focus) {
    if (input.type === "time") drawTime(focus); else drawDate(focus);
    place();
  }
  function close(refocus) {
    if (!pop) return;
    const old = pop, el = input;
    pop = null;
    input = null;
    if (refocus) el.focus({ preventScroll: true });
    el.removeAttribute("aria-expanded");
    old.remove();
  }
  function choose(value) {
    const el = input, changed = el.value !== value;
    close(true);
    if (!changed) return;
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function goMonth(n, sel) {
    month = focusDay = shiftMonth(month, n);
    if (min() && month < min()) month = focusDay = min();
    if (max() && month > max()) month = focusDay = max();
    draw();
    const b = pop.querySelector(sel);
    (b && !b.disabled ? b : pop.querySelector('.month-days [tabindex="0"]')).focus();
  }
  function onClick(e) {
    const b = e.target.closest("button");
    e.stopPropagation();
    if (!b) return;
    if (b.hasAttribute("data-go")) goMonth(+b.getAttribute("data-go"), '[data-go="' + b.getAttribute("data-go") + '"]');
    else if (b.hasAttribute("data-time-value")) choose(b.getAttribute("data-time-value"));
    else if (b.getAttribute("aria-disabled")) note(b.getAttribute("data-day"));
    else choose(b.getAttribute("data-day"));
  }
  function onPart(e) {
    const part = e.target.getAttribute("data-part");
    e.stopPropagation();
    if (part === "month") goMonth(+e.target.value - (+month.slice(5, 7) - 1), '[data-part="month"]');
    if (part === "year") goMonth((+e.target.value - +month.slice(0, 4)) * 12, '[data-part="year"]');
  }
  function onKey(e) {
    const day = e.target.closest(".month-days") && e.target.getAttribute("data-day"), time = e.target.getAttribute("data-time-value");
    if (e.key !== "Escape" && e.key !== "Tab") e.stopPropagation(); /* page shortcuts stay out of it */
    if (day) {
      let to = dayForKey(e, day);
      if (!to) return;
      e.preventDefault();
      if (min() && to < min()) to = min();
      if (max() && to > max()) to = max();
      focusDay = month = to;
      draw(true);
    }
    if (time) {
      const all = Array.prototype.slice.call(pop.querySelectorAll("[data-time-value]")), i = all.indexOf(e.target);
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      if (all[to]) all[to].focus();
    }
  }

  /* ---------- Fields ---------- */
  function isField(el) { return el && el.matches && el.matches('input[type="date"], input[type="time"]'); }
  if (supported) {
    document.documentElement.classList.add("has-pickers"); /* hides the browser's own icon */
    document.addEventListener("click", function (e) {
      if (!isField(e.target)) return;
      e.preventDefault(); /* stops the browser's picker where a click opens it */
      const b = e.target.getBoundingClientRect(); /* a click on the label only moves focus */
      if (e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) open(e.target);
    });
    document.addEventListener("focusin", function (e) {
      if (isField(e.target)) e.target.setAttribute("aria-haspopup", "dialog");
      if (pop && e.target !== input && !pop.contains(e.target)) close();
    });
    document.addEventListener("pointerdown", function (e) { if (pop && e.target !== input && !pop.contains(e.target)) close(); }, true);
    document.addEventListener("keydown", function (e) {
      if (pop && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); return; } /* closes the picker, not the dialog around it */
      if (isField(e.target) && (e.key === " " || e.key === "F4" || (e.altKey && e.key === "ArrowDown"))) { e.preventDefault(); open(e.target, true); }
    }, true);
    /* Typing in the field moves the calendar along */
    document.addEventListener("input", function (e) { if (pop && e.target === input && input.value) { focusDay = month = input.value; draw(); } });
    window.addEventListener("resize", place);
    document.addEventListener("scroll", function (e) {
      if (!pop || pop.contains(e.target)) return;
      const b = input.getBoundingClientRect();
      if (!input.isConnected || b.bottom < 0 || b.top > window.innerHeight) close(); else place();
    }, true);
  }

  return { set: function (id, r) { rules[id] = r; }, monthGrid: monthGrid, dayForKey: dayForKey, shiftMonth: shiftMonth };
})();
