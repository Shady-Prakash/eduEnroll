/* eduEnroll – course reviews (js/reviews.js)
   Used by the course page (website and dashboard) and the course player's Reviews tab.
   Students in a course give it 1 to 5 stars and a few words, and can change or delete that later.
   The course's teacher can answer each review. Names show as first name and initial.
   Uses Reviews and starsHTML() from model.js. */
"use strict";

const ReviewsUI = {
  shortName: function (name) { const p = String(name).trim().split(/\s+/); return p[0] + (p[1] ? " " + p[1][0] + "." : ""); },
  when: function (at) { return formatDate(isoOf(new Date(at)), { day: "numeric", month: "short", year: "numeric" }); },

  /* opts: { me: "student" | "teacher" | "" } */
  html: function (c, opts) {
    opts = opts || {};
    const s = Reviews.summary(c.id), list = Reviews.of(c.id), mine = opts.me === "student" ? Reviews.mine(c.id) : null;
    const top = s.count ? '<div class="rv-summary"><div class="rv-score"><b>' + s.average.toFixed(1) + "</b>" + starsHTML(s.average, "Rated " + s.average.toFixed(1) + " out of 5") + "<span>" + plural(s.count, "rating") + "</span></div>" +
      '<ul class="rv-bars" aria-label="Ratings by stars">' + s.bars.map(function (n, i) {
        const pct = Math.round(n / s.count * 100);
        return '<li><span>' + (5 - i) + ' star</span><span class="rv-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span><span class="num">' + pct + "%</span></li>";
      }).join("") + "</ul></div>" : '<p class="text-muted">No reviews yet.' + (opts.me === "student" && Reviews.canWrite(c.id) ? " Be the first to say what you think." : "") + "</p>";
    const form = opts.me === "student" && Reviews.canWrite(c.id) && !mine ? this.form(c, null) : "";
    return '<div class="rv" data-reviews="' + c.id + '">' + top + form + (list.length ? '<ul class="rv-list">' + list.map(function (r) { return ReviewsUI.card(c, r, opts); }).join("") + "</ul>" : "") + "</div>";
  },
  card: function (c, r, opts) {
    const own = opts.me === "student" && r.by === accountOf("student").email, teach = opts.me === "teacher";
    return '<li class="rv-card' + (own ? " is-mine" : "") + '" data-review="' + r.id + '"><div class="rv-who"><span class="avatar" aria-hidden="true">' + escapeHTML(initials(r.name)) + "</span><div><b>" + escapeHTML(this.shortName(r.name)) + (own ? ' <span class="badge">You</span>' : "") + "</b>" +
      '<span class="rv-meta">' + starsHTML(r.stars) + '<span class="hint">' + this.when(r.at) + (r.edited ? ", edited" : "") + "</span></span></div></div>" +
      (r.text ? "<p>" + escapeHTML(r.text) + "</p>" : "") +
      (r.reply ? '<div class="rv-reply"><b>' + escapeHTML(r.reply.name) + ' <span class="hint">replied, ' + this.when(r.reply.at) + "</span></b><p>" + escapeHTML(r.reply.text) + "</p></div>" : "") +
      (own ? '<div class="rv-do"><button type="button" class="btn btn--sm btn--ghost" data-rv="edit">' + icon("pencil") + 'Edit your review</button><button type="button" class="btn btn--sm btn--quiet" data-rv="delete">Delete</button></div>' : "") +
      (teach ? '<div class="rv-do"><button type="button" class="btn btn--sm btn--ghost" data-rv="reply">' + icon("chat") + (r.reply ? "Edit reply" : "Reply") + '<span class="visually-hidden"> to ' + escapeHTML(this.shortName(r.name)) + "</span></button></div>" : "") + "</li>";
  },
  form: function (c, r) {
    const stars = r ? r.stars : 0;
    return '<form class="rv-form" novalidate><h3>' + (r ? "Edit your review" : "Rate this course") + '</h3><fieldset class="rv-stars" aria-describedby="rv-stars-err"><legend>Your rating</legend><div class="rv-star-row">' + [1, 2, 3, 4, 5].map(function (n) {
      return '<input type="radio" name="rv-stars" id="rv-s' + n + '" value="' + n + '"' + (n === stars ? " checked" : "") + '><label for="rv-s' + n + '" title="' + n + (n === 1 ? " star" : " stars") + '"><span class="visually-hidden">' + n + (n === 1 ? " star" : " stars") + "</span></label>";
    }).join("") + '</div><span class="rv-star-word hint" aria-hidden="true">' + (stars ? this.WORDS[stars] : "Choose 1 to 5 stars") + '</span></fieldset><span class="field-error" id="rv-stars-err"></span>' +
      '<div class="field"><label for="rv-text">What did you think? <span class="optional">(optional)</span></label><textarea id="rv-text" rows="3" maxlength="600" placeholder="What helped you most? What could be better?">' + escapeHTML(r ? r.text : "") + "</textarea></div>" +
      '<div class="rv-form-do">' + (r ? '<button type="button" class="btn btn--quiet" data-rv="cancel">Cancel</button>' : "") + '<button class="btn" type="submit">' + (r ? "Save review" : "Post review") + "</button></div></form>";
  },
  WORDS: ["", "Not for me", "Could be better", "OK", "Good", "Excellent"],

  /* Wires up the box inside root. after() redraws anything else that shows the rating */
  bind: function (root, c, opts, after) {
    opts = opts || {};
    function draw() { const box = root.querySelector('[data-reviews="' + c.id + '"]'); if (box) box.outerHTML = ReviewsUI.html(c, opts); if (after) after(); }
    root.addEventListener("change", function (e) {
      if (e.target.name !== "rv-stars") return;
      const f = e.target.closest(".rv-form");
      f.querySelector(".rv-star-word").textContent = ReviewsUI.WORDS[+e.target.value];
      f.querySelector("#rv-stars-err").textContent = "";
    });
    root.addEventListener("submit", function (e) {
      const f = e.target.closest(".rv-form");
      if (!f || !root.contains(f) || !f.closest('[data-reviews="' + c.id + '"]')) return;
      e.preventDefault();
      const pick = f.querySelector("[name=rv-stars]:checked");
      if (!pick) { f.querySelector("#rv-stars-err").textContent = "Choose how many stars to give."; f.querySelector("#rv-s1").focus(); return; }
      const had = !!Reviews.mine(c.id);
      Reviews.put(c.id, +pick.value, f.querySelector("#rv-text").value.trim());
      tellTeacher(c.id, { key: "review-" + c.id, icon: "star", title: "New review for " + c.code + ": " + pick.value + " stars", text: ReviewsUI.shortName(accountOf("student").name) + (had ? " changed their review." : " reviewed your course."), href: "course.html?id=" + c.id + "#reviews" });
      draw();
      toast(had ? "Review saved." : "Thanks. Your review is posted.", "success");
      const mine = root.querySelector(".rv-card.is-mine [data-rv=edit]"); if (mine) mine.focus();
    });
    root.addEventListener("click", function (e) {
      const b = e.target.closest("[data-rv]");
      if (!b || !b.closest('[data-reviews="' + c.id + '"]')) return;
      const what = b.getAttribute("data-rv"), card = b.closest(".rv-card"), r = card && Reviews.of(c.id).find(function (x) { return x.id === card.getAttribute("data-review"); });
      if (what === "edit") { card.outerHTML = '<li class="rv-card is-mine">' + ReviewsUI.form(c, r) + "</li>"; const s = root.querySelector('.rv-form [name=rv-stars]:checked') || root.querySelector("#rv-s1"); s.focus(); }
      if (what === "cancel") draw();
      if (what === "delete") {
        const old = Store.get("reviews", {});
        Reviews.remove(c.id, r.id); draw();
        toast("Review deleted.", "", { label: "Undo", run: function () { Store.set("reviews", old); draw(); } });
      }
      if (what === "reply") {
        const d = openDialog("Reply to " + escapeHTML(ReviewsUI.shortName(r.name)), '<form class="modal-form" novalidate><blockquote class="rv-quote">' + starsHTML(r.stars) + (r.text ? "<p>" + escapeHTML(r.text) + "</p>" : "") + "</blockquote>" +
          formField("rv-reply", "Your reply", '<textarea id="rv-reply" rows="4" maxlength="600">' + escapeHTML(r.reply ? r.reply.text : "") + "</textarea>", "Everyone who reads the reviews sees it. Leave it empty to remove your reply.") + dialogActions("Post reply") + "</form>");
        d.querySelector("#rv-reply").focus();
        d.querySelector("form").addEventListener("submit", function (ev) {
          ev.preventDefault();
          const text = d.querySelector("#rv-reply").value.trim();
          Reviews.reply(c.id, r.id, text);
          if (text) Activity.tell("student", { key: "reply-" + r.id, icon: "chat", title: "Your teacher replied to your review", text: c.code + " " + c.title, href: "course.html?id=" + c.id + "#reviews" });
          d.close(); draw();
          toast(text ? "Reply posted." : "Reply removed.", "success");
        });
      }
    });
  }
};
