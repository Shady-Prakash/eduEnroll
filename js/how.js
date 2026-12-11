/* eduEnroll – How it works (how-it-works.html): term dates and the figures the page quotes, from the data */
"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const says = { running: ["In progress", "success"], open: ["Open for registration", "primary"], later: ["Plan ahead", "accent"] };
  const box = document.getElementById("term-dates");
  box.innerHTML = '<div class="table-wrap"><table><caption class="visually-hidden">Term dates</caption><thead><tr><th scope="col">Term</th><th scope="col">Starts</th><th scope="col">Ends</th><th scope="col">Status</th></tr></thead><tbody>' +
    TERMS.filter(function (t) { return termState(t) !== "finished"; }).map(function (t) {
      const s = says[termState(t)];
      return "<tr><td>" + t.name + "</td><td>" + formatDate(t.starts) + "</td><td>" + formatDate(t.ends) + '</td><td><span class="badge badge--' + s[1] + '">' + s[0] + "</span></td></tr>";
    }).join("") + "</tbody></table></div>";
  stackTables(box);
  document.querySelectorAll("[data-load-usual]").forEach(function (el) { el.textContent = LOAD.usual; });
  document.querySelectorAll("[data-load-most]").forEach(function (el) { el.textContent = LOAD.most; });
});
