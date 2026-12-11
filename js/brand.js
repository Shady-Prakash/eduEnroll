/* eduEnroll – the brand component: one school's name, logo, colours, font and corners.
   Loaded in the <head> WITHOUT defer, so a page is never drawn in the wrong colours.

   A school chooses four colours. Every other shade is worked out from them here, and a colour
   that would make text hard to read is darkened or lightened first.

   In HTML, mark the places that belong to the school and they are filled in:
     <a class="brand">            logo, name and tagline
     <span data-brand="name">     the name
     <a data-brand="email">       the support address
   In JavaScript: Brand.get(), Brand.lockup("Dashboard"), Brand.title("Courses")

   To give a whole website another brand, replace BRAND_DEFAULT below (Admin, Branding,
   "Copy settings" gives you the text). An admin's own choice is saved in this browser. */
"use strict";

/* Start of every saved name. A hosted version with many schools needs one per school here. */
const DATA_PREFIX = "ee_";

const BRAND_DEFAULT = {
  name: "eduEnroll",
  tagline: "Online Course Registration",
  email: "hello@eduenroll.example",
  logo: "symbol", /* symbol, initials or image */
  image: "",
  brand: "#0b5d4a",
  accent: "#dcf25c",
  teacher: "#2450c4",
  admin: "#a94a08",
  font: "schibsted",
  corners: "rounded",
  size: "standard"
};

/* head and body: font names. load: what to ask Google Fonts for ("" = nothing to download) */
const BRAND_FONTS = {
  schibsted: { name: "Schibsted Grotesk", about: "Modern and clear", head: "Schibsted Grotesk", body: "Schibsted Grotesk", load: "" },
  atkinson: { name: "Atkinson Hyperlegible", about: "Made for low vision", head: "Atkinson Hyperlegible", body: "Atkinson Hyperlegible", load: "family=Atkinson+Hyperlegible:wght@400;700" },
  nunito: { name: "Nunito Sans", about: "Rounded and friendly", head: "Nunito Sans", body: "Nunito Sans", load: "family=Nunito+Sans:wght@400;500;600;700" },
  source: { name: "Source Sans 3", about: "Neutral and compact", head: "Source Sans 3", body: "Source Sans 3", load: "family=Source+Sans+3:wght@400;500;600;700" },
  lora: { name: "Lora with Source Sans 3", about: "Traditional headings", head: "Lora", body: "Source Sans 3", load: "family=Lora:wght@600;700&family=Source+Sans+3:wght@400;500;600;700" },
  system: { name: "Device font", about: "Fastest, nothing to download", head: "", body: "", load: "" }
};
const BRAND_CORNERS = { square: ["Square", "2px", "3px", "4px"], rounded: ["Rounded", "6px", "10px", "14px"], soft: ["Soft", "12px", "16px", "22px"] };
const BRAND_SIZES = { standard: ["Standard", 1], large: ["Larger", 1.125] };

/* ---------- Colour maths. OKLCH keeps lightness the same when the hue changes,
   so text on a new colour reads as well as it did on the old one. ---------- */
const Colour = {
  rgb: function (hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); },
  linear: function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); },
  luminance: function (hex) { const c = this.rgb(hex).map(this.linear); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; },
  contrast: function (a, b) { const x = this.luminance(a), y = this.luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); },
  /* hex -> { l: lightness 0-1, c: strength, h: hue in radians } */
  parts: function (hex) {
    const v = this.rgb(hex).map(this.linear), root = Math.cbrt;
    const l = root(0.4122214708 * v[0] + 0.5363325363 * v[1] + 0.0514459929 * v[2]), m = root(0.2119034982 * v[0] + 0.6806995451 * v[1] + 0.1073969566 * v[2]), s = root(0.0883024619 * v[0] + 0.2817188376 * v[1] + 0.6299787005 * v[2]);
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, b), h: Math.atan2(b, a) };
  },
  /* The other way. A colour the screen can't show is made less strong until it can. */
  hex: function (l, c, h) {
    let out;
    for (let i = 0; i < 40; i++, c *= 0.93) {
      const a = c * Math.cos(h), b = c * Math.sin(h);
      const x = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3), y = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3), z = Math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3);
      out = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
      if (out.every(function (v) { return v > -0.001 && v < 1.001; })) break;
    }
    return "#" + out.map(function (v) {
      v = Math.min(1, Math.max(0, v));
      return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)).toString(16).padStart(2, "0");
    }).join("");
  },
  /* Change only the lightness, step by step, until the contrast with "other" is enough */
  until: function (hex, other, ratio, step) {
    const p = this.parts(hex);
    while (this.contrast(hex, other) < ratio && (step < 0 ? p.l > 0.02 : p.l < 0.995)) { p.l += step; hex = this.hex(p.l, p.c, p.h); }
    return hex;
  }
};

const Brand = (function () {
  const root = document.documentElement, style = getComputedStyle(root);
  /* The stylesheet's own values: the starting point for every shade */
  const NEUTRAL = ["ink", "ink-soft", "muted", "on-dark-soft", "wash", "fill", "fill-mid", "fill-strong", "line", "field-line"];
  const SHADES = ["primary-dark", "primary-mid", "primary-line", "primary-soft", "primary-tint"];
  const ROLES = ["role-teacher", "role-teacher-deep", "role-admin", "role-admin-deep"];
  const base = {};
  NEUTRAL.concat(SHADES, ROLES, ["primary", "mark", "mark-dark", "mark-tint", "role-student", "role-student-deep", "shade", "font", "radius-sm", "radius", "radius-lg"]).forEach(function (n) { base[n] = style.getPropertyValue("--" + n).trim(); });
  const FALLBACK = '"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif';

  /* Keep only values this file understands, whatever was saved */
  function clean(x) {
    const b = Object.assign({}, BRAND_DEFAULT);
    if (!x || typeof x !== "object") return b;
    ["name", "tagline", "email"].forEach(function (k) { if (typeof x[k] === "string") b[k] = x[k].trim().slice(0, k === "name" ? 30 : 60) || (k === "name" ? b.name : ""); });
    ["brand", "accent", "teacher", "admin"].forEach(function (k) { if (/^#[0-9a-f]{6}$/i.test(x[k])) b[k] = x[k].toLowerCase(); });
    if (BRAND_FONTS[x.font]) b.font = x.font;
    if (BRAND_CORNERS[x.corners]) b.corners = x.corners;
    if (BRAND_SIZES[x.size]) b.size = x.size;
    if (/^data:image\/(png|jpeg|webp|svg\+xml)[;,]/.test(x.image)) b.image = x.image;
    if (["symbol", "initials"].indexOf(x.logo) !== -1 || (x.logo === "image" && b.image)) b.logo = x.logo;
    return b;
  }
  function saved() { try { return JSON.parse(localStorage.getItem(DATA_PREFIX + "brand")); } catch (e) { return null; } }
  let now = clean(saved());

  /* The colours as they will be used: dark enough for white text, or light enough for dark text */
  function safe(b) {
    function dark(hex) { return Colour.until(hex, "#ffffff", 5.6, -0.01); }
    return { brand: dark(b.brand), teacher: dark(b.teacher), admin: dark(b.admin), accent: Colour.until(b.accent, base.ink, 7, 0.01) };
  }
  /* Every token for a brand, as { "--primary": "#...", ... } */
  function tokens(b) {
    const t = {}, use = safe(b);
    Object.keys(base).forEach(function (n) { t[n] = base[n]; });
    /* The old shade's lightness with the new hue. Greys get less of it, so a red brand has no pink pages */
    function like(name, from, p) {
      const old = Colour.parts(base[name]), src = Colour.parts(from);
      return Colour.hex(old.l, old.c * Math.min(1.25, p.c / src.c) * (NEUTRAL.indexOf(name) === -1 ? 1 : 0.6), p.h);
    }
    function deep(hex) { const p = Colour.parts(hex); return Colour.hex(Math.min(0.33, p.l * 0.72), p.c * 0.72, p.h); }
    if (use.brand !== base.primary) {
      const p = Colour.parts(use.brand);
      NEUTRAL.concat(SHADES).forEach(function (n) { t[n] = like(n, base.primary, p); });
      t.primary = t["role-student"] = use.brand;
      t["primary-dark"] = t["role-student-deep"] = deep(use.brand);
      t.shade = Colour.rgb(Colour.hex(0.2, Math.min(0.04, p.c), p.h)).join(" ");
    }
    if (use.accent !== base.mark) {
      const p = Colour.parts(use.accent);
      t.mark = use.accent;
      t["mark-dark"] = Colour.hex(p.l - 0.06, p.c, p.h);
      t["mark-tint"] = Colour.hex(0.97, Math.min(0.05, p.c), p.h);
    }
    ["teacher", "admin"].forEach(function (r) {
      if (use[r] !== base["role-" + r]) { t["role-" + r] = use[r]; t["role-" + r + "-deep"] = deep(use[r]); }
    });
    const f = BRAND_FONTS[b.font], c = BRAND_CORNERS[b.corners];
    t.font = (f.body ? '"' + f.body + '", ' : "") + FALLBACK;
    t["font-head"] = (f.head ? '"' + f.head + '", ' : "") + FALLBACK;
    t["radius-sm"] = c[1]; t.radius = c[2]; t["radius-lg"] = c[3];
    const out = {};
    Object.keys(t).forEach(function (n) { out["--" + n] = t[n]; });
    return out;
  }
  function loadFont(id) {
    const f = BRAND_FONTS[id];
    if (!f.load || document.getElementById("font-" + id)) return;
    const l = document.createElement("link");
    l.id = "font-" + id; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?" + f.load + "&display=swap";
    document.head.appendChild(l);
  }

  /* ---------- Logo ---------- */
  function letters(name) { const w = name.split(/\s+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : name.slice(0, 2)).toUpperCase(); }
  function logo(b) {
    if (b.logo === "image") return b.image;
    const use = safe(b), r = { square: 4, rounded: 12, soft: 20 }[b.corners];
    const safeText = letters(b.name).replace(/[&<>]/g, "");
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect width="64" height="64" rx="' + r + '" fill="' + use.brand + '"/>' +
      (b.logo === "initials" ? '<text x="32" y="42" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="28" fill="#fff">' + safeText + '</text>'
        : '<rect x="12" y="14" width="26" height="9" rx="3" fill="#fff"/><rect x="12" y="41" width="26" height="9" rx="3" fill="#fff"/><rect x="12" y="27.500" width="40" height="9" rx="3" fill="' + use.accent + '"/>') + "</svg>");
  }
  /* Logo, name and a small line under it. Used by the header, footer, sidebar and preview */
  function lockup(small, b) {
    b = b || now;
    function esc(s) { const d = document.createElement("i"); d.textContent = s; return d.innerHTML; }
    return '<img src="' + logo(b).replace(/"/g, "&quot;") + '" alt="" width="36" height="36"><span class="brand-text">' + esc(b.name) + (small ? " <small>" + esc(small) + "</small>" : "") + "</span>";
  }

  /* ---------- Use it on the page ---------- */
  function paint() { /* colours and fonts: before anything is drawn */
    const t = tokens(now);
    Object.keys(t).forEach(function (n) {
      if (t[n] === base[n.slice(2)] || (n === "--font-head" && t[n] === t["--font"])) root.style.removeProperty(n); else root.style.setProperty(n, t[n]);
    });
    if (now.size === "standard") root.style.removeProperty("--root-size"); else root.style.setProperty("--root-size", BRAND_SIZES[now.size][1] * 100 + "%");
    loadFont(now.font);
    const meta = document.querySelector('meta[name="theme-color"]'), fav = document.querySelector('link[rel="icon"]');
    if (meta) meta.content = t["--primary"];
    if (fav) { fav.removeAttribute("type"); fav.href = logo(now); }
  }
  function title(text) { return text + " | " + now.name; }
  function fill() { /* name, logo and address: once the page is there */
    const home = root.hasAttribute("data-home");
    document.title = home ? now.name + (now.tagline ? " | " + now.tagline : "") : title(document.title.replace(/ \| [^|]*$/, ""));
    document.querySelectorAll(".brand").forEach(function (a) {
      const small = a.closest(".dash-side, .dash-bar") ? "Dashboard" : now.tagline;
      a.innerHTML = lockup(small);
      /* Website links are named by the words they show. The dashboard one needs a label because
         phones hide its words; the label starts with those words (WCAG 2.5.3, label in name). */
      if (a.hasAttribute("aria-label")) a.setAttribute("aria-label", now.name + " " + small + ", home");
    });
    document.querySelectorAll('[data-brand="name"]').forEach(function (el) { el.textContent = now.name; });
    document.querySelectorAll('[data-brand="email"]').forEach(function (el) { el.textContent = now.email; el.href = "mailto:" + now.email; });
  }
  function refresh() { now = clean(saved()); paint(); fill(); }

  paint();
  document.addEventListener("DOMContentLoaded", fill);
  window.addEventListener("storage", function (e) { if (e.key === DATA_PREFIX + "brand" || e.key === null) refresh(); });
  return { get: function () { return Object.assign({}, now); }, clean: clean, safe: safe, tokens: tokens, logo: logo, lockup: lockup, loadFont: loadFont, title: title, refresh: refresh };
})();
