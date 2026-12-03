// WASTS course search. Sample data for the UI preview only.
// Next step: replace COURSES with a call to GET /api/courses?q=...&level=...

const COURSES = [
  ["ACCN1006A", "Accounting I"], ["ACCN2002A", "Financial Accounting II"], ["ACCN3013A", "Taxation III"],
  ["APPM1005A", "Computational Mathematics I"], ["APPM2021A", "Mathematical Methods and Modelling II"],
  ["BIOL1000A", "Introductory Life Sciences I"], ["CHEM1012A", "Chemistry I"], ["CHEM2038A", "Chemistry IIA (Major)"],
  ["COMS1015A", "Basic Computer Organisation I"], ["COMS1016A", "Discrete Computational Structures I"],
  ["COMS1017A", "Introduction to Data Structures and Algorithms I"], ["COMS1018A", "Introduction to Algorithms and Programming I"],
  ["COMS2002A", "Database Fundamentals II"], ["COMS2014A", "Computer Networks II"], ["COMS3002A", "Software Engineering III"],
  ["COMS3007A", "Machine Learning III"], ["COMS4033A", "Artificial Intelligence IV"], ["COMS7044A", "Artificial Intelligence"],
  ["ECON1012A", "Economics IA – Microeconomics"], ["ECON1014A", "Economics IB – Macroeconomics"],
  ["ELEN2020A", "Software Development I"], ["ENGL1001A", "English Literatures in Context I"],
  ["INFO1004A", "Fundamentals of Information Systems"], ["LAWS1011A", "Introduction to Law"],
  ["MATH1034A", "Algebra I"], ["MATH1036A", "Calculus I"], ["MATH2019A", "Linear Algebra II"],
  ["PHYS1000A", "Physics I (Major)"], ["PSYC1010A", "Psychology I"], ["STAT1003A", "Mathematical Statistics I"],
  ["STAT3033A", "Statistical Elements of Machine Learning III"], ["WFTV1001A", "Visual Storytelling IA"]
];

const PAGE_SIZE = 12;
let shown = PAGE_SIZE;
// Courses the student already has. Preview seed only: the real page will load these from the backend.
const added = new Set(["COMS1015A", "MATH1036A"]);

const searchInput = document.getElementById("search");
const levelBtn = document.getElementById("level-btn");
const levelList = document.getElementById("level-list");
const levelLabel = document.getElementById("level-label");
const levelOptions = Array.from(levelList.querySelectorAll("li"));
let level = "";
const results = document.getElementById("results");
const count = document.getElementById("count");
const moreButton = document.getElementById("more");

const LEVEL_NAMES = { 1: "1st year", 2: "2nd year", 3: "3rd year", 4: "Honours" };

// The first digit of the code is the year level (5 and above are postgraduate)
function levelOf(code) { return Math.min(Number(code[4]), 5); }
function levelName(code) { return LEVEL_NAMES[levelOf(code)] || "Postgraduate"; }

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

function highlight(text, terms) {
  let out = escapeHtml(text);
  terms.forEach(function (term) {
    const safe = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp("(" + safe + ")", "ig"), "<mark>$1</mark>");
  });
  return out;
}

function render() {
  const query = searchInput.value.trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);

  const matches = COURSES.filter(function (course) {
    if (level && String(levelOf(course[0])) !== level) return false;
    const haystack = (course[0] + " " + course[1]).toLowerCase();
    return terms.every(function (t) { return haystack.includes(t); });
  });

  // Codes that start with what was typed come first
  if (query) {
    matches.sort(function (a, b) {
      return Number(b[0].toLowerCase().startsWith(query)) - Number(a[0].toLowerCase().startsWith(query));
    });
  }

  count.textContent = matches.length + (matches.length === 1 ? " course found" : " courses found");

  if (matches.length === 0) {
    results.innerHTML =
      '<div class="empty-state"><h3>No courses match “' + escapeHtml(searchInput.value.trim()) + '”</h3>' +
      "<p>Check the spelling, try just the code (like COMS1015A), or clear the year level.</p></div>";
    moreButton.hidden = true;
    return;
  }

  results.innerHTML = matches.slice(0, shown).map(function (course) {
    const code = course[0];
    const isAdded = added.has(code);
    return (
      '<article class="course-card">' +
        '<p class="course-code">' + highlight(code, terms) + "</p>" +
        "<h3>" + highlight(course[1], terms) + "</h3>" +
        '<span class="tag">' + levelName(code) + "</span>" +
        '<button class="btn btn-small' + (isAdded ? " btn-ghost" : "") + '" type="button" data-code="' + code + '"' + (isAdded ? " disabled" : "") + ">" +
          (isAdded ? "✓ Already added" : "Add to my courses") +
        "</button>" +
      "</article>"
    );
  }).join("");

  moreButton.hidden = matches.length <= shown;
}

results.addEventListener("click", function (event) {
  const button = event.target.closest("button[data-code]");
  if (!button) return;
  const code = button.dataset.code;
  // A student can only add a course once
  if (added.has(code)) return;
  added.add(code);
  render();
});

moreButton.addEventListener("click", function () { shown += PAGE_SIZE; render(); });
searchInput.addEventListener("input", function () { shown = PAGE_SIZE; render(); });
// Year level dropdown: the list opens on click and the chosen level stays highlighted
function openLevels() {
  levelList.hidden = false;
  levelBtn.setAttribute("aria-expanded", "true");
  levelList.querySelector('[aria-selected="true"]').focus();
}

function closeLevels(returnFocus) {
  levelList.hidden = true;
  levelBtn.setAttribute("aria-expanded", "false");
  if (returnFocus) levelBtn.focus();
}

function chooseLevel(option) {
  level = option.dataset.value;
  levelLabel.textContent = option.textContent;
  levelOptions.forEach(function (o) { o.setAttribute("aria-selected", String(o === option)); });
  closeLevels(true);
  shown = PAGE_SIZE;
  render();
}

levelBtn.addEventListener("click", function () { levelList.hidden ? openLevels() : closeLevels(false); });
levelList.addEventListener("click", function (e) { const o = e.target.closest("li"); if (o) chooseLevel(o); });
levelList.addEventListener("keydown", function (e) {
  const i = levelOptions.indexOf(document.activeElement);
  if (e.key === "ArrowDown") { e.preventDefault(); levelOptions[Math.min(i + 1, levelOptions.length - 1)].focus(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); levelOptions[Math.max(i - 1, 0)].focus(); }
  else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (i >= 0) chooseLevel(levelOptions[i]); }
  else if (e.key === "Escape") { closeLevels(true); }
  else if (e.key === "Tab") { closeLevels(false); }
});
document.addEventListener("click", function (e) {
  if (!e.target.closest("#level-dropdown")) closeLevels(false);
});

render();