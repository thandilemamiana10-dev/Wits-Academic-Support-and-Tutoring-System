import { Auth, clearErrors, showError, showFormMessage } from "./auth.js";

// Change this if you want to allow other email addresses while testing
const REQUIRED_EMAIL_ENDING = "wits.ac.za";

const form = document.getElementById("signup-form");
const firstName = document.getElementById("first-name");
const lastName = document.getElementById("last-name");
const studentNumber = document.getElementById("student-number");
const email = document.getElementById("email");
const phone = document.getElementById("contact-number");
const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirm-password");
const submitButton = form.querySelector("button[type='submit']");

// Letters, spaces, hyphens and apostrophes (works for names like "Mamiana-Nkosi" or "O'Neil")
const NAME_PATTERN = /^[\p{L}][\p{L} '\-]*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Turns "082 123 4567" or "+27 82 123 4567" into "0821234567".
// Returns null if it doesn't look like a South African number.
function cleanPhone(text) {
  const digits = text.replace(/[\s\-()]/g, "");
  if (/^0\d{9}$/.test(digits)) return digits;
  if (/^\+27\d{9}$/.test(digits)) return "0" + digits.slice(3);
  return null;
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearErrors(form);

  let ok = true;
  let firstBad = null;

  // Records a problem and remembers the first bad field so we can focus it
  function fail(input, message) {
    showError(input, message);
    if (!firstBad) firstBad = input;
    ok = false;
  }

  const first = firstName.value.trim();
  const last = lastName.value.trim();
  const number = studentNumber.value.trim();
  const mail = email.value.trim().toLowerCase();
  const phoneClean = cleanPhone(phone.value); 

  if (first === "") fail(firstName, "Enter your first name.");
  else if (!NAME_PATTERN.test(first)) fail(firstName, "Use letters only for your first name.");

  if (last === "") fail(lastName, "Enter your surname.");
  else if (!NAME_PATTERN.test(last)) fail(lastName, "Use letters only for your surname.");

  if (number === "") fail(studentNumber, "Enter your student number.");
  else if (!/^\d{7}$/.test(number)) fail(studentNumber, "Your student number must be exactly 7 digits, with no spaces.");

  if (mail === "") fail(email, "Enter your Wits student email.");
  else if (!EMAIL_PATTERN.test(mail)) fail(email, "That doesn't look like an email address.");
  else if (!mail.endsWith("@" + REQUIRED_EMAIL_ENDING) && !mail.endsWith("." + REQUIRED_EMAIL_ENDING)) fail(email, "Use your Wits email address (it ends with " + REQUIRED_EMAIL_ENDING + ").");

  if (phone.value.trim() === "") fail(phone, "Enter your contact number.");
  else if (!phoneClean) fail(phone, "Enter a South African number, like 0821234567.");

  if (password.value === "") fail(password, "Create a password.");
  else if (password.value.length < 8) fail(password, "Your password needs at least 8 characters.");

  if (confirmPassword.value === "") fail(confirmPassword, "Type your password again to confirm it.");
  else if (confirmPassword.value !== password.value) fail(confirmPassword, "The passwords don't match.");

  if (!ok) {
    firstBad.focus();
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Creating account...";

  
  const result = await Auth.createAccount({
    firstName: first,
    lastName: last,
    studentNumber: number,
    email: mail,
    phone: phoneClean,
    password: password.value
  });

  if (!result.ok) {
    const problemField = result.field
      ? document.getElementById(result.field)
      : null;

    if (problemField) {
      showError(problemField, result.error);
      problemField.focus();
    } else {
      showFormMessage(form, result.error);
    }

    submitButton.disabled = false;
    submitButton.textContent = "Create account";
    return;
  }

  // Registration succeeded. Now sign in using the same credentials.
  const loginResult = await Auth.signIn(number, password.value);

  if (!loginResult.ok) {
    showFormMessage(
      form,
      "Your account was created, but automatic sign-in failed. Please sign in manually."
    );

    submitButton.disabled = false;
    submitButton.textContent = "Create account";
    return;
  }

  window.location.href = "dashboard.html";
});