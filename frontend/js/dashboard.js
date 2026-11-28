import { Auth } from "./auth.js";

document.addEventListener("DOMContentLoaded", async function () {

    const studentName = document.getElementById("student-name");

    try {
        const student = await Auth.currentUser();

        // If there is no valid logged-in student, return to login
        if (!student) {
            window.location.href = "login.html";
            return;
        }

        // Retrieve the student's name from the backend
        const firstName = student.first_name;
        const lastName = student.last_name;

        studentName.textContent = `${firstName} ${lastName}`;

    } catch (error) {
        console.error("Dashboard error:", error);
        studentName.textContent = "Student";
    }

});