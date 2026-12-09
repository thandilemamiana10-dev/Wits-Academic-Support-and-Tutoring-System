import { Auth } from "./auth.js";
import { getMyCourses } from "./my_courses.js";

document.addEventListener("DOMContentLoaded", async function () {
    const studentName = document.getElementById("student-name");

    try {
        const student = await Auth.currentUser();

        // If there is no valid logged-in student, return to login
        if (!student) {
            window.location.href = "login.html";
            return;
        }

        studentName.textContent = `${student.first_name} ${student.last_name}`;

        // AWAIT the courses from the database before showing them
        await showCourses();

    } catch (error) {
        console.error("Dashboard error:", error);
        studentName.textContent = "Student";
    }
});

// Shows a card for every course the student has added, before the "Add a course" tile
// Notice this is now an 'async' function
async function showCourses() {
    const grid = document.getElementById("course-grid");
    const addTile = grid.querySelector(".add-course");
    const emptyNote = document.getElementById("courses-empty");

    // Fetch from the database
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

        const link = document.createElement("a");
        link.className = "btn-view"; 
        link.href = "course.html?id=" + course.id + "&code=" + encodeURIComponent(course.code);
        link.textContent = "View course →"; 

        card.append(code, name, row, progress, target, link);
        grid.insertBefore(card, addTile);
    });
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