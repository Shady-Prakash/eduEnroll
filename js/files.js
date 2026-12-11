/* eduEnroll – learning resources: files a teacher attaches to a lesson (js/files.js)
   PDFs, Word documents, slides, spreadsheets, code, archives: any file, up to 25 MB each.
   A lesson keeps a short list of { id, name, size, type }. The file itself goes in the browser's
   IndexedDB, which holds far more than localStorage, and also works when the site is opened from disk.
   A live system would upload to storage instead and keep the same list. */
"use strict";

const Files = {
  MAX: 25 * 1024 * 1024,
  DB: "eduEnroll-files",
  ready: null,
  open: function () {
    if (this.ready) return this.ready;
    const name = this.DB;
    this.ready = new Promise(function (ok, fail) {
      if (!window.indexedDB) { fail(new Error("This browser can't keep files.")); return; }
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore("files", { keyPath: "id" }); };
      req.onsuccess = function () { ok(req.result); };
      req.onerror = function () { fail(req.error); };
    });
    return this.ready;
  },
  run: function (mode, work) {
    return this.open().then(function (db) {
      return new Promise(function (ok, fail) {
        const tx = db.transaction("files", mode), out = work(tx.objectStore("files"));
        tx.oncomplete = function () { ok(out && "result" in out ? out.result : undefined); };
        tx.onerror = tx.onabort = function () { fail(tx.error || new Error("The file couldn't be saved.")); };
      });
    });
  },
  /* Saves a File and gives back what the lesson keeps */
  put: function (file) {
    const meta = { id: newId("file"), name: file.name || "file", size: file.size, type: file.type || "" };
    return this.run("readwrite", function (s) { s.put(Object.assign({ blob: file }, meta)); }).then(function () { return meta; });
  },
  get: function (id) { return this.run("readonly", function (s) { return s.get(id); }); },
  clear: function () { return this.run("readwrite", function (s) { s.clear(); }).catch(function () {}); },

  /* Opens the browser's download for a saved file */
  download: function (meta) {
    return this.get(meta.id).then(function (rec) {
      if (!rec) throw new Error("missing");
      const url = URL.createObjectURL(rec.blob), a = document.createElement("a");
      a.href = url; a.download = rec.name || meta.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
  },

  /* What to call a file, from its name: PDF, DOCX, PPTX … and a family for its colour */
  kind: function (name) {
    const ext = (String(name).match(/\.([a-z0-9]{1,5})$/i) || [, ""])[1].toLowerCase();
    const fam = /^(pdf)$/.test(ext) ? "pdf" : /^(docx?|odt|rtf|txt|md|pages)$/.test(ext) ? "doc" : /^(pptx?|odp|key)$/.test(ext) ? "slides" : /^(xlsx?|ods|csv|numbers)$/.test(ext) ? "sheet" :
      /^(zip|rar|7z|tar|gz)$/.test(ext) ? "zip" : /^(png|jpe?g|gif|webp|svg|heic)$/.test(ext) ? "image" : /^(mp3|wav|ogg|m4a)$/.test(ext) ? "audio" : /^(mp4|mov|webm)$/.test(ext) ? "video" :
      /^(js|ts|py|java|c|cpp|cs|html|css|json|sql|ipynb|r)$/.test(ext) ? "code" : "other";
    return { ext: ext ? ext.toUpperCase() : "FILE", fam: fam };
  },
  size: function (n) { return n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " bytes"; },
  /* A row for a file, with its download button */
  row: function (f) {
    const k = this.kind(f.name);
    return '<li class="res-item"><span class="res-ext res-ext--' + k.fam + '" aria-hidden="true">' + escapeHTML(k.ext) + '</span><span class="res-name"><b>' + escapeHTML(f.name) + "</b><small>" + escapeHTML(k.ext) + " · " + this.size(f.size) + "</small></span>" +
      '<button type="button" class="btn btn--sm btn--ghost" data-file="' + escapeHTML(f.id) + '">' + icon("download") + '<span class="res-dl">Download</span><span class="visually-hidden"> ' + escapeHTML(f.name) + "</span></button></li>";
  }
};

/* Any page that shows resources: one handler for every download button. lookup(id) returns the file's details. */
function bindDownloads(el, lookup) {
  el.addEventListener("click", function (e) {
    const b = e.target.closest("[data-file]");
    if (!b) return;
    const meta = lookup(b.getAttribute("data-file"));
    if (!meta) return;
    b.disabled = true;
    Files.download(meta).then(function () { toast("Downloading " + meta.name + "."); }).catch(function () { toast("That file isn't in this browser any more. Ask your teacher to add it again.", "error"); }).then(function () { b.disabled = false; });
  });
}
