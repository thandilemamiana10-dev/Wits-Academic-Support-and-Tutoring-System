import { Auth } from "./auth.js";
import { addMyCourse, getMyCourses } from "./my_courses.js";

const API_BASE = "http://127.0.0.1:8000";

let COURSES = [];
const PAGE_SIZE = 12;
let shown = PAGE_SIZE;
const added = new Set();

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

// Fetches matching courses from the database based on the search box and level
async function fetchCourses() {
  const query = searchInput.value.trim();
  let url = `${API_BASE}/api/courses/search?limit=100`;
  if (query) url += `&q=${encodeURIComponent(query)}`;
  if (level) url += `&level=${level}`;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("HTTP " + response.status);
    const list = await response.json();
    COURSES = list.map(function (c) { return [c.code, c.name]; });
    render();
  } catch (error) {
    console.error("Course search error:", error);
    count.textContent = "We couldn't load courses. Please refresh.";
  }
}

function render() {
  const query = searchInput.value.trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);

  count.textContent = COURSES.length + (COURSES.length === 1 ? " course found" : " courses found");

  if (COURSES.length === 0) {
    results.innerHTML =
      '<div class="empty-state"><h3>No courses match “' + escapeHtml(searchInput.value.trim()) + '”</h3>' +
      "<p>Check the spelling, try just the code (like COMS1015A), or clear the year level.</p></div>";
    moreButton.hidden = true;
    return;
  }

  results.innerHTML = COURSES.slice(0, shown).map(function (course) {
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

  moreButton.hidden = COURSES.length <= shown;
}

results.addEventListener("click", async function (event) {
  const button = event.target.closest("button[data-code]");
  if (!button) return;
  const code = button.dataset.code;
  if (added.has(code)) return;

  button.textContent = "Adding...";
  button.disabled = true;

  const success = await addMyCourse(code);
  
  if (success) {
    added.add(code);
    render();
  } else {
    count.textContent = "We couldn't save that course. Please try again.";
    render();
  }
});

moreButton.addEventListener("click", function () { shown += PAGE_SIZE; render(); });

// Search input: wait 300ms after typing stops before hitting the DB
let debounceTimer;
searchInput.addEventListener("input", function () {
  shown = PAGE_SIZE;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(fetchCourses, 300);
});

// Dropdown logic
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
  fetchCourses(); // Fetch again with the new level filter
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

async function start() {
  count.textContent = "Loading courses...";

  const student = await Auth.currentUser();
  if (!student) {
    window.location.href = "login.html";
    return;
  }

  const myCourses = await getMyCourses();
  myCourses.forEach(function (c) { added.add(c.code); });

  // Initial load
  fetchCourses();
}

start();

// Sign out logic
const signoutBtn = document.getElementById("signout-btn");
if (signoutBtn) {
    signoutBtn.addEventListener("click", () => {
        // Show the confirmation dialog
        if (confirm("Are you sure you want to sign out?")) {
            Auth.signOut(); // Clears the token from sessionStorage
            window.location.href = "login.html"; // Redirect to login
        }
    });
}