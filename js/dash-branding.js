/* eduEnroll – Admin: Branding (branding.html). A form on one side and a live preview on the other.
   The preview uses the real components. The colours come from Brand.tokens() in js/brand.js. */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  if (!USER) return;
  const root = document.getElementById("dash-root");
  const LOOKS = [
    ["Evergreen", {}],
    ["Harbour", { brand: "#1d4f91", accent: "#ffd166", teacher: "#0b6c7d", admin: "#8a3b12", font: "source", corners: "rounded" }],
    ["Sandstone", { brand: "#7b2d26", accent: "#f3d9a4", teacher: "#35587a", admin: "#5d5a1e", font: "lora", corners: "square" }],
    ["Jacaranda", { brand: "#5b3f9e", accent: "#ffc9de", teacher: "#0b6c7d", admin: "#a0410d", font: "nunito", corners: "soft" }],
    ["Slate", { brand: "#37474f", accent: "#9be7ff", teacher: "#2450c4", admin: "#a94a08", font: "system", corners: "square" }]
  ];
  const LOOK_KEYS = ["brand", "accent", "teacher", "admin", "font", "corners"];
  const COLOURS = [["brand", "Main colour", "Buttons, links and selected items on the website and in every portal."], ["accent", "Highlight colour", "Small highlights such as new-item dots. Text on it is dark."]];
  const SCALE = [["display", "Banner"], ["h1", "Page title"], ["h2", "Section title"], ["xl", "Panel title"], ["lg", "Card title"], ["md", "Body text"], ["sm", "Hints and notes"], ["xs", "Badges"]];
  const SWATCHES = [["primary", "Main"], ["primary-dark", "Main, dark"], ["primary-tint", "Main, light"], ["mark", "Highlight"], ["ink", "Text"], ["muted", "Quiet text"], ["line", "Lines"], ["wash", "Background"], ["success", "Done"], ["warn", "Warning"], ["danger", "Error"]];
  let v = Brand.get(), typed = {}, show = "site";

  /* ---------- Form ---------- */
  function text(name, attrs) { return '<input id="br-' + name + '" data-name="' + name + '" value="' + escapeHTML(v[name]) + '" aria-describedby="br-' + name + '-err" ' + attrs + ">"; }
  function radios(name, label, list) {
    return '<fieldset class="br-set br-set--' + name + '"><legend>' + label + "</legend>" + list.map(function (o) {
      return '<div class="choice choice--card"><input type="radio" name="' + name + '" id="br-' + name + "-" + o[0] + '" value="' + o[0] + '"' + (v[name] === o[0] ? " checked" : "") + '><label for="br-' + name + "-" + o[0] + '">' + o[1] + "</label></div>";
    }).join("") + "</fieldset>";
  }
  function colourField(c) {
    return '<div class="field"><label for="br-' + c[0] + '">' + c[1] + '</label><div class="br-colour"><input type="color" data-pick="' + c[0] + '" value="' + v[c[0]] + '" aria-label="' + c[1] + ', colour picker">' +
      '<input type="text" id="br-' + c[0] + '" data-hex="' + c[0] + '" value="' + v[c[0]] + '" maxlength="7" spellcheck="false" autocomplete="off" aria-describedby="br-' + c[0] + "-note br-" + c[0] + '-err"></div>' +
      (c[2] ? '<span class="hint">' + c[2] + "</span>" : "") + '<span class="br-note" id="br-' + c[0] + '-note"></span><span class="field-error" id="br-' + c[0] + '-err"></span></div>';
  }
  function html() {
    return '<form id="branding" class="builder" novalidate><div>' +
      panel("br-1", "Start from a look", '<div class="br-looks">' + LOOKS.map(function (l, i) {
        const b = Object.assign({}, BRAND_DEFAULT, l[1]);
        return '<button type="button" data-look="' + i + '"><span aria-hidden="true">' + ["brand", "accent"].map(function (k) { return '<i style="background:' + b[k] + '"></i>'; }).join("") + "</span>" + l[0] + "</button>";
      }).join("") + '</div><p class="hint">A look sets the colours, font and corners. Your name and logo stay.</p>') +
      panel("br-2", "Name and logo", '<div class="form-pair">' + formField("br-name", "School name", text("name", 'type="text" maxlength="30" autocomplete="off"')) + formField("br-tagline", "Line under the name", text("tagline", 'type="text" maxlength="40" autocomplete="off"')) + "</div>" +
        formField("br-email", "Support email", text("email", 'type="email" maxlength="60" autocomplete="off"')) +
        radios("logo", "Logo", [["symbol", "Symbol"], ["initials", "Initials"], ["image", "My image"]]) +
        '<div class="field br-file" id="br-file"><label for="br-image">Logo image</label><input type="file" id="br-image" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-describedby="br-image-hint br-image-err"><span class="hint" id="br-image-hint">A square picture works best. PNG, JPG, WebP or SVG, up to 5 MB.</span><span class="field-error" id="br-image-err"></span></div>') +
      panel("br-3", "Colours", '<div class="form-pair">' + COLOURS.map(colourField).join("") + '</div><p class="hint">Green for done, amber for warnings and red for errors never change, so their meaning stays clear.</p>') +
      panel("br-4", "Text and shape", radios("font", "Font", Object.keys(BRAND_FONTS).map(function (k) {
        const f = BRAND_FONTS[k];
        return [k, '<b style="font-family:' + (f.head ? "'" + f.head + "', " : "") + 'system-ui, sans-serif">' + f.name + "</b><small>" + f.about + "</small>"];
      })) + radios("size", "Text size", Object.keys(BRAND_SIZES).map(function (k) { return [k, BRAND_SIZES[k][0]]; })) + radios("corners", "Corners", Object.keys(BRAND_CORNERS).map(function (k) { return [k, BRAND_CORNERS[k][0]]; }))) +
      '</div><aside class="b-side" aria-label="Preview and save"><div class="segmented br-tabs" role="group" aria-label="Preview">' +
      [["site", "Website"], ["student", "Student"], ["teacher", "Teacher"], ["admin", "Admin"]].map(function (x) { return '<button type="button" data-show="' + x[0] + '" aria-pressed="' + (x[0] === show) + '">' + x[1] + "</button>"; }).join("") +
      '</div><div class="br-preview" inert></div><div class="panel"><p class="br-state" role="status"></p><div class="b-actions"><button type="submit" class="btn btn--block">Save branding</button><button type="button" class="btn btn--block btn--ghost" data-do="discard">Discard changes</button>' +
      '<button type="button" class="btn btn--block btn--quiet" data-do="reset">Back to the original look</button></div></div></aside></form>' +
      panel("br-5", "Style guide", '<p class="text-muted">Every page is built from these, so a change above reaches all of them.</p><div class="br-guide"></div>', '<button type="button" class="btn btn--sm btn--ghost" data-do="copy">' + icon("copy") + "Copy settings</button>");
  }

  /* ---------- Preview ---------- */
  function sample() {
    const c = listedCourses()[0];
    if (show === "site") return '<div class="br-top"><span class="brand">' + Brand.lockup(v.tagline, v) + '</span></div><div class="hero"><p class="br-h1">Find a course that fits your week</p><p>Compare courses and register in one go.</p><span class="btn btn--accent">Browse courses</span></div>' +
      '<div class="br-body"><div class="br-row"><span class="btn btn--sm">Register</span><span class="btn btn--sm btn--ghost">Details</span><a href="#main">A text link</a></div>' + (c ? courseCard(Object.assign({}, c, { preview: true })) : "") + "</div>";
    const links = NAV[show].slice(0, 4), what = { student: ["Next up", "Incident response plan", "Due in 9 days", "Open"], teacher: ["To mark", "3 pieces of work", "Oldest from Monday", "Start marking"], admin: ["Requests", "2 registrations to check", "Both are ready", "Review"] }[show];
    return '<div class="br-portal role-' + show + '"><div class="dash-side"><span class="brand">' + Brand.lockup("Dashboard", v) + '</span><ul class="dash-nav">' + links.map(function (l, i) { return "<li><a" + (i ? "" : ' aria-current="page"') + ">" + icon(l.icon) + l.label + "</a></li>"; }).join("") + "</ul></div>" +
      '<div class="br-body"><p class="br-h2">' + links[0].label + '</p><div class="next-up"><div><span>' + what[0] + "</span><p><strong>" + what[1] + "</strong><br>" + what[2] + '</p></div><span class="btn btn--accent btn--sm">' + what[3] + "</span></div>" +
      '<div class="br-row">' + badge("Enrolled", "success") + badge("Due soon", "accent") + badge("Late", "danger") + badge("Week 4") + "</div></div></div>";
  }
  function dress(el, t) {
    Object.keys(t).forEach(function (n) { el.style.setProperty(n, t[n]); });
    el.style.zoom = BRAND_SIZES[v.size][1] / BRAND_SIZES[Brand.get().size][1];
  }
  function live() {
    const t = Brand.tokens(v), use = Brand.safe(v), box = root.querySelector(".br-preview"), guide = root.querySelector(".br-guide");
    Brand.loadFont(v.font);
    dress(box, t);
    dress(guide, t);
    box.innerHTML = sample();
    guide.innerHTML = '<div><h3>Text sizes</h3><ul class="br-type">' + SCALE.map(function (s, i) { return '<li><span style="font-size:var(--text-' + s[0] + ")" + (i < 5 ? ";font-family:var(--font-head);font-weight:var(--weight-bold)" : "") + '">' + s[1] + "</span><code>--text-" + s[0] + "</code></li>"; }).join("") + "</ul></div>" +
      '<div><h3>Colours</h3><ul class="br-swatches">' + SWATCHES.map(function (s) { return '<li><i style="background:var(--' + s[0] + ')"></i><span>' + s[1] + "<code>--" + s[0] + "</code></span></li>"; }).join("") + "</ul></div>";
    COLOURS.forEach(function (c) {
      const k = c[0], moved = use[k] !== v[k], note = document.getElementById("br-" + k + "-note");
      note.className = "br-note" + (moved ? " is-moved" : "");
      note.innerHTML = moved ? '<i style="background:' + use[k] + '"></i>Used as ' + use[k] + ", so text on it is easy to read." : icon("check") + "Easy to read";
    });
    document.getElementById("br-file").hidden = root.querySelector("#br-logo-image").checked === false;
    root.querySelectorAll("[data-look]").forEach(function (b) {
      const l = Object.assign({}, BRAND_DEFAULT, LOOKS[+b.getAttribute("data-look")][1]);
      b.setAttribute("aria-pressed", String(LOOK_KEYS.every(function (k) { return l[k] === v[k]; })));
    });
    root.querySelector(".br-state").textContent = changed() ? "You have changes that aren't saved." : "This is the look everyone sees now.";
    root.querySelector('[data-do="discard"]').hidden = !changed();
    root.querySelector('[data-do="reset"]').hidden = same(Brand.get(), Brand.clean(null));
  }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function changed() { return !same(v, Brand.get()) || Object.keys(typed).length > 0; }
  function redraw() { v = Brand.get(); typed = {}; draw(); }
  function afterSave() { Brand.refresh(); redraw(); }

  /* ---------- Changes ---------- */
  function hexOf(s) { /* "0b5d4a", "#0B5D4A" and "#abc" are all fine */
    s = s.trim().replace(/^#?/, "#").toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(s)) s = "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return /^#[0-9a-f]{6}$/.test(s) ? s : "";
  }
  function problem(id, message) {
    document.getElementById("br-" + id + "-err").textContent = message;
    document.getElementById("br-" + id).setAttribute("aria-invalid", String(!!message));
  }
  root.addEventListener("input", function (e) {
    const t = e.target, pick = t.getAttribute("data-pick"), hex = t.getAttribute("data-hex"), name = t.getAttribute("data-name");
    if (name) { v[name] = t.value; problem(name, ""); }
    else if (pick) { v[pick] = t.value; delete typed[pick]; document.getElementById("br-" + pick).value = t.value; problem(pick, ""); }
    else if (hex) {
      const c = hexOf(t.value);
      if (c) { v[hex] = c; delete typed[hex]; root.querySelector('[data-pick="' + hex + '"]').value = c; problem(hex, ""); } else typed[hex] = true;
    } else if (t.type === "radio") { if (t.name !== "logo" || t.value !== "image" || v.image) v[t.name] = t.value; }
    else return;
    live();
  });
  root.addEventListener("focusout", function (e) {
    const k = e.target.getAttribute && e.target.getAttribute("data-hex");
    if (k && typed[k]) problem(k, "Use a colour code like #0b5d4a.");
  });
  /* A logo is made small before it's kept, because the browser has limited room */
  root.addEventListener("change", function (e) {
    const file = e.target.id === "br-image" && e.target.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type) || file.size > 5e6) { problem("image", "Choose a PNG, JPG, WebP or SVG picture of up to 5 MB."); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      const c = document.createElement("canvas"), w = img.naturalWidth || 160, h = img.naturalHeight || 160, k = 160 / Math.max(w, h);
      c.width = c.height = 160;
      c.getContext("2d").drawImage(img, (160 - w * k) / 2, (160 - h * k) / 2, w * k, h * k);
      URL.revokeObjectURL(url);
      v.image = c.toDataURL("image/png");
      v.logo = "image";
      root.querySelector("#br-logo-image").checked = true;
      problem("image", "");
      live();
    };
    img.onerror = function () { URL.revokeObjectURL(url); problem("image", "This picture can't be opened. Try another one."); };
    img.src = url;
  });
  root.addEventListener("submit", function (e) {
    e.preventDefault();
    const bad = [["br-name", v.name.trim().length < 2 ? "Enter a name of at least 2 letters." : ""], ["br-email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()) ? "" : "Enter an email address, like help@school.edu."],
      ["br-image", root.querySelector("#br-logo-image").checked && !v.image ? "Choose a picture, or pick another kind of logo." : ""]].concat(COLOURS.map(function (c) { return ["br-" + c[0], typed[c[0]] ? "Use a colour code like #0b5d4a." : ""]; }));
    if (!checkFields(root, bad)) return;
    if (!changed()) { toast("There's nothing new to save."); return; }
    undoable(["brand"], function () { Store.set("brand", Brand.clean(v)); }, "Branding saved. The website and all portals use it now.", afterSave);
    if (!same(Store.get("brand", null), Brand.get())) toast("The browser didn't keep this. Its storage may be full or turned off.", "error");
  });
  root.addEventListener("click", function (e) {
    const b = e.target.closest("[data-look], [data-show], [data-do]");
    if (!b) return;
    const what = b.getAttribute("data-do");
    if (b.hasAttribute("data-look")) {
      const look = Object.assign({}, BRAND_DEFAULT, LOOKS[+b.getAttribute("data-look")][1]);
      LOOK_KEYS.forEach(function (k) { v[k] = look[k]; });
      typed = {};
      COLOURS.forEach(function (c) { root.querySelector('[data-pick="' + c[0] + '"]').value = document.getElementById("br-" + c[0]).value = v[c[0]]; problem(c[0], ""); });
      ["font", "corners"].forEach(function (k) { document.getElementById("br-" + k + "-" + v[k]).checked = true; });
      live();
    }
    if (b.hasAttribute("data-show")) {
      show = b.getAttribute("data-show");
      root.querySelectorAll("[data-show]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      live();
    }
    if (what === "discard") { redraw(); document.getElementById("main").focus({ preventScroll: true }); toast("Changes discarded."); }
    if (what === "reset") undoable(["brand"], function () { Store.remove("brand"); }, "The original look is back.", function () { afterSave(); document.getElementById("main").focus({ preventScroll: true }); });
    if (what === "copy") {
      const code = "const BRAND_DEFAULT = " + JSON.stringify(Brand.clean(v), null, 2) + ";";
      const show = function () { openDialog("Copy settings", '<p>Put this in js/brand.js, in place of BRAND_DEFAULT.</p><textarea rows="14" readonly aria-label="Settings">' + escapeHTML(code) + "</textarea>"); };
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(function () { toast("Copied. Paste it over BRAND_DEFAULT in js/brand.js to give a whole website this look.", "success"); }, show); else show();
    }
  });
  window.addEventListener("beforeunload", function (e) { if (changed()) e.preventDefault(); });
  const draw = startDashboard({ branding: { html: html, after: live } });
  /* Each font is shown in its own letters */
  Object.keys(BRAND_FONTS).forEach(Brand.loadFont);
});
