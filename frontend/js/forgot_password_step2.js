// WASTS forgot password, step 2 of 3: enter the code from the email
// Needs auth.js (imported below), which talks to the backend.

import { Auth, clearErrors, showError, showFormMessage } from "./auth.js";

const form = document.getElementById("code-form");
const studentNumber = document.getElementById("student-number");
const code = document.getElementById("code");
const verifyButton = document.getElementById("verify-button");

// Step 1 saved the student number, so the student does not have to type it again
const savedNumber = sessionStorage.getItem("wasts:reset-student");
if (savedNumber) {
  studentNumber.value = savedNumber;
  code.focus();
} else {
  studentNumber.focus();
}

// Only digits, and no more than 6 (this also cleans up a pasted "123 456")
code.addEventListener("input", function () {
  code.value = code.value.replace(/\D/g, "").slice(0, 6);
});

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearErrors(form);

  const number = studentNumber.value.trim();
  const sixDigits = code.value.replace(/\s/g, "");

  let ok = true;
  let firstBad = null;

  function fail(input, message) {
    showError(input, message);
    if (!firstBad) firstBad = input;
    ok = false;
  }

  if (number === "") fail(studentNumber, "Enter your student number.");
  else if (!/^\d{7}$/.test(number)) fail(studentNumber, "Your student number must be exactly 7 digits, with no spaces.");

  if (sixDigits === "") fail(code, "Enter the 6-digit code from your email.");
  else if (!/^\d{6}$/.test(sixDigits)) fail(code, "The code is 6 digits long.");

  if (!ok) {
    firstBad.focus();
    return;
  }

  verifyButton.disabled = true;
  verifyButton.textContent = "Checking...";

  const result = await Auth.verifyResetCode(number, sixDigits);

  if (result.ok) {
    // The code has been used up. On to step 3, where the student chooses a new password.
    sessionStorage.setItem("wasts:reset-student", number);
    window.location.href = "forgot_password_step3.html";
    return;
  }

  if (result.field === "code") {
    showError(code, result.error);
    code.value = "";
    code.focus();
  } else if (result.field) {
    showError(studentNumber, result.error);
    studentNumber.focus();
  } else {
    showFormMessage(form, result.error);
  }

  verifyButton.disabled = false;
  verifyButton.textContent = "Verify code";
});