const Auth = (function () {

  // Where the FastAPI backend runs. Change this when the backend is hosted online.
  const API_URL = "http://127.0.0.1:8000/api/auth";
  const TOKEN_KEY = "wasts:token";
  const RESET_TOKEN_KEY = "wasts:reset-token";

  // The backend names fields like student_number. The HTML ids use hyphens.
  const FIELD_IDS = {
    student_number: "student-number",
    first_name: "first-name",
    last_name: "last-name",
    contact_number: "contact-number",
    email: "email",
    password: "password",
    code: "code",
    new_password: "new-password"
  };

  // Turns an error from the API into { field, error } for the form.
  // The API sends errors in two shapes:
  //   409 / 401:  { "field": "student_number", "message": "..." }
  //   422:        [ { "loc": ["body", "student_number"], "msg": "Value error, ..." }, ... ]
  function readError(result, fallback) {
    const detail = result && result.detail;

    if (detail && !Array.isArray(detail) && typeof detail === "object") {
      return {
        field: FIELD_IDS[detail.field] || undefined,
        error: detail.message || fallback
      };
    }

    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      const name = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : undefined;
      return {
        field: FIELD_IDS[name] || undefined,
        error: String(first.msg || fallback).replace(/^Value error, /, "")
      };
    }

    return { error: typeof detail === "string" ? detail : fallback };
  }

  const SERVER_PROBLEM = "Something went wrong on our side. Please try again in a moment.";


  // Register a student using the FastAPI backend
  async function createAccount(data) {
    try {
      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          student_number: data.studentNumber,
          first_name: data.firstName,
          last_name: data.lastName,
          contact_number: data.phone,
          email: data.email,
          password: data.password
        })
      });

      // If the server sent something that isn't JSON, carry on with an empty result
      const result = await response.json().catch(function () { return {}; });

      if (response.status >= 500) {
        return { ok: false, error: SERVER_PROBLEM };
      }

      if (!response.ok) {
        const problem = readError(result, "Registration failed. Please check your details.");
        return { ok: false, field: problem.field, error: problem.error };
      }

      return { ok: true };

    } catch (error) {
      console.error("Registration error:", error);

      return {
        ok: false,
        error: "We couldn't connect to the server. Please try again."
      };
    }
  }


  // Sign in a student using their student number and password
  async function signIn(studentNumber, password) {
    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          student_number: studentNumber,
          password: password
        })
      });

      const result = await response.json().catch(function () { return {}; });

      if (response.status >= 500) {
        return { ok: false, error: SERVER_PROBLEM };
      }

      if (!response.ok) {
        const problem = readError(result, "Your student number or password is incorrect.");
        return { ok: false, error: problem.error };
      }

      sessionStorage.setItem(TOKEN_KEY, result.access_token);

      return {
        ok: true,
        student: result.student
      };

    } catch (error) {
      console.error("Login error:", error);

      return {
        ok: false,
        error: "We couldn't connect to the server. Please try again."
      };
    }
  }


  // Get the currently signed-in student's details
  async function currentUser() {
    const token = getToken();

    if (!token) {
      return null;
    }

    try {
      const response = await fetch(`${API_URL}/me`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (!response.ok) {
        // Only forget the token when the server says it is no longer valid (401)
        if (response.status === 401) {
          signOut();
        }
        return null;
      }

      return await response.json();

    } catch (error) {
      console.error("Current user error:", error);
      return null;
    }
  }


  // Ask the server to email a password reset code to the student's email address
  async function requestResetCode(studentNumber) {
    try {
      const response = await fetch(`${API_URL}/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          student_number: studentNumber
        })
      });

      const result = await response.json().catch(function () { return {}; });

      if (response.status >= 500) {
        return { ok: false, error: SERVER_PROBLEM };
      }

      if (!response.ok) {
        const problem = readError(result, "We couldn't send a code. Please check your student number.");
        return { ok: false, field: problem.field, error: problem.error };
      }

      // The server gives the same message whether or not the student number has an account
      return { ok: true, message: result.message };

    } catch (error) {
      console.error("Reset code error:", error);

      return {
        ok: false,
        error: "We couldn't connect to the server. Please try again."
      };
    }
  }


  // Check the 6-digit code the student received by email.
  // If it is correct, the server gives back a short-lived token that allows choosing a new password.
  async function verifyResetCode(studentNumber, code) {
    try {
      const response = await fetch(`${API_URL}/verify-reset-code`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          student_number: studentNumber,
          code: code
        })
      });

      const result = await response.json().catch(function () { return {}; });

      if (response.status >= 500) {
        return { ok: false, error: SERVER_PROBLEM };
      }

      if (!response.ok) {
        const problem = readError(result, "That code is incorrect or has expired.");
        return { ok: false, field: problem.field, error: problem.error };
      }

      sessionStorage.setItem(RESET_TOKEN_KEY, result.reset_token);

      return { ok: true };

    } catch (error) {
      console.error("Verify code error:", error);

      return {
        ok: false,
        error: "We couldn't connect to the server. Please try again."
      };
    }
  }


  // The token from a correct reset code (used on the "new password" page)
  function getResetToken() {
    return sessionStorage.getItem(RESET_TOKEN_KEY);
  }


  function clearResetToken() {
    sessionStorage.removeItem(RESET_TOKEN_KEY);
  }


  // Save a new password. This only works with the token from a correct reset code (step 2).
  async function resetPassword(newPassword) {
    const token = getResetToken();

    if (!token) {
      return { ok: false, expired: true, error: "This reset has expired. Please start again." };
    }

    try {
      const response = await fetch(`${API_URL}/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          reset_token: token,
          new_password: newPassword
        })
      });

      const result = await response.json().catch(function () { return {}; });

      if (response.status >= 500) {
        return { ok: false, error: SERVER_PROBLEM };
      }

      if (!response.ok) {
        const problem = readError(result, "We couldn't change your password. Please try again.");
        // A 400 with no field means the token is no longer valid
        return { ok: false, field: problem.field, error: problem.error, expired: response.status === 400 && !problem.field };
      }

      // Everything from the reset is finished with
      clearResetToken();
      sessionStorage.removeItem("wasts:reset-student");

      return { ok: true, message: result.message };

    } catch (error) {
      console.error("Reset password error:", error);

      return {
        ok: false,
        error: "We couldn't connect to the server. Please try again."
      };
    }
  }


  // Sign out the student
  function signOut() {
    sessionStorage.removeItem(TOKEN_KEY);
  }


  // Get the saved authentication token
  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY);
  }


  return {
    createAccount: createAccount,
    signIn: signIn,
    currentUser: currentUser,
    requestResetCode: requestResetCode,
    verifyResetCode: verifyResetCode,
    getResetToken: getResetToken,
    clearResetToken: clearResetToken,
    resetPassword: resetPassword,
    signOut: signOut,
    getToken: getToken
  };

})();


// ==========================================
// SHARED FORM HELPERS
// ==========================================

// Display an error underneath an input
function showError(input, message) {
  const box = document.getElementById(input.id + "-error");

  input.setAttribute("aria-invalid", "true");

  if (box) {
    box.textContent = message;
    box.hidden = false;
    input.setAttribute("aria-describedby", box.id);
  }
}


// Clear validation errors from a form
function clearErrors(form) {
  form.querySelectorAll(".field-error").forEach(function (box) {
    box.hidden = true;
    box.textContent = "";
  });

  form.querySelectorAll("input").forEach(function (input) {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  });

  const message = form.querySelector(".form-message");

  if (message) {
    message.hidden = true;
    message.textContent = "";
  }
}


// Display a general form message
function showFormMessage(form, text) {
  const message = form.querySelector(".form-message");

  if (message) {
    message.textContent = text;
    message.hidden = false;
  }
}


// ==========================================
// PASSWORD VISIBILITY CONTROLS
// ==========================================

function setupPasswordToggles() {
  document.querySelectorAll("[data-toggle]").forEach(function (button) {

    button.addEventListener("click", function () {
      const input = document.getElementById(button.dataset.toggle);

      if (!input) {
        return;
      }

      const showing = input.type === "text";

      input.type = showing ? "password" : "text";

      button.textContent = showing ? "Show" : "Hide";

      button.setAttribute("aria-pressed", String(!showing));
    });

  });
}

setupPasswordToggles();
export { Auth, clearErrors, showError, showFormMessage };