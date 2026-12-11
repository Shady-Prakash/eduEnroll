/* eduEnroll – Teacher portal: the Content tab of a course (content.html)
   Left: the outline, with chapters and their lessons. Right: one lesson in the editor, or an overview.

   Work saves by itself, but never in front of students: a hidden lesson is a draft, and changes to a
   lesson they can see wait in item.draft until Publish. See the notes on contentOf() in model.js. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");
  const params = new URLSearchParams(location.search);
  const open = {}; /* chapters unfolded on this visit, by course and chapter */
  let itemId = params.get("item") || "", query = "", rt = null, timer = 0, waiting = {}, dragged = null;

  const TEMPLATES = {
    empty: ["Empty page", ""],
    lesson: ["Lesson", "## By the end\n- You can …\n- You can …\n## The idea\nExplain it in two or three short paragraphs.\n## An example\nShow it working.\n> task: Try it yourself, then compare your answer with a classmate.\n## Remember\n- The one thing to take away"],
    activity: ["Activity", "**Time:** 20 minutes\n**You need:** …\n## Steps\n1. First …\n1. Then …\n1. Share your result in the forum.\n> tip: Stuck? Look back at this chapter's reading."],
    reading: ["Reading guide", "## Before you read\nThink about this question: …\n## While you read\n- Look for …\n- Write down one thing you disagree with.\n## After you read\n> task: Bring your question to the live class."],
    intro: ["Chapter introduction", "Welcome to this chapter. The topic matters because …\n## Your plan\n1. Read the notes\n1. Watch the video\n1. Join the live class\n> warn: An assessment is due at the end of this chapter."]
  };

  /* ---------- Finding and saving ---------- */
  function course() { return teacherCourse(); }
  beforeCourseAction = flush;
  function find(chapters, id) {
    for (let i = 0; i < chapters.length; i++) { const n = chapters[i].items.findIndex(function (x) { return x.id === id; }); if (n !== -1) return { w: chapters[i], number: i + 1, x: chapters[i].items[n], at: n }; }
    return null;
  }
  function now(x) { return Object.assign({}, x, x.draft); } /* as the teacher sees it */
  function canon(x) { if (x.rich) return x.text; const d = document.createElement("div"); d.appendChild(RichText.render(x.text, false)); return RichText.read(d); }
  function term() { return teachingTerm(teacherCourse()); }
  function chapterStarts(i) { return addDays(term().starts, (weekOfChapter(course(), i) - 1) * 7); }
  function showName(w) { return !w.visible ? "Hidden" : w.from && w.from > todayISO() ? "Opens " + formatDate(w.from, { day: "numeric", month: "short" }) : ""; }
  function stateOf(w, x) {
    if (!x.visible) return ["draft", "Draft"];
    if (x.draft) return ["changed", "Unpublished changes"];
    return chapterOut(w) ? ["live", "Published"] : ["wait", "Ready, " + (w.visible ? showName(w).replace("Opens", "opens") : "chapter hidden")];
  }
  /* Changes to the item in the editor are kept a moment after you stop typing */
  function change(part) { Object.assign(waiting, part); saveNote("Saving…"); clearTimeout(timer); timer = setTimeout(flush, 500); refreshItem(); }
  function flush() {
    clearTimeout(timer);
    const part = waiting, had = Object.keys(part).length;
    if (!had) return true;
    waiting = {};
    const chapters = contentOf(course()), f = find(chapters, itemId);
    if (!f) { saveNote("Not saved: this item was deleted in another tab.", true); return false; }
    const x = f.x;
    if (part.text !== undefined) part.rich = true;
    if (x.visible) {
      const d = Object.assign({ type: x.type, title: x.title, text: x.text, url: x.url, rich: !!x.rich }, x.draft, part);
      if (d.type === x.type && d.title.trim() === x.title && d.url.trim() === x.url && canon(d) === canon(x)) delete x.draft; else x.draft = d;
    } else Object.assign(x, part);
    setEntry("content", course().id, chapters);
    const ok = JSON.stringify(contentOf(course())) === JSON.stringify(chapters);
    if (!ok) waiting = Object.assign(part, waiting);
    saveNote(ok ? "Saved" : "Not saved: this browser has no room left. Remove some pictures.", !ok);
    drawOutline();
    refreshItem();
    return ok;
  }
  function saveNote(text, bad) { const el = document.getElementById("ed-saved"); if (el) { el.textContent = text; el.classList.toggle("is-bad", !!bad); } }
  /* A change to the course itself, with Undo. first: anything else that has to change with it */
  function save(chapters, message, focus, first, keys) {
    undoable(["content", "quizzes"].concat(keys || []), function () { if (first) first(); setEntry("content", course().id, chapters); }, message, function () {
      if (itemId && !find(contentOf(course()), itemId)) { itemId = ""; address(true); }
      drawOutline(); drawMain(); refreshNav();
      const el = focus && Array.prototype.find.call(root.querySelectorAll(focus), function (x) { return x.offsetParent !== null; });
      if (el) el.focus({ preventScroll: true }); else if (!root.contains(document.activeElement)) document.getElementById("main").focus({ preventScroll: true });
    });
  }

  /* ---------- Outline ---------- */
  function has(text) { return text.toLowerCase().indexOf(query) !== -1; }
  function more(label, attrs) { return '<button type="button" class="icon-btn" aria-haspopup="menu" aria-label="' + label + '" title="More" ' + attrs + ">" + icon("dots") + "</button>"; }
  /* Some browsers can't start a drag on a button, so there's a handle next to it */
  const GRIP = '<span class="ol-grip" title="Drag to move" aria-hidden="true">' + icon("grip") + "</span>";
  function outline() {
    const c = course(), chapters = contentOf(c), quizzes = Quizzes.all().filter(function (q) { return q.course === c.id; });
    let hits = 0;
    const list = chapters.map(function (w, i) {
      const items = w.items.filter(function (x) { const n = now(x); return !query || has(w.title) || has(n.title) || has(RichText.plain(n.text, n.rich)); });
      const own = quizzes.filter(function (q) { return q.week === w.id && (!query || has(w.title) || has(q.title)); });
      hits += items.length + own.length;
      if (query && !items.length && !own.length && !has(w.title)) return "";
      const on = !!query || open[c.id + w.id], title = escapeHTML(w.title), at = 'data-chapter="' + w.id + '"', when = showName(w);
      return '<li class="ol-chapter' + (chapterOut(w) ? "" : " is-hidden") + '" ' + at + '><div class="ol-head" draggable="' + !query + '">' + GRIP + '<h3><button type="button" data-do="fold" ' + at + ' aria-expanded="' + !!on + '" aria-controls="body-' + w.id + '">' + icon("right") +
        "<span><small>Chapter " + (i + 1) + (when ? ", " + when.replace("Opens", "opens").replace("Hidden", "hidden") : "") + "</small>" + title + "</span></button></h3>" + more("Chapter " + (i + 1) + " options", 'data-do="chapter-menu" ' + at) + "</div>" +
        '<div id="body-' + w.id + '" class="ol-body"' + (on ? "" : " hidden") + '><ul class="ol-items" ' + at + ">" + items.map(function (x) {
          const n = now(x), s = stateOf(w, x);
          return '<li draggable="' + !query + '" data-item="' + x.id + '">' + GRIP + '<button type="button" class="ol-item" data-do="open" data-item="' + x.id + '"' + (x.id === itemId ? ' aria-current="true"' : "") + ">" + icon(CONTENT_TYPES[n.type].icon) + "<span>" + (escapeHTML(n.title) || "Untitled") +
            (x.free ? '<small class="ol-free">Free preview</small>' : "") + "</span>" + '<i class="dot dot--' + s[0] + '" title="' + s[1] + '"></i><span class="visually-hidden">, ' + CONTENT_TYPES[n.type].label + ", " + s[1] + "</span></button>" + more("Options for " + (escapeHTML(n.title) || "Untitled"), 'data-do="item-menu" data-item="' + x.id + '"') + "</li>";
        }).join("") + own.map(function (q) {
          return '<li><a class="ol-item" href="quizzes.html?id=' + q.id + '">' + icon("quiz") + "<span>" + escapeHTML(q.title) + '</span><i class="dot dot--' + (q.visible ? "live" : "draft") + '"></i><span class="visually-hidden">, Quiz, ' + (q.visible ? "published" : "hidden") + "</span></a></li>";
        }).join("") + "</ul>" + (query ? "" : '<button type="button" class="ol-add" data-do="add-item" ' + at + ">" + icon("plus") + 'Add a lesson<span class="visually-hidden"> to chapter ' + (i + 1) + "</span></button>") + "</div></li>";
    }).join("");
    return [list, query ? plural(hits, "match", "matches") : ""];
  }
  function drawOutline() {
    const o = outline(), box = root.querySelector(".ol-chapters"), active = document.activeElement, key = box.contains(active) && [active.getAttribute("data-do"), active.getAttribute("data-item"), active.getAttribute("data-chapter")];
    const top = box.scrollTop;
    box.innerHTML = o[0] || '<li class="text-muted">' + (query ? "Nothing matches. Try a shorter word." : "No chapters yet.") + "</li>";
    box.scrollTop = top;
    root.querySelector("#ol-count").textContent = o[1];
    if (key && key[0]) { const el = box.querySelector('[data-do="' + key[0] + '"]' + (key[1] ? '[data-item="' + key[1] + '"]' : key[2] ? '[data-chapter="' + key[2] + '"]' : "")); if (el) el.focus({ preventScroll: true }); }
  }

  /* ---------- Curriculum builder (the course overview) ----------
     Like Udemy's curriculum page: every chapter with its lessons in one list, with words for each
     lesson's state, and buttons to add a video, reading, link or discussion right where it goes.
     Drag the handles, or use Move up and Move down in the ⋯ menus. */
  const ADD = ["video", "reading", "resource", "link", "forum"];
  function minutesOf(x) { if (x.type === "video") return videoSeconds(x) / 60; const n = RichText.minutes(x.text, x.rich); return n.words > 60 ? n.minutes : 0; }
  function duration(min) { const m = Math.round(min); return m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : "") : m ? m + " min" : ""; }
  function addButtons(w, i) {
    return '<div class="bd-add" role="group" aria-label="Add to chapter ' + (i + 1) + '"><span class="hint">Add</span>' + ADD.map(function (k) {
      return '<button type="button" class="bd-add-btn" data-do="add-item" data-type="' + k + '" data-chapter="' + w.id + '">' + icon(CONTENT_TYPES[k].icon) + CONTENT_TYPES[k].label.replace(" lesson", "").replace("Discussion forum", "Discussion").replace("Web link", "Link") + '<span class="visually-hidden"> to chapter ' + (i + 1) + "</span></button>";
    }).join("") + '<a class="bd-add-btn" href="quizzes.html?course=' + course().id + '&amp;new=1">' + icon("quiz") + 'Quiz<span class="visually-hidden"> (opens Quizzes)</span></a></div>';
  }
  function overview() {
    const c = course(), chapters = contentOf(c), all = chapters.reduce(function (a, w) { return a.concat(w.items.map(function (x) { return { w: w, x: x }; })); }, []);
    const changed = all.filter(function (a) { return a.x.draft; }), drafts = all.filter(function (a) { return !a.x.visible; }).length, video = all.reduce(function (s, a) { return s + (a.x.type === "video" ? videoSeconds(a.x) / 60 : 0); }, 0);
    const mark = toMark().filter(function (a) { return a.course.id === c.id; }).length;
    const todo = [
      mark ? notice("pencil", mark + " to mark", "Students are waiting for feedback.", '<a class="btn btn--sm" href="assessments.html?course=' + c.id + '">Open marking</a>', "warn") : "",
      changed.length ? notice("pencil", plural(changed.length, "lesson") + " with unpublished changes", "Students still see the earlier version of " + (changed.length === 1 ? "“" + escapeHTML(changed[0].x.title) + "”." : "these."), '<button type="button" class="btn btn--sm" data-do="publish-all">Publish ' + (changed.length === 1 ? "it" : "all " + changed.length) + "</button>", "warn") : ""
    ].join("");
    if (!chapters.length) {
      return '<div class="panel bd-start"><h2 id="ov-title" tabindex="-1">Build your course in three steps</h2><ol class="bd-steps">' +
        [["Add chapters", "A chapter is one topic, usually one week. Type them all at once if you have a plan."], ["Add lessons to each", "A video, a reading, a link or a discussion. Each starts as a draft."], ["Publish", "Students see a lesson once it's published and its chapter is open."]].map(function (s, i) { return '<li><i aria-hidden="true">' + (i + 1) + "</i><div><strong>" + s[0] + "</strong><span>" + s[1] + "</span></div></li>"; }).join("") +
        '</ol><div class="actions"><button type="button" class="btn" data-do="add-chapter">' + icon("plus") + 'Add the first chapter</button><button type="button" class="btn btn--ghost" data-do="paste">Type an outline</button></div></div>';
    }
    return '<div class="bd"><div class="panel bd-head"><div class="bd-title"><h2 id="ov-title" tabindex="-1">Curriculum</h2><p class="hint">' + plural(chapters.length, "chapter") + " · " + plural(all.length, "lesson") + (video ? " · " + duration(video) + " of video" : "") + " · " + (drafts ? plural(drafts, "draft") : "all published") + "</p></div>" +
      '<div class="bd-tools"><button type="button" class="btn btn--sm btn--ghost" data-do="plan">' + icon("calendar") + 'Opening dates</button><button type="button" class="btn btn--sm btn--ghost" data-do="paste">' + icon("list") + 'Type several</button><a class="btn btn--sm btn--ghost" href="learn.html?id=' + c.id + '">' + icon("play") + "Preview as student</a></div>" +
      '<div class="ov-rule"><button type="button" class="switch" role="switch" data-do="in-order" aria-checked="' + Learning.rules(c).inOrder + '" aria-describedby="ov-rule-hint"><i aria-hidden="true"></i><span>Open chapters in order</span></button><span class="hint" id="ov-rule-hint">Each chapter opens once a student has finished the one before. Opening dates still apply.</span></div></div>' +
      (todo ? '<div class="notices notices--stack">' + todo + "</div>" : "") +
      '<div class="bd-find"><label class="visually-hidden" for="bd-q">Find in this course</label><input id="bd-q" type="search" placeholder="Find a lesson or chapter" autocomplete="off" value="' + escapeHTML(query) + '"><p class="hint" id="bd-count" role="status"></p></div>' +
      '<ol class="bd-chapters">' + builderList() + '</ol><button type="button" class="bd-new" data-do="add-chapter">' + icon("plus") + "Add a chapter</button></div>";
  }
  /* The chapters and their lessons. A search shows only what matches, and nothing can be dragged */
  function builderList() {
    const c = course(), chapters = contentOf(c), qs = Quizzes.all().filter(function (q) { return q.course === c.id; });
    let hits = 0;
    const out = chapters.map(function (w, i) {
        const vis = w.items.filter(function (x) { const n = now(x); return !query || has(w.title) || has(n.title) || has(RichText.plain(n.text, n.rich)); }), vq = qs.filter(function (q) { return q.week === w.id && (!query || has(w.title) || has(q.title)); });
        hits += vis.length + vq.length;
        if (query && !vis.length && !vq.length && !has(w.title)) return "";
        const when = showName(w), quiz = qs.filter(function (q) { return q.week === w.id; }), min = w.items.reduce(function (s, x) { return s + minutesOf(now(x)); }, 0);
        return '<li class="bd-chapter panel' + (chapterOut(w) ? "" : " is-hidden") + '" data-chapter="' + w.id + '"><div class="bd-chapter-head" draggable="' + !query + '">' + GRIP + '<span class="bd-num" aria-hidden="true">' + (i + 1) + "</span>" +
          '<div class="bd-chapter-name"><h3><span class="visually-hidden">Chapter ' + (i + 1) + ": </span>" + escapeHTML(w.title) + '</h3><p class="hint">' + (w.items.length ? plural(w.items.length, "lesson") : "No lessons yet") + (quiz.length ? " · " + plural(quiz.length, "quiz", "quizzes") : "") + (min ? " · " + duration(min) : "") + "</p></div>" +
          (chapterOut(w) ? badge("Open", "success") : badge(when || "Hidden", when.indexOf("Opens") === 0 ? "info" : "")) +
          '<button type="button" class="btn btn--sm btn--quiet" data-do="edit-chapter" data-chapter="' + w.id + '">' + icon("pencil") + 'Edit<span class="visually-hidden"> chapter ' + (i + 1) + "</span></button>" + more("Chapter " + (i + 1) + " options", 'data-do="chapter-menu" data-chapter="' + w.id + '"') + "</div>" +
          (w.about ? '<p class="bd-about">' + escapeHTML(w.about) + "</p>" : "") +
          '<ol class="bd-items" data-chapter="' + w.id + '">' + vis.map(function (x) {
            const v = now(x), st = stateOf(w, x), len = lessonLength(v), n = w.items.indexOf(x);
            return '<li class="bd-item" draggable="' + !query + '" data-item="' + x.id + '">' + GRIP + '<span class="bd-type" aria-hidden="true">' + icon(CONTENT_TYPES[v.type].icon) + "</span>" +
              '<button type="button" class="bd-open" data-do="open" data-item="' + x.id + '"><span class="bd-name">' + (i + 1) + "." + (n + 1) + " " + (escapeHTML(v.title) || "Untitled") + "</span><small>" + CONTENT_TYPES[v.type].label + (len ? " · " + len : "") + (x.files && x.files.length ? " · " + plural(x.files.length, "file") : "") + (x.free ? " · Free preview" : "") + "</small></button>" +
              badge(st[1], { draft: "", changed: "accent", live: "success", wait: "info" }[st[0]]) + more("Options for " + (escapeHTML(v.title) || "Untitled"), 'data-do="item-menu" data-item="' + x.id + '"') + "</li>";
          }).join("") + vq.map(function (q) {
            return '<li class="bd-item bd-item--quiz"><span class="bd-type" aria-hidden="true">' + icon("quiz") + '</span><a class="bd-open" href="quizzes.html?id=' + q.id + '"><span class="bd-name">' + escapeHTML(q.title) + "</span><small>Quiz" + (q.assessment ? " · counts toward the mark" : "") + "</small></a>" + badge(q.visible ? "Published" : "Draft", q.visible ? "success" : "") + "</li>";
          }).join("") + "</ol>" + (w.items.length || quiz.length ? "" : '<p class="bd-empty hint">Add the first lesson. Drag lessons here from other chapters, too.</p>') + (query ? "" : addButtons(w, i)) + "</li>";
      }).join("");
    const box = document.getElementById("bd-count");
    if (box) box.textContent = query ? plural(hits, "match", "matches") : "";
    return out || '<li class="text-muted">' + (query ? "Nothing matches. Try a shorter word." : "No chapters yet.") + "</li>";
  }

  /* ---------- Lesson editor ---------- */
  function editorHTML(f) {
    const x = now(f.x), at = f.at + 1, of = f.w.items.length;
    return '<div class="panel ed"><div class="ed-top"><button type="button" class="btn btn--sm btn--quiet ed-back" data-do="close">' + icon("left") + 'Curriculum</button><span class="hint">Chapter ' + f.number + " · Lesson " + at + " of " + of + '</span><span id="ed-state"></span><span id="ed-saved" class="hint" role="status"></span></div>' +
      '<label class="visually-hidden" for="ed-title">Title</label><input id="ed-title" class="ed-title" type="text" maxlength="100" placeholder="Lesson title" autocomplete="off" value="' + escapeHTML(x.title) + '" aria-describedby="ed-title-err"><span class="field-error" id="ed-title-err"></span>' +
      '<fieldset class="ed-types"><legend>Lesson type</legend><div class="ed-type-list">' + Object.keys(CONTENT_TYPES).map(function (k) {
        return '<div class="ed-type"><input type="radio" name="ed-type" id="ed-type-' + k + '" value="' + k + '"' + (k === x.type ? " checked" : "") + '><label for="ed-type-' + k + '">' + icon(CONTENT_TYPES[k].icon) + CONTENT_TYPES[k].label + "</label></div>";
      }).join("") + "</div></fieldset>" +
      '<section class="ed-section ed-url-box" aria-labelledby="ed-url-label"><div class="field ed-url"><label for="ed-url" id="ed-url-label"></label><input id="ed-url" type="text" inputmode="url" spellcheck="false" maxlength="500" placeholder="https://" value="' + escapeHTML(x.url) + '" aria-describedby="ed-url-hint ed-url-err"><span class="hint" id="ed-url-hint"></span><span class="field-error" id="ed-url-err"></span></div>' +
      '<div class="ed-video" id="ed-video" hidden></div></section>' +
      '<section class="ed-section ed-files" aria-labelledby="ed-files-h"><div class="ed-files-head"><h3 id="ed-files-h">Resources</h3><span class="hint" id="ed-files-hint">Handouts, slides, worksheets, code: PDF, Word, PowerPoint, Excel or any other file, up to 25 MB each. Students download them from the lesson.</span></div>' +
      '<label class="ed-drop" for="ed-files-in">' + icon("download") + '<span><b>Choose files</b> or drop them here</span><input id="ed-files-in" type="file" multiple aria-describedby="ed-files-hint ed-files-err"></label>' +
      '<span class="field-error" id="ed-files-err" role="alert"></span><ul class="res-list ed-file-list" id="ed-file-list"></ul></section>' +
      '<div class="ed-text-head"><span class="label" id="ed-text-label">Lesson text</span><span class="hint" id="ed-count"></span></div>' +
      '<div id="ed-text"></div><span class="field-error" id="ed-text-err"></span><div class="ed-foot"><details class="ed-checks"><summary></summary><ul class="b-check"></ul></details></div>' +
      '<section class="ed-section ed-settings" aria-labelledby="ed-set-h"><h3 id="ed-set-h">Settings</h3><div class="ed-set-grid"><div class="field"><label for="ed-chapter">Chapter</label><select id="ed-chapter">' + optionList(contentOf(course()).map(function (w, i) { return [w.id, "Chapter " + (i + 1) + ": " + w.title]; }), f.w.id) + "</select></div>" +
      '<div class="ed-free"><button type="button" class="switch" role="switch" id="ed-free" aria-checked="' + !!f.x.free + '" aria-describedby="ed-free-hint"><i aria-hidden="true"></i><span>Free preview</span></button><span class="hint" id="ed-free-hint">Anyone can open it from the course page, before they register.</span></div></div></section>' +
      '<div class="ed-bar"><button type="button" class="btn btn--ghost" data-do="preview">' + icon("eye") + 'Preview</button><span id="ed-actions"></span></div></div><nav class="ed-next" aria-label="Other lessons" id="ed-next"></nav>';
  }
  function checks(x) {
    const d = document.createElement("div"), n = RichText.minutes(x.text, x.rich);
    d.appendChild(RichText.render(x.text, x.rich));
    const vague = Array.prototype.find.call(d.querySelectorAll("a"), function (a) { return /^(click here|here|link|this|more|read more|https?:\/\/\S*)$/i.test(a.textContent.trim()); });
    const bare = Array.prototype.filter.call(d.querySelectorAll("figure img"), function (i) { return !i.alt; }).length;
    return [[!!x.title.trim(), "It has a title", "Add a title"], [!!d.children.length || !!x.url.trim() || !!(x.files && x.files.length), "There's something to read, open or download", "Write something, add a web address or add a file"],
      [!vague, "Links say where they go", vague ? "The link “" + vague.textContent.slice(0, 40) + "” doesn't say where it goes" : ""], [!bare, "Pictures are described", plural(bare, "picture") + " without a description. Fine for decoration"],
      [n.words < 400 || !!d.querySelector("h3,h4"), "Easy to scan", "It's long. Headings would help students find their place"], [!/…/.test(d.textContent), "Nothing left to fill in", "Some “…” still need your words"]];
  }
  function refreshItem() { /* what depends on the text, without touching the editor */
    const f = find(contentOf(course()), itemId);
    if (!f || !document.getElementById("ed-state")) return;
    const x = Object.assign(now(f.x), waiting, waiting.text !== undefined ? { rich: true } : {}), s = stateOf(f.w, f.x), n = RichText.minutes(x.text, x.rich), list = checks(x), bad = list.filter(function (k) { return !k[0]; }).length;
    const el = function (id) { return document.getElementById(id); };
    el("ed-state").innerHTML = badge(s[1], { draft: "", changed: "accent", live: "success", wait: "info" }[s[0]]);
    el("ed-url-label").textContent = { video: "Video", link: "Web address", reading: "Web address (optional)", forum: "Forum address (optional)", resource: "Web address (optional)" }[x.type];
    root.querySelector(".ed-url-box").classList.toggle("is-main", x.type === "video" || x.type === "link");
    el("ed-url").placeholder = x.type === "video" ? "Mux playback ID, or a video address" : "https://";
    el("ed-url-hint").innerHTML = x.type !== "video" ? "" : "Upload to Mux and paste the playback ID. MP4, YouTube and Vimeo addresses work too. " + (x.url.trim() ? "" : '<button type="button" class="link-btn" data-do="sample-video">Use a sample video</button>');
    showVideo(x);
    el("ed-count").textContent = n.words ? plural(n.words, "word") + ", " + n.minutes + " min read" : "";
    root.querySelector(".ed-checks summary").innerHTML = icon(bad ? "alert" : "check") + (bad ? plural(bad, "suggestion") : "Looks good");
    root.querySelector(".ed-checks").classList.toggle("is-ok", !bad);
    root.querySelector(".ed-checks ul").innerHTML = list.map(function (k) { return '<li class="' + (k[0] ? "is-ok" : "") + '">' + icon(k[0] ? "check" : "alert") + "<span>" + escapeHTML(k[0] ? k[1] : k[2]) + "</span></li>"; }).join("");
    const acts = !f.x.visible ? '<button type="button" class="btn" data-do="publish">Publish</button>' : f.x.draft || Object.keys(waiting).length ? '<button type="button" class="btn btn--quiet" data-do="discard">Discard changes</button><button type="button" class="btn" data-do="publish">Publish changes</button>' : '<button type="button" class="btn btn--quiet" data-do="hide">Hide from students</button>';
    if (el("ed-actions").dataset.now !== acts) { const had = el("ed-actions").contains(document.activeElement); el("ed-actions").innerHTML = acts; el("ed-actions").dataset.now = acts; if (had) el("ed-actions").lastElementChild.focus(); }
  }
  /* ---------- Video preview: plays what students will see, and finds its length ---------- */
  let shownUrl = null, videoTimer = 0;
  function showVideo(x) {
    const box = document.getElementById("ed-video"), url = x.type === "video" ? x.url.trim() : "";
    if (!box || url === shownUrl) return;
    clearTimeout(videoTimer);
    videoTimer = setTimeout(function () {
      shownUrl = url;
      const v = videoOf(url);
      box.hidden = !v;
      if (!v) { box.innerHTML = ""; return; }
      const id = itemId;
      Video.mount(box, url, { title: x.title, onLength: function (s) {
        const chapters = contentOf(course()), f = find(chapters, id);
        if (!f || (f.x.length === Math.round(s) && f.x.lengthOf === url)) return;
        f.x.length = Math.round(s); f.x.lengthOf = url; /* not content: no need to publish again */
        setEntry("content", course().id, chapters);
        drawOutline();
        const n = document.getElementById("ed-count");
        if (n && id === itemId) saveNote("Video length found: " + clockOf(s));
      } });
    }, shownUrl === null ? 0 : 600);
  }
  function setFree(on) {
    if (!flush()) return;
    const chapters = contentOf(course()), f = find(chapters, itemId);
    f.x.free = on;
    if (!on) delete f.x.free;
    setEntry("content", course().id, chapters);
    const b = document.getElementById("ed-free");
    b.setAttribute("aria-checked", String(on));
    toast(on ? (f.x.visible && chapterOut(f.w) ? "Free preview: anyone can open it from the course page." : "Free preview, once it's published and its chapter is open.") : "No longer a free preview.", on ? "success" : "");
    drawOutline();
  }

  function drawMain() {
    const main = root.querySelector(".st-main"), chapters = contentOf(course()), f = itemId && find(chapters, itemId);
    root.querySelector(".studio").classList.toggle("is-editing", !!f);
    waiting = {}; clearTimeout(timer); rt = null; shownUrl = null; clearTimeout(videoTimer);
    if (!f) { main.innerHTML = overview(); return; }
    const x = now(f.x);
    main.innerHTML = editorHTML(f);
    rt = RichText.editor(document.getElementById("ed-text"), { text: x.text, rich: x.rich, label: "Lesson text", onChange: function (t) { document.getElementById("ed-text-err").textContent = ""; change({ text: t }); } });
    clearTimeout(timer); waiting = {}; saveNote("");
    const flat = chapters.reduce(function (a, w) { return a.concat(w.items); }, []), i = flat.findIndex(function (y) { return y.id === itemId; });
    document.getElementById("ed-next").innerHTML = [[flat[i - 1], "left", "Previous"], [flat[i + 1], "right", "Next"]].map(function (n) {
      return n[0] ? '<button type="button" data-do="open" data-item="' + n[0].id + '">' + (n[1] === "left" ? icon("left") : "") + "<span><small>" + n[2] + "</small>" + (escapeHTML(now(n[0]).title) || "Untitled") + "</span>" + (n[1] === "right" ? icon("right") : "") + "</button>" : "<span></span>";
    }).join("");
    drawFiles();
    refreshItem();
  }
  /* ---------- Resources: files students download from the lesson ---------- */
  function drawFiles() {
    const box = document.getElementById("ed-file-list"), f = find(contentOf(course()), itemId);
    if (!box || !f) return;
    const list = f.x.files || [];
    box.innerHTML = list.map(function (x) {
      const k = Files.kind(x.name);
      return '<li class="res-item"><span class="res-ext res-ext--' + k.fam + '" aria-hidden="true">' + escapeHTML(k.ext) + '</span><span class="res-name"><b>' + escapeHTML(x.name) + "</b><small>" + escapeHTML(k.ext) + " · " + Files.size(x.size) + "</small></span>" +
        '<button type="button" class="btn btn--sm btn--quiet" data-file="' + escapeHTML(x.id) + '">' + icon("download") + '<span class="visually-hidden">Download ' + escapeHTML(x.name) + "</span></button>" +
        '<button type="button" class="icon-btn" data-do="file-remove" data-id="' + escapeHTML(x.id) + '" aria-label="Remove ' + escapeHTML(x.name) + '">' + icon("trash") + "</button></li>";
    }).join("");
  }
  function addFiles(picked) {
    const err = document.getElementById("ed-files-err"), all = Array.prototype.slice.call(picked || []);
    if (!all.length || !flush()) return;
    const big = all.filter(function (x) { return x.size > Files.MAX; }), ok = all.filter(function (x) { return x.size <= Files.MAX && x.size > 0; });
    err.textContent = big.length ? big.map(function (x) { return x.name; }).join(", ") + (big.length === 1 ? " is" : " are") + " over 25 MB. Share a link to it in the lesson text instead." : "";
    if (!ok.length) return;
    saveNote("Adding " + plural(ok.length, "file") + "…");
    const id = itemId;
    Promise.all(ok.map(function (x) { return Files.put(x); })).then(function (metas) {
      const chapters = contentOf(course()), f = find(chapters, id);
      if (!f) return;
      f.x.files = (f.x.files || []).concat(metas);
      setEntry("content", course().id, chapters);
      saveNote("Saved");
      if (itemId === id) { drawFiles(); refreshItem(); }
      drawOutline();
      toast(plural(metas.length, "file") + " added. Students see " + (metas.length === 1 ? "it" : "them") + (f.x.visible ? " now." : " when you publish the lesson."), "success");
    }).catch(function () { saveNote("Not saved: this browser couldn't store the file.", true); err.textContent = "This browser couldn't store the file. Try a smaller one."; });
  }
  bindDownloads(root, function (fid) { const f = find(contentOf(course()), itemId); return f && (f.x.files || []).find(function (x) { return x.id === fid; }); });
  root.addEventListener("dragover", function (e) { const z = e.target.closest && e.target.closest(".ed-drop"); if (z && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") !== -1) { e.preventDefault(); z.classList.add("is-over"); } });
  root.addEventListener("dragleave", function (e) { const z = e.target.closest && e.target.closest(".ed-drop"); if (z && !z.contains(e.relatedTarget)) z.classList.remove("is-over"); });
  root.addEventListener("drop", function (e) { const z = e.target.closest && e.target.closest(".ed-drop"); if (!z) return; e.preventDefault(); e.stopPropagation(); z.classList.remove("is-over"); addFiles(e.dataTransfer.files); }, true);
  function address(replace) {
    const u = "content.html?course=" + course().id + (itemId ? "&item=" + itemId : "");
    if (location.href.indexOf(u) === -1 || !itemId) history[replace ? "replaceState" : "pushState"](null, "", u);
  }
  function openItem(id, focus) {
    if (!flush()) return;
    itemId = id;
    const f = find(contentOf(course()), id);
    if (f) open[course().id + f.w.id] = true;
    address();
    drawOutline(); drawMain();
    if (focus === "title") document.getElementById("ed-title").focus();
    else { const el = document.getElementById(id ? "ed-title" : "ov-title"); if (window.matchMedia("(pointer: fine)").matches && id) el.focus({ preventScroll: true }); else document.getElementById("main").focus({ preventScroll: true }); }
    root.querySelector(".studio").scrollIntoView({ block: "start" });
  }

  /* ---------- Publishing ---------- */
  function applyDraft(x) {
    if (x.draft) { x.past = [{ at: todayISO(), type: x.type, title: x.title, text: x.text, url: x.url, rich: !!x.rich }].concat(x.past || []).slice(0, 5); Object.assign(x, x.draft); delete x.draft; }
    x.title = x.title.trim(); x.url = x.url.trim();
  }
  function wrongWith(x) {
    const url = x.url.trim(), full = !!RichText.plain(x.text, x.rich) || /\(img:/.test(x.text);
    return { title: x.title.trim() ? "" : "Add a title.", url: url ? (x.type === "video" && videoOf(url) ? "" : /^https?:\/\/[^\s]+\.[^\s]+$/i.test(url) ? "" : x.type === "video" ? "Paste a Mux playback ID, or a full address that starts with https://" : "Enter a full address that starts with https://") : x.type === "link" ? "Add the address to link to." : "", text: full || url || (x.files && x.files.length) ? "" : x.type === "resource" ? "Add a file for students to download." : "Write something, or add a web address." };
  }
  function tell(title, id) { const c = course(); tellStudent(c.id, { key: "content-" + c.id, icon: "book", title: title, text: c.code + " " + c.title, href: "course.html?id=" + c.id + (id ? "&item=" + id : "") }); }
  function publish() {
    if (!flush()) return;
    const chapters = contentOf(course()), f = find(chapters, itemId), p = wrongWith(now(f.x));
    ["title", "url", "text"].forEach(function (k) { document.getElementById("ed-" + k + "-err").textContent = p[k]; const i = document.getElementById("ed-" + k); if (k !== "text") i.setAttribute("aria-invalid", String(!!p[k])); });
    const bad = ["title", "url", "text"].find(function (k) { return p[k]; });
    if (bad) { if (bad === "text") rt.focus(); else document.getElementById("ed-" + bad).focus(); return; }
    const first = !f.x.visible;
    applyDraft(f.x);
    f.x.visible = true;
    save(chapters, chapterOut(f.w) ? (first ? "Published. Students can see it now." : "Changes published.") : "Ready. Students see it when chapter " + f.number + " opens.", '[data-do="hide"]', function () { if (first && chapterOut(f.w)) tell("New: " + f.x.title, f.x.id); });
  }

  /* ---------- Dialogs ---------- */
  function chapterDialog(w) {
    const chapters = contentOf(course()), i = w ? chapters.findIndex(function (y) { return y.id === w.id; }) : chapters.length, when = !w ? "now" : !w.visible ? "hidden" : w.from && w.from > todayISO() ? "date" : "now";
    const radio = function (v, label) { return '<div class="choice choice--card"><input type="radio" name="w-when" id="w-' + v + '" value="' + v + '"' + (when === v ? " checked" : "") + '><label for="w-' + v + '">' + label + "</label></div>"; };
    const d = openDialog(w ? "Chapter " + (i + 1) : "Add chapter", '<form class="modal-form" novalidate>' + formField("w-title", "Title", '<input id="w-title" type="text" maxlength="80" required value="' + escapeHTML(w ? w.title : "") + '" aria-describedby="w-title-err">') +
      formField("w-about", 'What it covers <span class="optional">(optional)</span>', '<textarea id="w-about" rows="2" maxlength="300">' + escapeHTML(w && w.about || "") + "</textarea>") +
      "<fieldset><legend>Students can see it</legend>" + radio("now", "Now") + radio("date", "From a date") + radio("hidden", "Not yet") + "</fieldset>" +
      formField("w-from", "Opens on", '<input id="w-from" type="date" min="' + todayISO() + '" value="' + (when === "date" ? w.from : chapterStarts(i) > todayISO() ? chapterStarts(i) : addDays(todayISO(), 7)) + '" aria-describedby="w-from-hint w-from-err">', "Taught from " + formatDate(chapterStarts(i)) + ", in week " + weekOfChapter(course(), i) + " of " + term().name + ".") + dialogActions(w ? "Save" : "Add chapter") + "</form>");
    const from = d.querySelector("#w-from"), pick = function () { return d.querySelector("[name=w-when]:checked").value; };
    function sync() { from.closest(".field").hidden = pick() !== "date"; }
    sync();
    d.querySelector("#w-title").focus();
    d.addEventListener("change", sync);
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const title = d.querySelector("#w-title").value.trim(), v = pick();
      if (!checkFields(d, [["w-title", title ? "" : "Add a title."], ["w-from", v === "date" && !from.value ? "Choose a date." : ""]])) return;
      const list = contentOf(course()), set = { title: title, about: d.querySelector("#w-about").value.trim(), visible: v !== "hidden", from: v === "date" ? from.value : "" }, id = w ? w.id : newId("w"), was = w && chapterOut(w);
      if (w) Object.assign(list.find(function (y) { return y.id === id; }), set); else list.push(Object.assign({ id: id, items: [] }, set));
      open[course().id + id] = true;
      d.close();
      save(list, w ? "Chapter saved." : "Chapter added.", '[data-do="' + (w ? "chapter-menu" : "add-item") + '"][data-chapter="' + id + '"]', function () { if (w && !was && v === "now") tell("Chapter " + (i + 1) + " is open: " + title); });
    });
  }
  function planDialog() {
    const chapters = contentOf(course());
    const d = openDialog("Set opening dates", '<form class="modal-form" novalidate><p>Chapters open by themselves, so you don\'t have to remember.</p><fieldset><legend>Open chapters</legend>' +
      [["weekly", "Each when it's taught in " + term().name], ["early", "Each a week before it's taught"], ["all", "All of them now"]].map(function (o, i) { return '<div class="choice choice--card"><input type="radio" name="p-how" id="p-' + o[0] + '" value="' + o[0] + '"' + (i ? "" : " checked") + '><label for="p-' + o[0] + '">' + o[1] + "</label></div>"; }).join("") +
      '</fieldset><ul class="plan-dates"></ul>' + dialogActions("Set dates") + "</form>");
    function dates() { const how = d.querySelector("[name=p-how]:checked").value; return chapters.map(function (w, i) { return how === "all" ? "" : addDays(chapterStarts(i), how === "early" ? -7 : 0); }); }
    function show() { const list = dates(); d.querySelector(".plan-dates").innerHTML = chapters.map(function (w, i) { return "<li><span>Chapter " + (i + 1) + ": " + escapeHTML(w.title) + "</span><b>" + (!list[i] || list[i] <= todayISO() ? "Open" : formatDate(list[i], { weekday: "short", day: "numeric", month: "short" })) + "</b></li>"; }).join(""); }
    show();
    d.addEventListener("change", show);
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const list = dates(), fresh = contentOf(course());
      fresh.forEach(function (w, i) { w.visible = true; w.from = list[i] && list[i] > todayISO() ? list[i] : ""; });
      d.close();
      save(fresh, "Opening dates set. " + plural(fresh.filter(chapterOut).length, "chapter is", "chapters are") + " open now.", '[data-do="plan"]');
    });
  }
  function pasteDialog() {
    const d = openDialog("Type an outline", '<form class="modal-form" novalidate>' + outlineField("o-text", "") + '<p class="outline-count" role="status"></p>' + dialogActions("Add to the course") + "</form>"), t = d.querySelector("#o-text");
    function list() { return readOutline(t.value); }
    bindOutline(t, function () { d.querySelector(".outline-count").textContent = outlineCount(list()); });
    t.focus();
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const fresh = list();
      if (!checkFields(d, [["o-text", fresh.length ? "" : "Type at least one chapter."]])) return;
      d.close();
      fresh.forEach(function (w) { open[course().id + w.id] = true; });
      save(contentOf(course()).concat(fresh), outlineCount(fresh) + " added.", '[data-do="paste"]');
    });
  }
  function itemDialog(w, type) {
    const d = openDialog("Add to “" + escapeHTML(w.title) + "”", '<form class="modal-form" novalidate><fieldset class="type-cards"><legend>What is it?</legend>' + Object.keys(CONTENT_TYPES).map(function (k, i) {
      const t = CONTENT_TYPES[k];
      return '<div class="choice choice--card"><input type="radio" name="i-type" id="i-' + k + '" value="' + k + '"' + ((type ? k === type : !i) ? " checked" : "") + '><label for="i-' + k + '">' + icon(t.icon) + t.label + "</label></div>";
    }).join("") + "</fieldset>" + formField("i-title", "Title", '<input id="i-title" type="text" maxlength="100" aria-describedby="i-title-err">') +
      formField("i-from", "Start from", '<select id="i-from">' + optionList(Object.keys(TEMPLATES).map(function (k) { return [k, TEMPLATES[k][0]]; }), type === "reading" ? "lesson" : "empty") + "</select>", "A template gives you headings to fill in.") + '<p class="hint">It starts as a draft. For a quiz, go to <a href="quizzes.html?course=' + course().id + '&amp;new=1">Quizzes</a>.</p>' + dialogActions("Start writing") + "</form>");
    d.querySelector("#i-title").focus();
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const title = d.querySelector("#i-title").value.trim();
      if (!checkFields(d, [["i-title", title ? "" : "Add a title."]])) return;
      const chapters = contentOf(course()), x = { id: newId("i"), type: d.querySelector("[name=i-type]:checked").value, title: title, text: TEMPLATES[d.querySelector("#i-from").value][1], url: "", rich: true, visible: false };
      chapters.find(function (y) { return y.id === w.id; }).items.push(x);
      d.close();
      setEntry("content", course().id, chapters);
      openItem(x.id);
      rt.focus();
    });
  }
  function copyOf(x) { const n = Object.assign({}, now(x), { id: newId("i"), visible: false }); delete n.draft; delete n.past; return n; }
  function copyDialog(w, x) {
    const what = x ? now(x).title : w.title, lead = USER.leads.map(findCourse);
    const d = openDialog("Copy “" + escapeHTML(what) + "”", '<form class="modal-form" novalidate>' + formField("k-course", "To course", '<select id="k-course">' + optionList(lead.map(function (c) { return [c.id, c.code + " " + c.title]; }), course().id) + "</select>") +
      (x ? formField("k-chapter", "To chapter", '<select id="k-chapter"></select>') : "") + '<p class="hint">' + (x ? "The copy is a draft, so you can change it first." : "The copy goes after the last chapter and starts hidden. Quizzes aren't copied.") + "</p>" + dialogActions("Copy") + "</form>");
    const c = d.querySelector("#k-course"), wk = d.querySelector("#k-chapter");
    function fill() { if (wk) wk.innerHTML = optionList(contentOf(findCourse(c.value)).map(function (y, i) { return [y.id, "Chapter " + (i + 1) + ": " + y.title]; }), c.value === course().id ? w.id : ""); }
    fill();
    c.addEventListener("change", fill);
    d.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      const to = findCourse(c.value), chapters = contentOf(to), here = to.id === course().id;
      if (x) { const t = chapters.find(function (y) { return y.id === wk.value; }); if (!t) return; t.items.push(copyOf(x)); } else chapters.push({ id: newId("w"), title: w.title, about: w.about || "", visible: false, from: "", items: w.items.map(function (y) { return Object.assign(copyOf(y), { visible: y.visible }); }) });
      d.close();
      undoable(["content"], function () { setEntry("content", to.id, chapters); }, "Copied" + (here ? "." : " to " + to.code + "."), function () { drawOutline(); if (!itemId) drawMain(); });
    });
  }
  function pastDialog(x) {
    const d = openDialog("Earlier versions", '<p>What students saw before. Going back makes a draft, so you can check it first.</p><ul class="past">' + x.past.map(function (p, i) {
      return "<li><div><strong>" + escapeHTML(p.title) + '</strong><span class="hint">Until ' + formatDate(p.at) + ", " + plural(RichText.minutes(p.text, p.rich).words, "word") + '</span></div><button type="button" class="btn btn--sm btn--ghost" data-past="' + i + '">Go back to this</button></li>';
    }).join("") + "</ul>");
    d.addEventListener("click", function (e) {
      const b = e.target.closest("[data-past]");
      if (!b) return;
      const p = x.past[+b.getAttribute("data-past")], chapters = contentOf(course()), f = find(chapters, x.id), old = { type: p.type, title: p.title, text: p.text, url: p.url, rich: p.rich };
      if (f.x.visible) f.x.draft = old; else Object.assign(f.x, old);
      d.close();
      itemId = x.id; address();
      save(chapters, "The earlier version is back as a draft.", '[data-do="publish"]');
    });
  }

  /* ---------- Moving ---------- */
  function moveItem(id, toChapter, before, focus) { /* before: the item it goes in front of, or "" for the end */
    if (id === before) return;
    const chapters = contentOf(course()), f = find(chapters, id), t = chapters.find(function (y) { return y.id === toChapter; });
    const from = JSON.stringify(chapters);
    f.w.items.splice(f.at, 1);
    const at = before ? t.items.findIndex(function (y) { return y.id === before; }) : t.items.length;
    t.items.splice(at, 0, f.x);
    if (JSON.stringify(chapters) === from) return;
    open[course().id + toChapter] = true;
    save(chapters, f.w === t ? "Moved to position " + (at + 1) + "." : "Moved to chapter " + (chapters.indexOf(t) + 1) + ".", focus || '[data-do="open"][data-item="' + id + '"]');
  }
  function moveChapter(id, to) {
    const chapters = contentOf(course()), i = chapters.findIndex(function (y) { return y.id === id; });
    if (to < 0 || to >= chapters.length || to === i) return;
    chapters.splice(to, 0, chapters.splice(i, 1)[0]);
    save(chapters, "Now week " + (to + 1) + ". The timetable uses the new order too.", '[data-do="fold"][data-chapter="' + id + '"]');
  }
  function step(id, by) { /* one place up or down, on into the next week */
    const chapters = contentOf(course()), f = find(chapters, id), wi = f.number - 1, to = f.at + by;
    if (to >= 0 && to < f.w.items.length) moveItem(id, f.w.id, by < 0 ? f.w.items[to].id : f.w.items[to + 1] ? f.w.items[to + 1].id : "");
    else if (chapters[wi + by]) moveItem(id, chapters[wi + by].id, by > 0 && chapters[wi + 1].items[0] ? chapters[wi + 1].items[0].id : "");
  }
  function deleteItem(id) { const chapters = contentOf(course()), f = find(chapters, id); f.w.items.splice(f.at, 1); save(chapters, "“" + (now(f.x).title || "Untitled") + "” deleted.", '[data-do="add-item"][data-chapter="' + f.w.id + '"]'); }
  function setShown(id, on) {
    const chapters = contentOf(course()), f = find(chapters, id);
    if (on) { const p = wrongWith(now(f.x)); if (p.title || p.url || p.text) { openItem(id); publish(); return; } }
    applyDraft(f.x);
    f.x.visible = on;
    save(chapters, on ? "Published." : "Hidden from students. It's a draft again.", document.activeElement && document.activeElement.closest(".st-main") ? '[data-do="publish"]' : '[data-do="item-menu"][data-item="' + id + '"]', function () { if (on && chapterOut(f.w)) tell("New: " + f.x.title, f.x.id); });
  }
  function showChapter(id, on) {
    const chapters = contentOf(course()), w = chapters.find(function (y) { return y.id === id; }), i = chapters.indexOf(w) + 1;
    w.visible = on; w.from = "";
    save(chapters, on ? "Students can now see chapter " + i + "." : "Chapter " + i + " is hidden from students.", '[data-do="chapter-menu"][data-chapter="' + id + '"]', function () { if (on) tell("Chapter " + i + " is open: " + w.title); });
  }
  function deleteChapter(id) {
    const c = course(), chapters = contentOf(c), w = chapters.find(function (y) { return y.id === id; });
    confirmAction({
      title: "Delete this chapter?", body: "“" + w.title + "” and its " + plural(w.items.length, "lesson") + " will be removed, and later chapters move up. Quizzes in it are kept without a chapter.", cancel: "Keep it", action: "Delete chapter",
      onConfirm: function () {
        save(chapters.filter(function (y) { return y !== w; }), "Chapter deleted.", '[data-do="add-chapter"]', function () {
          Quizzes.all().filter(function (q) { return q.course === c.id && q.week === id; }).forEach(function (q) { Quizzes.save(Object.assign(q, { week: "", visible: q.visible && chapterOut(w) })); });
        });
      }
    });
  }

  /* ---------- Clicks and keys ---------- */
  root.addEventListener("click", function (e) {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    const what = b.getAttribute("data-do"), c = course(), wid = b.getAttribute("data-chapter"), id = b.getAttribute("data-item");
    if (what === "fold") { const k = c.id + wid; if (query) return; open[k] = !open[k]; b.setAttribute("aria-expanded", String(open[k])); document.getElementById("body-" + wid).hidden = !open[k]; return; }
    if (what === "fold-all") { const chapters = contentOf(c), any = chapters.some(function (w) { return open[c.id + w.id]; }); chapters.forEach(function (w) { open[c.id + w.id] = !any; }); drawOutline(); return; }
    if (what === "sample-video") { const i = document.getElementById("ed-url"); i.value = "EcHgOK9coz5K4rjSwOkoE7Y7O01201YMIC200RI6lNxnhs"; i.dispatchEvent(new Event("input", { bubbles: true })); i.focus(); return; }
    if (what === "in-order") { const on = b.getAttribute("aria-checked") !== "true"; undoable(["learnRules"], function () { Learning.setRules(c, { inOrder: on }); }, on ? "Chapters now open in order." : "Students can open any open chapter.", function () { const x = root.querySelector('[data-do="in-order"]'); if (x) x.setAttribute("aria-checked", String(Learning.rules(c).inOrder)); }); return; }
    if (what === "preview") { flush(); const f = find(contentOf(c), itemId); openLesson(now(f.x), c.code + ", chapter " + f.number + ". Preview, as students will see it"); return; }
    if (!flush()) return; /* everything below works on saved data */
    const chapters = contentOf(c), w = chapters.find(function (x) { return x.id === wid; }), f = id ? find(chapters, id) : null;
    if (what === "open") openItem(id);
    if (what === "close" || what === "overview") openItem("");
    if (what === "add-chapter") chapterDialog(null);
    if (what === "paste") pasteDialog();
    if (what === "add-item") itemDialog(w, b.getAttribute("data-type"));
    if (what === "edit-chapter") chapterDialog(w);
    if (what === "plan") planDialog();
    if (what === "release-next") showChapter(wid, true);
    if (what === "publish") publish();
    if (what === "hide") setShown(itemId, false);
    if (what === "file-remove") { const g = find(chapters, itemId), gone = (g.x.files || []).find(function (x) { return x.id === b.getAttribute("data-id"); }); g.x.files = (g.x.files || []).filter(function (x) { return x !== gone; }); if (!g.x.files.length) delete g.x.files; save(chapters, gone.name + " removed.", "#ed-files-in"); }
    if (what === "discard") { const g = find(chapters, itemId); delete g.x.draft; save(chapters, "Changes discarded. Students see the same as before.", '[data-do="hide"]'); }
    if (what === "publish-all") {
      const ready = [], not = [];
      chapters.forEach(function (y) { y.items.forEach(function (x) { if (!x.draft) return; const p = wrongWith(now(x)); if (p.title || p.url || p.text) not.push(x); else { applyDraft(x); ready.push(x); } }); });
      if (!ready.length) { openItem(not[0].id); publish(); return; }
      save(chapters, plural(ready.length, "lesson") + " published." + (not.length ? " " + plural(not.length, "other needs", "others need") + " fixing first." : ""));
    }
    if (what === "item-menu") {
      const first = f.number === 1 && f.at === 0, last = f.number === chapters.length && f.at === f.w.items.length - 1;
      popMenu(b, [["pencil", "Open", function () { openItem(id); }], f.x.visible ? ["lock", "Hide from students", function () { setShown(id, false); }] : ["check", "Publish", function () { setShown(id, true); }],
        ["up", "Move up", function () { step(id, -1); }, first], ["down", "Move down", function () { step(id, 1); }, last], ["copy", "Copy to…", function () { copyDialog(f.w, f.x); }],
        f.x.past && f.x.past.length ? ["clock", "Earlier versions", function () { pastDialog(f.x); }] : null, ["trash", "Delete", function () { deleteItem(id); }]]);
    }
    if (what === "chapter-menu") {
      const i = chapters.indexOf(w);
      popMenu(b, [["pencil", "Name and opening date", function () { chapterDialog(w); }], chapterOut(w) ? ["lock", "Hide from students", function () { showChapter(wid, false); }] : ["check", "Show to students now", function () { showChapter(wid, true); }],
        ["up", "Move up", function () { moveChapter(wid, i - 1); }, i === 0], ["down", "Move down", function () { moveChapter(wid, i + 1); }, i === chapters.length - 1], ["copy", "Copy to…", function () { copyDialog(w, null); }], ["trash", "Delete", function () { deleteChapter(wid); }, chapters.length === 1]]);
    }
  });
  root.addEventListener("keydown", function (e) {
    const b = e.target.closest(".ol-item[data-item], .bd-open[data-item], .ol-head [data-do=fold], [data-do=edit-chapter]");
    if (!b || !e.altKey || !/^Arrow(Up|Down)$/.test(e.key) || query) return;
    e.preventDefault();
    if (!flush()) return;
    const by = e.key === "ArrowUp" ? -1 : 1;
    if (b.hasAttribute("data-item")) step(b.getAttribute("data-item"), by);
    else { const id = b.getAttribute("data-chapter"); moveChapter(id, contentOf(course()).findIndex(function (y) { return y.id === id; }) + by); }
  });
  root.addEventListener("input", function (e) {
    const t = e.target;
    if (t.id === "ol-q" || t.id === "bd-q") {
      query = t.value.trim().toLowerCase(); drawOutline();
      const list = root.querySelector(".bd-chapters"); if (list) list.innerHTML = builderList();
      const other = document.getElementById(t.id === "ol-q" ? "bd-q" : "ol-q"); if (other) other.value = t.value;
    }
    if (t.id === "ed-title" || t.id === "ed-url") { document.getElementById(t.id + "-err").textContent = ""; t.setAttribute("aria-invalid", "false"); change(t.id === "ed-title" ? { title: t.value } : { url: t.value }); }
  });
  root.addEventListener("click", function (e) { if (e.target.closest("#ed-free")) setFree(e.target.closest("#ed-free").getAttribute("aria-checked") !== "true"); });
  root.addEventListener("change", function (e) {
    const t = e.target;
    if (t.id === "t-course") { if (!flush()) return; Store.set("teacherCourse", t.value); itemId = ""; query = ""; address(); draw(); document.getElementById("t-course").focus(); }
    if (t.name === "ed-type") change({ type: t.value });
    if (t.id === "ed-files-in") { addFiles(t.files); t.value = ""; }
    if (t.id === "ed-chapter" && flush()) moveItem(itemId, t.value, "", "#ed-chapter");
  });
  root.addEventListener("keydown", function (e) { if (e.target.id === "ed-title" && e.key === "Enter") { e.preventDefault(); rt.focus(); } });
  document.addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && itemId) { e.preventDefault(); if (flush()) saveNote("Saved"); } });

  /* ---------- Drag and drop in the outline ---------- */
  function clearDrop() { root.querySelectorAll(".drop-before, .drop-after, .drop-in").forEach(function (x) { x.classList.remove("drop-before", "drop-after", "drop-in"); }); }
  function target(e) {
    const week = e.target.closest && e.target.closest(".ol-chapter, .bd-chapter");
    if (!week || !dragged) return null;
    function half(el) { const r = el.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; }
    if (dragged.week) return { el: week, week: week.getAttribute("data-chapter"), after: half(week) };
    const li = e.target.closest(".ol-items > li[data-item], .bd-items > li[data-item]");
    return li ? { el: li, week: week.getAttribute("data-chapter"), item: li.getAttribute("data-item"), after: half(li) } : { el: week, week: week.getAttribute("data-chapter"), inside: true };
  }
  root.addEventListener("dragstart", function (e) {
    const li = e.target.closest(".ol-items > li[data-item], .bd-items > li[data-item]"), head = e.target.closest(".ol-head, .bd-chapter-head");
    if (!li && !head) return;
    if (!flush()) { e.preventDefault(); return; }
    dragged = li ? { item: li.getAttribute("data-item") } : { week: head.parentNode.getAttribute("data-chapter") };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "");
    (li || head.parentNode).classList.add("is-dragged");
  });
  root.addEventListener("dragover", function (e) {
    const t = target(e);
    if (!t) return;
    e.preventDefault();
    clearDrop();
    t.el.classList.add(t.inside ? "drop-in" : t.after ? "drop-after" : "drop-before");
  });
  root.addEventListener("drop", function (e) {
    const t = target(e), d = dragged;
    if (!t) return;
    e.preventDefault();
    clearDrop();
    if (d.week) {
      const list = contentOf(course()).map(function (w) { return w.id; }), from = list.indexOf(d.week);
      let to = list.indexOf(t.week) + (t.after ? 1 : 0);
      if (to > from) to--;
      moveChapter(d.week, to);
    } else {
      const items = contentOf(course()).find(function (w) { return w.id === t.week; }).items, i = items.findIndex(function (x) { return x.id === t.item; }), nextOne = items[i + 1];
      moveItem(d.item, t.week, t.inside ? "" : t.after ? (nextOne && nextOne.id === d.item ? (items[i + 2] || {}).id || "" : nextOne ? nextOne.id : "") : t.item);
    }
  });
  root.addEventListener("dragend", function () { dragged = null; clearDrop(); root.querySelectorAll(".is-dragged").forEach(function (x) { x.classList.remove("is-dragged"); }); });

  /* ---------- Leaving and coming back ---------- */
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () { if (document.hidden) flush(); });
  window.addEventListener("beforeunload", function (e) { if (!flush()) e.preventDefault(); });
  window.addEventListener("popstate", function () {
    flush();
    const p = new URLSearchParams(location.search), c = p.get("course");
    if (USER.leads.indexOf(c) !== -1) Store.set("teacherCourse", c);
    itemId = p.get("item") || "";
    draw();
  });

  /* ---------- Page ---------- */
  function html() {
    const c = course(), chapters = contentOf(c);
    if (!Object.keys(open).some(function (k) { return k.indexOf(c.id) === 0; })) { const f = find(chapters, itemId), w = f ? f.w : chapters[0]; if (w) open[c.id + w.id] = true; }
    if (itemId && !find(chapters, itemId)) itemId = "";
    return courseBar("content") +
      '<div class="studio"><section class="panel outline" aria-labelledby="ol-title"><div class="ol-top"><h2 id="ol-title"><button type="button" data-do="overview" title="Back to the curriculum">Curriculum</button></h2><button type="button" class="icon-btn" data-do="fold-all" title="Open or close all chapters" aria-label="Open or close all chapters">' + icon("sort") + "</button></div>" +
      '<label class="visually-hidden" for="ol-q">Find in this course</label><input id="ol-q" type="search" placeholder="Find in this course" autocomplete="off"><p class="hint" id="ol-count" role="status"></p><ol class="ol-chapters"></ol><button type="button" class="btn btn--sm btn--ghost btn--block" data-do="add-chapter">' + icon("plus") + 'Add chapter</button><button type="button" class="btn btn--sm btn--quiet btn--block" data-do="paste">Type several at once</button></section><div class="st-main"></div></div>';
  }
  courseFromAddress();
  if (!params.get("course") && itemId) { const c = USER.leads.find(function (id) { return find(contentOf(findCourse(id)), itemId); }); if (c) Store.set("teacherCourse", c); }
  Media.tidy();
  const draw = startDashboard({ content: { html: html, after: function () { drawOutline(); drawMain(); } } });
});
