import { Auth, clearErrors, showError, showFormMessage } from "./auth.js";

const form = document.getElementById("login-form");
const studentNumber = document.getElementById("student-number");
const password = document.getElementById("password");
const submitButton = form.querySelector("button[type='submit']");

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  clearErrors(form);

  const number = studentNumber.value.trim();
  let ok = true;

  // Validate student number
  if (number === "") {
    showError(studentNumber, "Enter your student number.");
    studentNumber.focus();
    ok = false;
  } else if (!/^\d{7}$/.test(number)) {
    showError(studentNumber, "Your student number must contain exactly 7 digits.");

    if (ok) {
      studentNumber.focus();
    }

    ok = false;
  }

  // Validate password
  if (password.value === "") {
    showError(password, "Enter your password.");

    if (ok) {
      password.focus();
    }

    ok = false;
  }

  if (!ok) {
    return;
  }

  // Disable button while authentication is processing
  submitButton.disabled = true;
  submitButton.textContent = "Signing in...";

  try {

    // Authenticate through FastAPI
    const result = await Auth.signIn(number, password.value);

    if (result.ok) {
      window.location.href = "dashboard.html";
      return;
    }

    // Login failed
    showFormMessage(form, result.error);

    password.value = "";
    password.focus();

  } catch (error) {

    console.error("Login error:", error);

    showFormMessage(
      form,
      "Something went wrong. Please try again."
    );

  }

  // Restore the button
  submitButton.disabled = false;
  submitButton.textContent = "Sign in";

});