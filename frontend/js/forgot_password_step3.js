// WASTS forgot password, step 3 of 3: choose a new password
// Needs auth.js (imported below), which talks to the backend.

import { Auth, clearErrors, showError, showFormMessage } from "./auth.js";

const form = document.getElementById("reset-form");
const newPassword = document.getElementById("new-password");
const confirmPassword = document.getElementById("confirm-password");
const saveButton = document.getElementById("save-button");
const formSection = document.getElementById("form-section");
const donePanel = document.getElementById("done");
const startAgain = document.getElementById("start-again");

// Without the token from step 2 there is nothing to do here
if (!Auth.getResetToken()) {
  window.location.replace("forgot_password_step1.html");
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearErrors(form);
  startAgain.hidden = true;

  let ok = true;
  let firstBad = null;

  function fail(input, message) {
    showError(input, message);
    if (!firstBad) firstBad = input;
    ok = false;
  }

  if (newPassword.value === "") fail(newPassword, "Create a new password.");
  else if (newPassword.value.length < 8) fail(newPassword, "Your password needs at least 8 characters.");

  if (confirmPassword.value === "") fail(confirmPassword, "Type your new password again to confirm it.");
  else if (confirmPassword.value !== newPassword.value) fail(confirmPassword, "The passwords don't match.");

  if (!ok) {
    firstBad.focus();
    return;
  }

  saveButton.disabled = true;
  saveButton.textContent = "Saving...";

  const result = await Auth.resetPassword(newPassword.value);

  if (result.ok) {
    formSection.hidden = true;
    donePanel.hidden = false;
    document.getElementById("go-login").focus();
    return;
  }

  if (result.field === "new-password") {
    showError(newPassword, result.error);
    newPassword.focus();
  } else {
    showFormMessage(form, result.error);
    // The reset is no longer valid, so the only way forward is to start again
    if (result.expired) startAgain.hidden = false;
  }

  saveButton.disabled = false;
  saveButton.textContent = "Save new password";
});