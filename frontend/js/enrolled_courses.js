import { Auth } from "./auth.js";
import { getMyCourses, removeMyCourse } from "./my_courses.js";

document.addEventListener("DOMContentLoaded", async function () {
    const student = await Auth.currentUser();
    if (!student) {
        window.location.href = "login.html";
        return;
    }

    await loadCourses();
});



async function loadCourses() {
    const grid = document.getElementById("course-grid");
    const addTile = grid.querySelector(".add-course");
    const emptyNote = document.getElementById("courses-empty");

    const container = document.getElementById("courses-container");
    // Clear out any previously drawn cards (except the Add tile)
    grid.querySelectorAll(".course-card").forEach(c => c.remove());

    const courses = await getMyCourses();
    emptyNote.hidden = courses.length > 0;

        courses.forEach(function (course) {
        const card = document.createElement("article");
        card.className = "course-card";

        const code = document.createElement("p");
        code.className = "course-code";
        code.textContent = course.code;

        const name = document.createElement("h3");
        name.textContent = course.name;

        // --- LATEST MARK & TARGET MARK (Read-Only) ---
        const current = course.currentMark !== null && course.currentMark !== undefined ? course.currentMark : "–";
        const targetVal = course.targetMark !== null && course.targetMark !== undefined ? course.targetMark : "–";
        const percentage = course.currentMark ? Math.min(course.currentMark, 100) : 0;

        const row = document.createElement("div");
        row.className = "course-row";
        row.innerHTML = `<span>Current mark</span><span>${current === "–" ? "–" : current + "%"}</span>`;

        const progress = document.createElement("div");
        progress.className = "progress";
        progress.setAttribute("aria-hidden", "true");
        progress.innerHTML = `<span style="width: ${percentage}%"></span>`;

        const target = document.createElement("p");
        target.className = "course-target";
        target.textContent = `Target mark: ${targetVal === "–" ? "–" : targetVal + "%"}`;
        target.style.marginBottom = "1rem"; // Adds space before the footer row

        // --- FOOTER ROW ---
        const footerRow = document.createElement("div");
        footerRow.style.display = "flex";
        footerRow.style.justifyContent = "space-between"; 
        footerRow.style.alignItems = "center";           
        footerRow.style.marginTop = "auto"; // Pushes footer to bottom if cards are flex

        // 1. Remove Button (Left)
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "text-link";
        removeBtn.textContent = "Remove";
        removeBtn.style.background = "none";
        removeBtn.style.border = "none";
        removeBtn.style.cursor = "pointer";
        removeBtn.style.padding = "0";
        removeBtn.style.color = "#b42318"; 
        
        removeBtn.addEventListener("click", async function () {
            if (!confirm(`Are you sure you want to remove ${course.code}?`)) return;
            removeBtn.textContent = "Removing...";
            const success = await removeMyCourse(course.id);
            if (success) {
                card.remove();
                const remaining = grid.querySelectorAll(".course-card").length;
                emptyNote.hidden = remaining > 0;
            } else {
                removeBtn.textContent = "Error. Try again.";
            }
        });

        // 2. View Course Button (Right)
        const link = document.createElement("a");
        link.className = "btn-view"; 
        link.href = "course.html?id=" + course.id + "&code=" + encodeURIComponent(course.code);
        link.textContent = "View course →"; 

        footerRow.append(removeBtn, link);

        // Append everything to the card
        card.append(code, name, row, progress, target, footerRow);
        grid.insertBefore(card, addTile);
    });

     container.style.opacity = "1";

}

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

