/* "yarn check:styles": keeps type, colour and branding in one place.
   Fails when a rule or page uses a one-off value instead of a token from css/style.css. */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const list = (dir, ext) => fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));
const problems = [];
const css = list("css", ".css"), js = list("js", ".js"), pages = list(".", ".html").concat(list("dashboard", ".html"));
const blank = (s) => s.replace(/[^\n]/g, " ");

const defined = new Set(["--root-size"]), used = [];
css.forEach((file) => {
  let s = read(file).replace(/\/\*[\s\S]*?\*\//g, blank).replace(/url\("data:[^"]*"\)/g, blank)
    .replace(/@font-face\s*\{[^}]*\}/g, blank); /* a font file's own weight range is not a type choice */
  (s.match(/--[\w-]+(?=\s*:)/g) || []).forEach((n) => defined.add(n));
  s = s.replace(/--[\w-]+:\s*[^;}]*/g, (m) => (/^--(btn|cat$)/.test(m) ? m : blank(m))); /* tokens may hold raw values */
  s.split("\n").forEach((line, i) => {
    const at = `${file}:${i + 1}`;
    (line.match(/#[0-9a-f]{3,8}\b(?=[^{]*[;}])|rgba?\(\s*\d[^)]*\)/gi) || []).forEach((v) => problems.push(`${at}  colour ${v}: use a colour token`));
    (line.match(/(?:font-size|font-weight|line-height|letter-spacing):\s*[^;}]+/g) || []).forEach((v) => { if (!/var\(|inherit|:\s*0$|:\s*\d+px$/.test(v)) problems.push(`${at}  ${v}: use a type token`); });
  });
});
css.concat(pages, js).forEach((f) => (read(f).match(/var\(--[\w-]+(?=[),])/g) || []).forEach((v) => used.push([f, v.slice(4)])));
const inScript = js.map(read).join("\n");
used.forEach(([f, n]) => { if (!defined.has(n) && !inScript.includes(n + ":")) problems.push(`${f}  ${n} isn't defined`); });

pages.forEach((f) => {
  const s = read(f), body = s.split("<body")[1] || "";
  if (/http-equiv="refresh"/.test(s)) return;
  if (!s.includes("js/brand.js")) problems.push(`${f}  js/brand.js is missing`);
  if (/style="[^"]*#[0-9a-f]{3}/i.test(s)) problems.push(`${f}  colour in a style attribute: use a token`);
  const loose = body.replace(/<a class="brand"[\s\S]*?<\/a>/g, "").replace(/<[^>]*data-brand="name"[^>]*>[^<]*/g, "").replace(/<[^>]*>/g, "").match(/eduEnroll/);
  if (loose) problems.push(`${f}  school name typed in: use <span data-brand="name">`);
});
console.log(problems.length ? problems.join("\n") + `\n\n${problems.length} to fix` : `Styles are fine: ${defined.size} tokens, ${css.length} stylesheets, ${pages.length} pages`);
process.exit(problems.length ? 1 : 0);
