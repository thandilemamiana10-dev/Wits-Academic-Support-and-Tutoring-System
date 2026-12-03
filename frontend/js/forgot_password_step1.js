// WASTS forgot password, step 1 of 3: ask for a code
// Needs auth.js (imported below), which talks to the backend.

import { Auth, clearErrors, showError, showFormMessage } from "./auth.js";

const form = document.getElementById("forgot-form");
const studentNumber = document.getElementById("student-number");
const sendButton = document.getElementById("send-button");

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearErrors(form);

  const number = studentNumber.value.trim();

  if (number === "") {
    showError(studentNumber, "Enter your student number.");
    studentNumber.focus();
    return;
  }
  if (!/^\d{7}$/.test(number)) {
    showError(studentNumber, "Your student number must be exactly 7 digits, with no spaces.");
    studentNumber.focus();
    return;
  }

  sendButton.disabled = true;
  sendButton.textContent = "Sending...";

  const result = await Auth.requestResetCode(number);

  if (!result.ok) {
    // For example: "This student number is not registered."
    if (result.field) {
      showError(studentNumber, result.error);
      studentNumber.focus();
    } else {
      showFormMessage(form, result.error);
    }
    sendButton.disabled = false;
    sendButton.textContent = "Send code";
    return;
  }

  // The code is on its way. Step 2 needs to know which student this is.
  sessionStorage.setItem("wasts:reset-student", number);
  window.location.href = "forgot_password_step2.html";
});