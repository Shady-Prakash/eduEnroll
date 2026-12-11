/* eduEnroll – rich text component: formatted lessons, saved as plain text.

   Nothing a teacher types or pastes is ever kept as HTML. It's saved in a small text format and
   turned into page elements one by one, so a lesson can't carry a script to a student.

     ## Heading       ### Small heading      - bullet        1. number      --- line
     > tip: text      > warn: text           > task: text    (coloured boxes)
         four spaces  code                   ![description](img:id)   picture kept in this browser
     **bold**  _italic_  `code`  [words](https://address)    \ before a sign means "just the sign"

   RichText.render(text, rich)   elements to show        RichText.plain(text, rich)   words only
   RichText.editor(el, options)  an editor with a toolbar, "/" menu, shortcuts, pictures and undo */
"use strict";

const RichText = (function () {
  const BOXES = { tip: "Tip", warn: "Watch out", task: "Try this" };
  const SIGNS = "\\*_`[]";

  /* ---------- Text to elements ---------- */
  function safeUrl(u) { return /^(https?:\/\/|mailto:)[^\s]+$/i.test(u) ? u : ""; }
  function inline(s, parent) {
    let i = 0, word = "";
    function flush() { if (word) parent.appendChild(document.createTextNode(word)); word = ""; }
    /* Where the closing sign is, skipping signs that have a \ before them */
    function end(sign, from) { for (let k = from; k < s.length; k++) { if (s[k] === "\\") k++; else if (s.startsWith(sign, k)) return k; } return -1; }
    while (i < s.length) {
      const c = s[i];
      if (c === "\\" && i + 1 < s.length) { if (s[i + 1] === "\n") { flush(); parent.appendChild(document.createElement("br")); } else word += s[i + 1]; i += 2; continue; }
      const mark = s.startsWith("**", i) ? ["**", "strong"] : c === "_" ? ["_", "em"] : c === "`" ? ["`", "code"] : null;
      if (mark) {
        const n = mark[0].length, to = end(mark[0], i + n);
        if (to > i + n) { flush(); const el = document.createElement(mark[1]); inline(s.slice(i + n, to), el); parent.appendChild(el); i = to + n; continue; }
      }
      if (c === "[") {
        const mid = end("](", i + 1), to = mid === -1 ? -1 : end(")", mid + 2), url = to === -1 ? "" : safeUrl(s.slice(mid + 2, to).replace(/\\(.)/g, "$1"));
        if (url) {
          flush();
          const a = document.createElement("a");
          a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
          inline(s.slice(i + 1, mid), a);
          parent.appendChild(a); i = to + 1; continue;
        }
      }
      word += c; i++;
    }
    flush();
  }
  function linesOf(text) { /* a \ at the end of a line keeps the next line in the same block */
    const out = [""];
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "\\" && i + 1 < text.length) { out[out.length - 1] += text[i] + text[i + 1]; i++; }
      else if (text[i] === "\n") out.push("");
      else out[out.length - 1] += text[i];
    }
    return out;
  }
  function picture(id, alt) {
    const f = document.createElement("figure"), src = Media.get(id);
    f.setAttribute("data-img", id);
    if (src) { const img = document.createElement("img"); img.src = src; img.alt = alt; f.appendChild(img); }
    else { const p = document.createElement("p"); p.textContent = "Picture not found" + (alt ? ": " + alt : "."); f.appendChild(p); }
    return f;
  }
  function render(text, rich) {
    const box = document.createDocumentFragment();
    let m;
    function add(tag, s) { const el = document.createElement(tag); if (s !== undefined) inline(s, el); box.appendChild(el); return el; }
    if (!rich) { String(text || "").split("\n").forEach(function (l) { if (l.trim()) add("p").textContent = l; }); return box; }
    let code = [];
    function endCode() { if (code.length) add("pre").textContent = code.join("\n"); code = []; }
    linesOf(text || "").forEach(function (l) {
      if (l.startsWith("    ")) { code.push(l.slice(4).replace(/\\\\/g, "\\")); return; }
      endCode();
      const last = box.lastChild;
      if (!l.trim()) return;
      if ((m = l.match(/^(##|###) ([\s\S]+)$/))) add(m[1] === "##" ? "h3" : "h4", m[2]);
      else if ((m = l.match(/^(-|1\.) ([\s\S]+)$/))) {
        const tag = m[1] === "-" ? "UL" : "OL", list = last && last.tagName === tag ? last : add(tag);
        const li = document.createElement("li"); inline(m[2], li); list.appendChild(li);
      } else if ((m = l.match(/^> (tip|warn|task): ([\s\S]+)$/))) add("blockquote", m[2]).setAttribute("data-box", m[1]);
      else if (l === "---") add("hr");
      else if ((m = l.match(/^!\[((?:\\[\s\S]|[^\]])*)\]\(img:([\w-]+)\)$/))) box.appendChild(picture(m[2], m[1].replace(/\\(.)/g, "$1")));
      else add("p", l);
    });
    endCode();
    return box;
  }
  /* For students and previews: boxes get their label */
  function show(el, text, rich) {
    el.replaceChildren(render(text, rich));
    el.querySelectorAll("blockquote").forEach(function (b) { const s = document.createElement("strong"); s.className = "box-label"; s.textContent = BOXES[b.getAttribute("data-box")]; b.prepend(s); });
  }
  function plain(text, rich) { const d = document.createElement("div"); d.appendChild(render(text, rich)); return Array.prototype.map.call(d.children, function (x) { return x.textContent; }).join(" ").trim(); }
  function minutes(text, rich) { const n = plain(text, rich).split(/\s+/).filter(Boolean).length; return { words: n, minutes: Math.max(1, Math.round(n / 200)) }; }

  /* ---------- Elements to text. Works for our own elements and for anything pasted ---------- */
  function esc(s) { return s.replace(/[\\*_`[\]]/g, "\\$&"); }
  function inlineText(node, inside) {
    let out = "";
    node.childNodes.forEach(function (n) {
      if (n.nodeType === 3) { out += esc(n.nodeValue.replace(/[\u200b\ufeff]/g, "").replace(/[\n\t\u00a0 ]+/g, " ")); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|HEAD|TITLE|SVG|OBJECT|IFRAME)$/i.test(n.tagName)) return;
      if (n.tagName === "BR") { out += "\\\n"; return; }
      const st = n.style || {}, tag = n.tagName;
      const bold = /^(B|STRONG)$/.test(tag) && st.fontWeight !== "normal" || /^(bold|[6-9]00)$/.test(st.fontWeight || ""), it = /^(I|EM)$/.test(tag) && st.fontStyle !== "normal" || st.fontStyle === "italic";
      const kind = tag === "A" && safeUrl(n.href) ? "a" : tag === "CODE" ? "`" : bold ? "**" : it ? "_" : "";
      const use = kind && (inside || "").indexOf(kind) === -1 ? kind : "";
      let t = inlineText(n, (inside || "") + use + " ");
      if (use && t.trim()) {
        const m = t.match(/^(\s*)([\s\S]*?)(\s*)$/);
        t = m[1] + (use === "a" ? "[" + m[2] + "](" + n.href.replace(/[()\\]/g, "\\$&") + ")" : use + m[2] + use) + m[3];
      }
      out += t;
    });
    return out;
  }
  const BLOCKS = /^(P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|PRE|HR|FIGURE|TABLE|TBODY|THEAD|TR|TD|TH|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|DL|DT|DD|IMG)$/;
  function read(root) {
    const out = [];
    function tidy(s) { return s.replace(/^(?:\s|\\\n)+/, "").replace(/(?:\s*\\\n)+\s*$/, "").replace(/ +(?=\\\n)/g, "").trim(); }
    function line(prefix, s) {
      s = tidy(s);
      if (!s) return;
      if (!prefix) s = s.replace(/^(#{2,3} |- |> |---$|!)/, "\\$1").replace(/^1\. /, "1\\. ");
      out.push(prefix + s);
    }
    function walk(el, list) {
      let loose = null;
      function end() { if (loose) line("", inlineText(loose)); loose = null; }
      Array.prototype.slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType === 8) return;
        if (n.nodeType !== 1 || !BLOCKS.test(n.tagName) && !n.querySelector("p,div,h1,h2,h3,h4,ul,ol,pre,table,figure")) {
          loose = loose || document.createElement("p");
          loose.appendChild(n.cloneNode(true));
          return;
        }
        end();
        const tag = n.tagName;
        if (tag === "HR") out.push("---");
        else if (tag === "FIGURE" && n.hasAttribute("data-img")) { const img = n.querySelector("img"); out.push("![" + esc(img ? img.alt.replace(/\s+/g, " ") : "") + "](img:" + n.getAttribute("data-img") + ")"); }
        else if (tag === "IMG") { /* pictures from other sites aren't copied: they'd tell that site who reads the lesson */ }
        else if (tag === "PRE") { const t = preText(n).replace(/\n$/, ""); if (t.trim()) { if (/^ {4}/.test(out[out.length - 1] || "")) out.push(""); t.split("\n").forEach(function (l) { out.push("    " + l.replace(/\\/g, "\\\\")); }); } }
        else if (/^H[1-3]$/.test(tag)) line("## ", inlineText(n).replace(/\\\n/g, " "));
        else if (/^H[4-6]$/.test(tag)) line("### ", inlineText(n).replace(/\\\n/g, " "));
        else if (tag === "BLOCKQUOTE") line("> " + (BOXES[n.getAttribute("data-box")] ? n.getAttribute("data-box") : "tip") + ": ", flat(n));
        else if (tag === "UL" || tag === "OL") walk(n, tag === "UL" ? "- " : "1. ");
        else if (tag === "LI") { const c = n.cloneNode(true); c.querySelectorAll("ul,ol").forEach(function (x) { x.remove(); }); line(list || "- ", flat(c)); n.querySelectorAll(":scope > ul, :scope > ol").forEach(function (x) { walk(x, x.tagName === "UL" ? "- " : "1. "); }); }
        else if (tag === "TR") line("", Array.prototype.map.call(n.children, function (c) { return flat(c); }).join(", "));
        else if (n.querySelector("p,div,h1,h2,h3,h4,h5,h6,ul,ol,pre,table,tr,blockquote,hr,figure")) walk(n, list);
        else line("", inlineText(n));
      });
      end();
    }
    function flat(n) { /* several paragraphs inside one box or list item */
      const kids = Array.prototype.filter.call(n.children, function (x) { return /^(P|DIV)$/.test(x.tagName); });
      return kids.length ? kids.map(function (x) { return inlineText(x); }).join("\\\n") : inlineText(n);
    }
    walk(root, "");
    return out.join("\n");
  }
  function preText(n) { let t = ""; n.childNodes.forEach(function (x) { t += x.nodeType === 3 ? x.nodeValue : x.tagName === "BR" ? "\n" : preText(x) + (x.tagName === "DIV" ? "\n" : ""); }); return t.replace(/\u200b/g, ""); }

  /* ---------- Editor ---------- */
  const KINDS = [
    ["p", "Text", "file", "plain paragraph"], ["h3", "Heading", "heading", "title section ##"], ["h4", "Small heading", "heading", "subtitle ###"],
    ["ul", "Bulleted list", "list", "bullet points -"], ["ol", "Numbered list", "steps", "steps numbers 1."],
    ["tip", "Tip", "star", "box callout note >"], ["warn", "Watch out", "alert", "box callout warning"], ["task", "Try this", "check", "box callout activity exercise"],
    ["pre", "Code", "code", "program snippet"], ["img", "Picture", "image", "image photo upload"], ["hr", "Line", "minus", "divider separator ---"]
  ];
  /* options: { text, rich, label, onChange(text) }. Returns { text(), focus(), set(text, rich) } */
  function editor(host, o) {
    const mac = /Mac|iP(hone|ad)/.test(navigator.platform), cmd = mac ? "⌘" : "Ctrl+";
    function tool(what, name, label, key) { return '<button type="button" class="rt-tool" data-rt="' + what + '" aria-label="' + label + '" title="' + label + (key ? " (" + key + ")" : "") + '">' + icon(name) + "</button>"; }
    host.innerHTML = '<div class="rt-bar" role="toolbar" aria-label="Formatting"><select class="rt-kind" aria-label="Kind of text">' + KINDS.filter(function (k) { return k[0] !== "img" && k[0] !== "hr"; }).map(function (k) { return '<option value="' + k[0] + '">' + k[1] + "</option>"; }).join("") + "</select>" +
      tool("bold", "bold", "Bold", cmd + "B") + tool("italic", "italic", "Italic", cmd + "I") + tool("code", "code", "Code", cmd + "E") + tool("link", "link", "Link", cmd + "K") + '<i class="rt-gap"></i>' +
      tool("ul", "list", "Bulleted list") + tool("ol", "steps", "Numbered list") + tool("img", "image", "Add a picture") + '<i class="rt-gap"></i>' + tool("undo", "undo", "Undo", cmd + "Z") + tool("redo", "redo", "Redo", mac ? "⇧⌘Z" : "Ctrl+Y") +
      '</div><div class="rt-area lesson" contenteditable="true" role="textbox" aria-multiline="true" spellcheck="true" data-empty="Write here, or type / to add a heading, list, box or picture"></div>' +
      '<ul class="rt-menu" role="listbox" aria-label="Add" hidden></ul><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden><p class="visually-hidden" role="status"></p>';
    const area = host.querySelector(".rt-area"), menu = host.querySelector(".rt-menu"), file = host.querySelector("input"), kindBox = host.querySelector(".rt-kind"), say = host.querySelector('[role="status"]');
    menu.id = "rt-menu";
    area.setAttribute("aria-label", o.label || "Text");
    let past = [], future = [], timer = 0, menuAt = -1, choices = [], lastText = "", closedFor = null, keepRange = null;

    /* --- Selection as "block, character", so it survives a redraw --- */
    function sel() { const s = getSelection(); return s.rangeCount && area.contains(s.anchorNode) ? s : null; }
    function offset(node, at) { const r = document.createRange(); r.selectNodeContents(area); r.setEnd(node, at); const f = r.cloneContents(); return [f.textContent.length, f.childNodes.length, f.querySelectorAll("li,br").length]; }
    function where() { const s = sel(); if (!s) return null; const r = s.getRangeAt(0); return { a: offset(r.startContainer, r.startOffset), b: offset(r.endContainer, r.endOffset) }; }
    function spot(p) { /* the first place with this many characters, blocks and lines before it */
      const w = document.createTreeWalker(area, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let n, best = null;
      while ((n = w.nextNode())) {
        const len = n.nodeType === 3 ? n.nodeValue.length : 0;
        const before = offset(n, 0);
        if (before[0] + len >= p[0] && (n.nodeType === 3 || /^(P|H3|H4|LI|BLOCKQUOTE|PRE)$/.test(n.tagName))) {
          const at = [n, Math.max(0, Math.min(len, p[0] - before[0]))];
          if (!best) best = at;
          if (before[1] >= p[1] && before[2] >= p[2]) return at;
          if (before[1] <= p[1] && before[2] <= p[2]) best = at;
        }
      }
      return best || [area, 0];
    }
    function choose(w) { if (!w) return; const a = spot(w.a), b = spot(w.b), r = document.createRange(); r.setStart(a[0], a[1]); try { r.setEnd(b[0], b[1]); } catch (e) { /* keep the start */ } const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    function caret(node, atEnd) { const r = document.createRange(); r.selectNodeContents(node); r.collapse(!atEnd); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }

    /* --- Undo --- */
    function state() { return { html: area.innerHTML, at: where() }; }
    function remember() { /* before a change made by a button */
      clearTimeout(timer); timer = 0;
      if (!past.length || past[past.length - 1].html !== area.innerHTML) past.push(state());
      if (past.length > 100) past.shift();
      future = [];
    }
    function typed() { /* a step for each pause in typing */
      future = [];
      clearTimeout(timer);
      timer = setTimeout(function () { timer = 0; remember(); tools(); }, 500);
    }
    function travel(from, to) {
      if (timer) { clearTimeout(timer); timer = 0; if (past[past.length - 1].html !== area.innerHTML) { past.push(state()); } }
      if (from === past) { if (past.length < 2) return; future.push(past.pop()); }
      else { if (!future.length) return; past.push(future.pop()); }
      const now = past[past.length - 1];
      area.innerHTML = now.html; /* our own elements from this visit, never saved text */
      area.focus({ preventScroll: true });
      choose(now.at);
      report();
    }
    function done() { tidy(); past.push(state()); future = []; report(); }

    /* --- Blocks --- */
    function tidy() {
      if (!area.firstElementChild) { const p = document.createElement("p"); while (area.firstChild) p.appendChild(area.firstChild); if (!p.firstChild) p.appendChild(document.createElement("br")); area.appendChild(p); if (document.activeElement === area) caret(p, true); }
      Array.prototype.slice.call(area.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.nodeValue.trim() || n.nodeType === 1 && !/^(P|H3|H4|UL|OL|BLOCKQUOTE|PRE|HR|FIGURE)$/.test(n.tagName)) { const w = where(), p = document.createElement("p"); n.replaceWith(p); if (n.nodeType === 1 && /^(DIV|H\d)$/.test(n.tagName)) while (n.firstChild) p.appendChild(n.firstChild); else p.appendChild(n); choose(w); }
      });
      area.querySelectorAll("figure, hr").forEach(function (f) { f.contentEditable = "false"; if (f.tagName === "FIGURE") { f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-label", "Picture: " + ((f.querySelector("img") || {}).alt || "no description") + ". Change"); } });
      const last = area.lastElementChild;
      if (/^(FIGURE|HR|PRE|BLOCKQUOTE)$/.test(last.tagName)) { const p = document.createElement("p"); p.appendChild(document.createElement("br")); area.appendChild(p); } /* somewhere to go on writing */
    }
    function topOf(n) { while (n && n.parentNode !== area) n = n.parentNode; return n && n.nodeType === 1 ? n : null; }
    function blocks() { /* the blocks (or list items) in the selection */
      const s = sel();
      if (!s) return [area.lastElementChild];
      const r = s.getRangeAt(0), out = [];
      Array.prototype.forEach.call(area.children, function (b) {
        if (!r.intersectsNode(b)) return;
        if (/^(UL|OL)$/.test(b.tagName)) Array.prototype.forEach.call(b.children, function (li) { if (r.intersectsNode(li)) out.push(li); }); else out.push(b);
      });
      return out.filter(function (b) { return !/^(FIGURE|HR)$/.test(b.tagName); });
    }
    function kindOf(b) { return !b ? "p" : b.tagName === "LI" ? b.parentNode.tagName.toLowerCase() : b.tagName === "BLOCKQUOTE" ? b.getAttribute("data-box") || "tip" : b.tagName.toLowerCase(); }
    function unlist(li) { /* take an item out of its list, splitting the list around it */
      const list = li.parentNode, p = document.createElement("p"), after = list.cloneNode(false);
      while (li.nextSibling) after.appendChild(li.nextSibling);
      while (li.firstChild) p.appendChild(li.firstChild);
      list.after(p);
      if (after.children.length) p.after(after);
      li.remove();
      if (!list.children.length) list.remove();
      return p;
    }
    function change(b, kind) {
      if (b.tagName === "LI") b = unlist(b);
      const list = kind === "ul" || kind === "ol", box = BOXES[kind], el = document.createElement(list ? "li" : box ? "blockquote" : kind);
      if (kind === "pre") el.textContent = preText(b); else if (b.tagName === "PRE") inline(esc(preText(b)).replace(/\n/g, "\\\n"), el); else while (b.firstChild) el.appendChild(b.firstChild);
      if (!el.textContent && !el.querySelector("br")) el.replaceChildren(document.createElement("br")); /* an empty block needs something to put the caret in */
      if (box) el.setAttribute("data-box", kind);
      if (!list) { b.replaceWith(el); return el; }
      const prev = b.previousElementSibling, next = b.nextElementSibling, tag = kind.toUpperCase();
      if (prev && prev.tagName === tag) { prev.appendChild(el); b.remove(); if (next && next.tagName === tag) { while (next.firstChild) prev.appendChild(next.firstChild); next.remove(); } }
      else if (next && next.tagName === tag) { next.prepend(el); b.remove(); }
      else { const l = document.createElement(kind); l.appendChild(el); b.replaceWith(l); }
      return el;
    }
    function setKind(kind) {
      if (kind === "img") { keep(); file.click(); return; }
      remember();
      area.focus({ preventScroll: true });
      const r = sel() && sel().getRangeAt(0), ends = r && [[r.startContainer, r.startOffset], [r.endContainer, r.endOffset]], list = blocks();
      if (kind === "hr") {
        const b = topOf((list[0] || area.lastElementChild)) || area.lastElementChild, hr = document.createElement("hr"), empty = !b.textContent.trim() && b.tagName !== "FIGURE";
        const p = document.createElement("p"); p.appendChild(document.createElement("br"));
        if (empty) b.replaceWith(hr); else b.after(hr);
        hr.after(p); caret(p); done(); return;
      }
      const same = list.length && list.every(function (b) { return kindOf(b) === kind; });
      const made = list.map(function (b) { return change(b, same && kind !== "p" ? "p" : kind); });
      if (made.length === 1 && !made[0].textContent) caret(made[0]);
      else if (made.length) { /* the same words stay selected: their text has moved into the new blocks */
        const x = document.createRange(), a = ends && area.contains(ends[0][0]) && ends[0][0] !== area, b = ends && area.contains(ends[1][0]) && ends[1][0] !== area;
        if (a) x.setStart(ends[0][0], ends[0][1]); else x.setStart(made[0], 0);
        if (b) x.setEnd(ends[1][0], ends[1][1]); else x.setEnd(made[made.length - 1], made[made.length - 1].childNodes.length);
        getSelection().removeAllRanges(); getSelection().addRange(x);
      }
      done();
      tools();
    }
    function moveBlock(step) {
      const b = blocks()[0], li = b && b.tagName === "LI", x = li ? b : b && topOf(b), other = x && (step < 0 ? x.previousElementSibling : x.nextElementSibling);
      if (!other) return;
      remember();
      const r = sel() && sel().getRangeAt(0), keepAt = r && [r.startContainer, r.startOffset, r.endContainer, r.endOffset];
      if (step < 0) other.before(x); else other.after(x);
      if (keepAt && x.contains(keepAt[0])) { const y = document.createRange(); y.setStart(keepAt[0], keepAt[1]); if (x.contains(keepAt[2])) y.setEnd(keepAt[2], keepAt[3]); getSelection().removeAllRanges(); getSelection().addRange(y); }
      x.scrollIntoView({ block: "nearest" });
      say.textContent = "Moved " + (step < 0 ? "up" : "down");
      done();
    }

    /* --- Words --- */
    function markOf(tag) { const s = sel(); let n = s && s.anchorNode; while (n && n !== area) { if (n.nodeType === 1 && tag.indexOf(n.tagName) !== -1) return n; n = n.parentNode; } return null; }
    function format(what) {
      area.focus({ preventScroll: true });
      const s = sel();
      if (!s || kindOf(blocks()[0]) === "pre") return;
      remember();
      if (what !== "code") { document.execCommand("styleWithCSS", false, false); document.execCommand(what); done(); tools(); return; }
      const old = markOf(["CODE"]);
      if (old) { const w = where(); while (old.firstChild) old.before(old.firstChild); old.remove(); area.normalize(); choose(w); }
      else if (!s.isCollapsed && blocks().length === 1) {
        const r = s.getRangeAt(0), c = document.createElement("code");
        c.textContent = r.toString(); r.deleteContents(); r.insertNode(c);
        const x = document.createRange(); x.selectNodeContents(c); s.removeAllRanges(); s.addRange(x);
      }
      done(); tools();
    }
    function keep() { const s = sel(); keepRange = s ? where() : keepRange; }
    function link() {
      const old = markOf(["A"]), s = sel(), text = old ? old.textContent : s ? s.toString() : "";
      if (s && blocks().length > 1) { toast("Select words in one paragraph to make a link."); return; }
      keep();
      const d = openDialog(old ? "Change link" : "Add link", '<form class="modal-form" novalidate>' + formField("rt-words", "Words to show", '<input id="rt-words" type="text" maxlength="200" value="' + escapeHTML(text) + '" aria-describedby="rt-words-hint rt-words-err">', "Say where it goes, not “click here”.") +
        formField("rt-url", "Web address", '<input id="rt-url" type="url" placeholder="https://" value="' + escapeHTML(old ? old.getAttribute("href") : "") + '" aria-describedby="rt-url-err">') +
        '<div class="modal-actions">' + (old ? '<button class="btn btn--quiet" type="button" data-unlink>Remove link</button>' : "") + '<button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn" type="submit">' + (old ? "Save" : "Add link") + "</button></div></form>");
      d.querySelector(text ? "#rt-url" : "#rt-words").focus();
      function finish(fn) { d.close(); area.focus({ preventScroll: true }); choose(keepRange); remember(); fn(); done(); }
      if (old) d.querySelector("[data-unlink]").addEventListener("click", function () { finish(function () { while (old.firstChild) old.before(old.firstChild); old.remove(); }); });
      d.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        let url = d.querySelector("#rt-url").value.trim();
        const words = d.querySelector("#rt-words").value.trim();
        if (/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(url)) url = "https://" + url;
        if (!checkFields(d, [["rt-words", words ? "" : "Add the words to show."], ["rt-url", safeUrl(url) ? "" : "Enter an address, like https://example.com"]])) return;
        finish(function () {
          if (old) { old.href = url; if (old.textContent !== words) old.textContent = words; return; }
          const r = getSelection().getRangeAt(0), a = document.createElement("a");
          a.href = url; a.textContent = words;
          r.deleteContents(); r.insertNode(a);
          const sp = document.createTextNode("\u00a0"); if (!a.nextSibling || !a.nextSibling.textContent) a.after(sp);
          getSelection().collapse(a.nextSibling, Math.min(1, a.nextSibling.length || 0));
        });
      });
    }

    /* --- Pictures: made smaller, then kept in this browser --- */
    function addPicture(f) {
      if (!f || !/^image\/(png|jpeg|webp|gif)$/.test(f.type)) { toast("Choose a PNG, JPG, WebP or GIF picture.", "error"); return; }
      Media.shrink(f, 1200, function (src) {
        if (!src) { toast("This picture can't be opened. Try another one.", "error"); return; }
        const d = openDialog("Describe the picture", '<form class="modal-form" novalidate><img class="rt-shot" src="' + src + '" alt="">' + formField("rt-alt", "What does it show?", '<textarea id="rt-alt" rows="2" maxlength="300" aria-describedby="rt-alt-hint rt-alt-err"></textarea>', "Read aloud to students who can't see it.") +
          '<div class="choice"><input type="checkbox" id="rt-none"><label for="rt-none">It\'s only decoration</label></div>' + dialogActions("Add picture") + "</form>");
        d.querySelector("#rt-alt").focus();
        d.querySelector("form").addEventListener("submit", function (e) {
          e.preventDefault();
          const none = d.querySelector("#rt-none").checked, alt = none ? "" : d.querySelector("#rt-alt").value.trim();
          if (!checkFields(d, [["rt-alt", alt || none ? "" : "Describe the picture in a sentence."]])) return;
          const id = Media.add(src);
          d.close();
          if (!id) { toast("There's no room left in this browser for the picture. Remove some older pictures first.", "error"); return; }
          area.focus({ preventScroll: true });
          choose(keepRange);
          remember();
          const b = topOf(blocks()[0] || area.lastElementChild) || area.lastElementChild, fig = picture(id, alt);
          if (b.textContent.trim() || b.tagName === "FIGURE") b.after(fig); else b.replaceWith(fig);
          if (!fig.nextElementSibling) { const p = document.createElement("p"); p.appendChild(document.createElement("br")); fig.after(p); }
          if (!/^(FIGURE|HR)$/.test(fig.nextElementSibling.tagName)) caret(fig.nextElementSibling);
          done();
        });
      });
    }
    function editPicture(fig) {
      const img = fig.querySelector("img");
      const d = openDialog("Picture", '<form class="modal-form" novalidate>' + (img ? '<img class="rt-shot" src="' + img.src + '" alt="">' : "") + formField("rt-alt", "What does it show?", '<textarea id="rt-alt" rows="2" maxlength="300" aria-describedby="rt-alt-hint">' + escapeHTML(img ? img.alt : "") + "</textarea>", "Leave empty if it's only decoration.") +
        '<div class="modal-actions"><button class="btn btn--quiet" type="button" data-gone>Remove picture</button><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn" type="submit">Save</button></div></form>');
      d.querySelector("[data-gone]").addEventListener("click", function () { d.close(); remember(); const next = fig.nextElementSibling || fig.previousElementSibling; fig.remove(); done(); area.focus({ preventScroll: true }); if (next && next.isConnected) caret(next); });
      d.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); const alt = d.querySelector("#rt-alt").value.trim(); d.close(); remember(); if (img) img.alt = alt; done(); fig.focus(); });
    }

    /* --- The "/" menu --- */
    function closeMenu() { menu.hidden = true; menuAt = -1; area.removeAttribute("aria-activedescendant"); area.removeAttribute("aria-controls"); }
    function openMenu() {
      const s = sel(), b = s && s.isCollapsed && blocks()[0], m = b && b.tagName !== "PRE" && b.textContent.match(/^\/([\w ]{0,20})$/);
      if (!m) { closedFor = null; closeMenu(); return; }
      if (closedFor === b) return;
      const q = m[1].toLowerCase().trim();
      choices = KINDS.filter(function (k) { return (k[1] + " " + k[3]).toLowerCase().split(" ").some(function (w) { return w.startsWith(q); }) || k[1].toLowerCase().startsWith(q); })
        .sort(function (a, b) { return !!q * (b[1].toLowerCase().startsWith(q) - a[1].toLowerCase().startsWith(q)); });
      if (!choices.length) { closeMenu(); return; }
      menuAt = 0;
      menu.innerHTML = choices.map(function (k, i) { return '<li role="option" id="rt-o' + i + '" data-kind="' + k[0] + '">' + icon(k[2]) + k[1] + "</li>"; }).join("");
      menu.hidden = false;
      const box = b.getBoundingClientRect(), h = menu.offsetHeight;
      menu.style.left = Math.max(8, Math.min(box.left, innerWidth - menu.offsetWidth - 8)) + "px";
      menu.style.top = (box.bottom + h + 8 > innerHeight && box.top > h ? box.top - h - 4 : Math.min(box.bottom + 4, innerHeight - h - 8)) + "px";
      area.setAttribute("aria-controls", "rt-menu");
      point(0);
    }
    function point(i) {
      menuAt = (i + choices.length) % choices.length;
      Array.prototype.forEach.call(menu.children, function (li, n) { li.setAttribute("aria-selected", String(n === menuAt)); });
      menu.children[menuAt].scrollIntoView({ block: "nearest" });
      area.setAttribute("aria-activedescendant", "rt-o" + menuAt);
    }
    function pick(kind) {
      const b = blocks()[0];
      closeMenu();
      b.replaceChildren(document.createElement("br"));
      caret(b);
      setKind(kind);
    }

    /* --- Keys and typing --- */
    function beforeCaret(b) { const s = sel(), r = document.createRange(); r.selectNodeContents(b); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString(); }
    function atEdge(b, start) { const s = sel().getRangeAt(0), r = document.createRange(); r.selectNodeContents(b); if (start) r.setEnd(s.startContainer, s.startOffset); else r.setStart(s.endContainer, s.endOffset); return !r.toString().replace(/\n$/, "") && !(start ? false : r.cloneContents().querySelectorAll("br").length > 1); }
    area.addEventListener("keydown", function (e) {
      const key = e.key.toLowerCase(), mod = mac ? e.metaKey : e.ctrlKey;
      if (e.isComposing) return;
      if (e.target.tagName === "FIGURE") {
        if (key === "enter" || key === " ") { e.preventDefault(); editPicture(e.target); }
        if (key === "backspace" || key === "delete") { e.preventDefault(); remember(); const n = e.target.nextElementSibling; e.target.remove(); done(); area.focus(); if (n && n.isConnected) caret(n); }
        return;
      }
      if (!menu.hidden) {
        if (key === "arrowdown" || key === "arrowup") { e.preventDefault(); point(menuAt + (key === "arrowdown" ? 1 : -1)); return; }
        if (key === "enter" || key === "tab") { e.preventDefault(); pick(choices[menuAt][0]); return; }
        if (key === "escape") { e.preventDefault(); e.stopPropagation(); closedFor = blocks()[0]; closeMenu(); return; }
      }
      if (mod && !e.altKey) {
        const go = { b: "bold", i: "italic", e: "code" }[key];
        if (go) { e.preventDefault(); format(go); return; }
        if (key === "k") { e.preventDefault(); e.stopPropagation(); link(); return; }
        if (key === "z") { e.preventDefault(); if (e.shiftKey) travel(future, past); else travel(past, future); return; }
        if (key === "y") { e.preventDefault(); travel(future, past); return; }
        if (key === "u") { e.preventDefault(); return; } /* underlined words look like links */
      }
      if (e.altKey && (key === "arrowup" || key === "arrowdown")) { e.preventDefault(); moveBlock(key === "arrowup" ? -1 : 1); return; }
      const s = sel(), b = s && blocks()[0];
      if (!b) return;
      if (key === "enter" && !e.shiftKey && s.isCollapsed) {
        const kind = kindOf(b), empty = !b.textContent.trim();
        if (empty && kind !== "p") { e.preventDefault(); remember(); caret(change(b, "p")); done(); tools(); return; } /* Enter twice leaves a list or box */
        if (/^(h3|h4)$/.test(kind) && atEdge(b, false)) { e.preventDefault(); remember(); const p = document.createElement("p"); p.appendChild(document.createElement("br")); b.after(p); caret(p); done(); tools(); return; }
        if (b.tagName === "PRE" || b.tagName === "BLOCKQUOTE") {
          e.preventDefault(); remember();
          b.normalize(); /* drops empty pieces left by earlier edits */
          const last = b.lastChild, blank = last && (last.tagName === "BR" && last.previousSibling && last.previousSibling.tagName === "BR" || last.nodeType === 3 && /\n\n$/.test(last.nodeValue));
          if (blank && atEdge(b, false)) {
            if (last.nodeType === 3) last.nodeValue = last.nodeValue.replace(/\n+$/, ""); else { last.previousSibling.remove(); last.remove(); }
            const p = document.createElement("p"); p.appendChild(document.createElement("br")); b.after(p); caret(p);
          } else {
            const r = s.getRangeAt(0), end = atEdge(b, false), nl = b.tagName === "PRE" ? document.createTextNode(end && !/\n$/.test(b.textContent) ? "\n\n" : "\n") : document.createElement("br");
            r.insertNode(nl);
            if (nl.nodeType === 3) { getSelection().collapse(nl, 1); b.normalize(); }
            else { if (end && !(nl.nextSibling && nl.nextSibling.tagName === "BR")) nl.after(document.createElement("br")); const x = document.createRange(); x.setStartAfter(nl); x.collapse(true); s.removeAllRanges(); s.addRange(x); }
          }
          done(); return;
        }
      }
      if (key === "backspace" && s.isCollapsed && kindOf(b) !== "p" && atEdge(b, true) && !beforeCaret(b)) { e.preventDefault(); remember(); const n = change(b, "p"); caret(n); done(); tools(); }
      /* Signs at the start of a line, then a space */
      if (key === " " && s.isCollapsed && b.tagName === "P") {
        const kind = { "#": "h3", "##": "h3", "###": "h4", "-": "ul", "*": "ul", "1.": "ol", "1)": "ol", ">": "tip" }[beforeCaret(b)];
        if (kind) {
          e.preventDefault(); remember();
          const r = document.createRange(); r.selectNodeContents(b); r.setEnd(s.anchorNode, s.anchorOffset); r.deleteContents();
          caret(change(b, kind)); done(); tools();
        }
      }
      if (key === "-" && s.isCollapsed && b.tagName === "P" && b.textContent === "--") { e.preventDefault(); b.replaceChildren(document.createElement("br")); caret(b); setKind("hr"); }
    });
    area.addEventListener("beforeinput", function (e) {
      if (e.inputType === "historyUndo") { e.preventDefault(); travel(past, future); }
      if (e.inputType === "historyRedo") { e.preventDefault(); travel(future, past); }
    });
    area.addEventListener("input", function () { tidy(); openMenu(); typed(); report(); });
    function insert(text) {
      remember();
      const s = sel(), r = s.getRangeAt(0);
      r.deleteContents();
      const b = blocks()[0], frag = render(text, true), one = frag.children.length === 1 && frag.firstChild.tagName === "P";
      if (one) { const p = frag.firstChild, last = p.lastChild, f = document.createDocumentFragment(); while (p.firstChild) f.appendChild(p.firstChild); r.insertNode(f); if (last) { const x = document.createRange(); x.setStartAfter(last); x.collapse(true); s.removeAllRanges(); s.addRange(x); } }
      else if (frag.lastChild) {
        const top = topOf(b) || area.lastElementChild, last = frag.lastChild;
        /* Words after the caret carry on in a new paragraph */
        const rest = document.createRange(); rest.setStart(s.anchorNode, s.anchorOffset); rest.setEnd(top, top.childNodes.length);
        if (b && b.tagName === "P" && rest.toString().trim()) { const p = document.createElement("p"); p.appendChild(rest.extractContents()); top.after(p); }
        top.after(frag);
        if (!top.textContent.trim() && !/^(FIGURE|HR)$/.test(top.tagName)) top.remove();
        tidy();
        caret(last.tagName === "UL" || last.tagName === "OL" ? last.lastChild : last, true);
      }
      done();
    }
    area.addEventListener("paste", function (e) {
      e.preventDefault();
      const c = e.clipboardData, pic = Array.prototype.find.call(c.files || [], function (f) { return /^image\//.test(f.type); }), html = c.getData("text/html"), text = c.getData("text/plain").replace(/\r/g, "");
      if (!sel()) return;
      if (pic && !text) { keep(); addPicture(pic); return; }
      if (kindOf(blocks()[0]) === "pre") { remember(); const r = sel().getRangeAt(0); r.deleteContents(); const t = document.createTextNode(text); r.insertNode(t); getSelection().collapse(t, t.length); done(); return; }
      const words = sel().toString();
      if (words && /^https?:\/\/\S+$/.test(text.trim()) && blocks().length === 1) { insert("[" + esc(words) + "](" + text.trim().replace(/[()\\]/g, "\\$&") + ")"); return; } /* an address pasted on words makes a link */
      if (html) { const doc = new DOMParser().parseFromString(html, "text/html"), t = read(doc.body); if (t) { insert(t); return; } }
      insert(text.split("\n").filter(function (l) { return l.trim(); }).map(function (l) { return /^https?:\/\/\S+$/.test(l.trim()) ? "[" + esc(l.trim()) + "](" + l.trim().replace(/[()\\]/g, "\\$&") + ")" : esc(l).replace(/^(#{2,3} |- |> |---$|!| {4})/, "\\$1"); }).join("\n"));
    });
    area.addEventListener("drop", function (e) {
      const f = e.dataTransfer.files[0];
      e.preventDefault(); /* words are moved with cut and paste, so nothing arrives unread */
      if (!f) return;
      const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
      if (r && area.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      keep(); addPicture(f);
    });
    area.addEventListener("dragover", function (e) { if (Array.prototype.indexOf.call(e.dataTransfer.types, "Files") !== -1) e.preventDefault(); });
    area.addEventListener("click", function (e) { const f = e.target.closest("figure"); if (f) editPicture(f); if (e.target.closest("a")) e.preventDefault(); });
    area.addEventListener("blur", function () { closeMenu(); });
    menu.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    menu.addEventListener("click", function (e) { const li = e.target.closest("[data-kind]"); if (li) pick(li.getAttribute("data-kind")); });

    /* --- Toolbar: one Tab stop, then arrow keys --- */
    const bar = host.querySelector(".rt-bar"), stops = Array.prototype.slice.call(bar.querySelectorAll("select, button"));
    stops.forEach(function (x, i) { x.tabIndex = i ? -1 : 0; });
    bar.addEventListener("keydown", function (e) {
      const i = stops.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: stops.length - 1 }[e.key];
      if (to === undefined || stops[i].tagName === "SELECT" && e.key === "End") return;
      e.preventDefault();
      const x = stops[(to + stops.length) % stops.length];
      stops.forEach(function (y) { y.tabIndex = y === x ? 0 : -1; });
      x.focus();
    });
    bar.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) e.preventDefault(); }); /* keep the selection */
    bar.addEventListener("click", function (e) {
      const b = e.target.closest("[data-rt]"), what = b && b.getAttribute("data-rt");
      if (!what) return;
      if (!sel()) { area.focus({ preventScroll: true }); if (keepRange) choose(keepRange); }
      if (what === "bold" || what === "italic" || what === "code") format(what);
      else if (what === "link") link();
      else if (what === "undo") travel(past, future);
      else if (what === "redo") travel(future, past);
      else setKind(what);
    });
    kindBox.addEventListener("change", function () { const k = kindBox.value; area.focus({ preventScroll: true }); if (keepRange) choose(keepRange); const list = blocks(); if (list.some(function (b) { return kindOf(b) !== k; })) setKind(k); });
    file.addEventListener("change", function () { const f = file.files[0]; file.value = ""; if (f) addPicture(f); });
    function tools() {
      if (!area.isConnected) { document.removeEventListener("selectionchange", tools); return; }
      if (!sel()) return;
      keep();
      const kind = kindOf(blocks()[0]), on = { bold: /^h/.test(kind) ? markOf(["B", "STRONG"]) : document.queryCommandState("bold"), italic: document.queryCommandState("italic"), code: markOf(["CODE"]), link: markOf(["A"]), ul: kind === "ul", ol: kind === "ol" };
      kindBox.value = kind;
      Object.keys(on).forEach(function (k) { bar.querySelector('[data-rt="' + k + '"]').setAttribute("aria-pressed", String(!!on[k])); });
      bar.querySelector('[data-rt="undo"]').setAttribute("aria-disabled", String(past.length < 2 && !timer));
      bar.querySelector('[data-rt="redo"]').setAttribute("aria-disabled", String(!future.length));
    }
    document.addEventListener("selectionchange", tools);

    function report() {
      area.classList.toggle("is-empty", !area.textContent.trim() && area.children.length === 1 && area.firstElementChild.tagName === "P" && !area.querySelector("figure"));
      const t = read(area);
      if (t !== lastText) { lastText = t; if (o.onChange) o.onChange(t); }
    }
    function set(text, rich) {
      area.replaceChildren(render(text, rich));
      tidy();
      lastText = read(area);
      past = [state()]; future = [];
      report();
    }
    document.execCommand("defaultParagraphSeparator", false, "p");
    set(o.text, o.rich);
    return { text: function () { return read(area); }, focus: function () { area.focus(); caret(area.lastElementChild, true); }, set: function (t, r) { set(t, r); if (o.onChange) o.onChange(read(area)); } };
  }
  return { render: render, show: show, plain: plain, minutes: minutes, read: read, editor: editor, boxes: BOXES };
})();

/* ---------- Pictures in lessons, kept apart from the text ---------- */
const Media = {
  get: function (id) { const s = Store.get("media", {})[id]; return /^data:image\/(png|jpeg|webp);base64,/.test(s) ? s : ""; },
  /* Returns the new id, or "" when the browser has no room */
  add: function (src) { const id = newId("p"); setEntry("media", id, src); return this.get(id) ? id : ""; },
  /* Smaller, and without hidden details such as where a photo was taken */
  shrink: function (file, max, done) {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const png = c.toDataURL("image/png"), webp = c.toDataURL("image/webp", 0.85);
      let out = webp.length < png.length ? webp : png;
      if (!/^data:image\/webp/.test(webp) && png.length > 400000) { g.globalCompositeOperation = "destination-over"; g.fillStyle = "white"; g.fillRect(0, 0, c.width, c.height); out = c.toDataURL("image/jpeg", 0.82); }
      done(out);
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(""); };
    img.src = url;
  },
  /* Forget pictures that no lesson uses any more */
  tidy: function () {
    const all = Store.get("media", {}), used = JSON.stringify(Store.get("content", {})), keep = {};
    Object.keys(all).forEach(function (id) { if (used.indexOf("img:" + id + ")") !== -1) keep[id] = all[id]; });
    if (Object.keys(keep).length !== Object.keys(all).length) Store.set("media", keep);
  }
};

/* A lesson as a student reads it. Also used by the teacher's preview.
   next: { label, go } adds a button to carry on */
function openLesson(x, where, next) {
  const t = CONTENT_TYPES[x.type], play = x.type === "video" && typeof Video !== "undefined" && Video.can(x.url) === "watch";
  const d = openDialog(t.label + ": " + escapeHTML(x.title || "Untitled"), '<p class="hint lesson-facts">' + [where, lessonLength(x)].filter(Boolean).map(escapeHTML).join(", ") + "</p>" +
    (play ? '<div class="lesson-video"></div>' : x.url ? '<p><a class="btn" href="' + escapeHTML(x.url) + '" target="_blank" rel="noopener noreferrer">' + (x.type === "video" ? icon("play") + "Watch the video" : icon("globe") + "Open link") + '<span class="visually-hidden"> (new tab)</span></a></p>' : "") +
    '<div class="lesson"></div>' + (next ? '<div class="modal-actions"><button type="button" class="btn btn--ghost" data-next>' + escapeHTML(next.label) + icon("right") + "</button></div>" : ""), "modal--lesson");
  const body = d.querySelector(".lesson");
  if (play) Video.mount(d.querySelector(".lesson-video"), x.url, { title: x.title });
  RichText.show(body, x.text, x.rich);
  if (!body.firstChild && !x.url) body.innerHTML = '<p class="text-muted">No notes for this item.</p>';
  if (next) d.querySelector("[data-next]").addEventListener("click", function () { d.close(); next.go(); });
}
