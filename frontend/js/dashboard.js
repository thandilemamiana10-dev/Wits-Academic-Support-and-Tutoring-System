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

        showCourses(student.student_number);

    } catch (error) {
        console.error("Dashboard error:", error);
        studentName.textContent = "Student";
    }

});


// Shows a card for every course the student has added, before the "Add a course" tile
function showCourses(studentNumber) {
    const grid = document.getElementById("course-grid");
    const addTile = grid.querySelector(".add-course");
    const emptyNote = document.getElementById("courses-empty");

    const courses = getMyCourses(studentNumber);
    emptyNote.hidden = courses.length > 0;

    courses.forEach(function (course) {
        const card = document.createElement("article");
        card.className = "course-card";

        const code = document.createElement("p");
        code.className = "course-code";
        code.textContent = course.code;

        const name = document.createElement("h3");
        name.textContent = course.name;

        // No marks yet, so dashes are shown instead of made-up numbers
        const row = document.createElement("div");
        row.className = "course-row";
        row.innerHTML = "<span>Latest mark</span><span>–</span>";

        const progress = document.createElement("div");
        progress.className = "progress";
        progress.setAttribute("aria-hidden", "true");
        progress.innerHTML = '<span style="width: 0%"></span>';

        const target = document.createElement("p");
        target.className = "course-target";
        target.textContent = "Target mark: –";

        const link = document.createElement("a");
        link.className = "text-link";
        link.href = "course.html?code=" + encodeURIComponent(course.code);
        link.textContent = "View course";

        card.append(code, name, row, progress, target, link);
        grid.insertBefore(card, addTile);
    });
}