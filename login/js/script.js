/* ==========================================================================
   GUINHAWA POULTRY SUPPLY — Login interactions
   Vanilla JavaScript only (no libraries, no build step).
   ========================================================================== */

(function () {
  "use strict";

  /* -------------------------------- Login -------------------------------- */

  var form = document.getElementById("loginForm");
  var username = document.getElementById("username");
  var password = document.getElementById("password");
  var toggle = document.getElementById("togglePassword");
  var submitButton = document.getElementById("loginButton");
  var status = document.getElementById("formStatus");
  var capsHint = document.getElementById("caps-hint");
  var remember = document.getElementById("rememberMe");
  var Store = window.GuinhawaStore;

  if (!form || !username || !password || !toggle || !submitButton || !status) {
    return;
  }

  var buttonLabel = submitButton.querySelector(".login-button__label");
  var defaultLabel = buttonLabel ? buttonLabel.textContent : "Login";

  /* ----------------------------- Helpers ------------------------------- */

  function setFieldError(input, message) {
    var field = input.closest(".field");
    if (!field) return;

    var error = field.querySelector(".field__error");

    if (message) {
      field.classList.add("is-invalid");
      input.setAttribute("aria-invalid", "true");
      if (error) error.textContent = message;
    } else {
      field.classList.remove("is-invalid");
      input.removeAttribute("aria-invalid");
      if (error) error.textContent = "";
    }
  }

  function clearStatus() {
    status.textContent = "";
    status.className = "form-status";
  }

  function showStatus(message, type) {
    status.textContent = message;
    status.className = "form-status " + (type || "is-info");
  }

  /* --------------------------- Show / hide ----------------------------- */

  toggle.addEventListener("click", function () {
    var shouldShow = password.type === "password";

    password.type = shouldShow ? "text" : "password";
    toggle.classList.toggle("is-visible", shouldShow);
    toggle.setAttribute("aria-pressed", String(shouldShow));
    toggle.setAttribute(
      "aria-label",
      shouldShow ? "Hide password" : "Show password"
    );

    // Keep the caret at the end when switching back to a text field.
    if (shouldShow) {
      var end = password.value.length;
      try {
        password.setSelectionRange(end, end);
      } catch (error) {
        /* setSelectionRange is not supported by every environment. */
      }
    }
  });

  /* ----------------------------- Caps Lock ----------------------------- */

  function updateCapsLock(event) {
    if (!capsHint) return;

    if (typeof event.getModifierState === "function") {
      capsHint.hidden = !event.getModifierState("CapsLock");
    }
  }

  password.addEventListener("keydown", updateCapsLock);
  password.addEventListener("keyup", updateCapsLock);
  password.addEventListener("blur", function () {
    if (capsHint) capsHint.hidden = true;
  });

  /* ---------------------------- Validation ----------------------------- */

  function validate() {
    var isValid = true;

    if (!username.value.trim()) {
      setFieldError(username, "Enter your email or username.");
      isValid = false;
    } else {
      setFieldError(username, "");
    }

    if (!password.value) {
      setFieldError(password, "Enter your password.");
      isValid = false;
    } else if (password.value.length < 6) {
      setFieldError(password, "Password must be at least 6 characters.");
      isValid = false;
    } else {
      setFieldError(password, "");
    }

    if (!isValid) {
      var firstInvalid = form.querySelector(".field.is-invalid .field__input");
      if (firstInvalid) firstInvalid.focus();
    }

    return isValid;
  }

  [username, password].forEach(function (input) {
    input.addEventListener("input", function () {
      var field = input.closest(".field");

      if (field && field.classList.contains("is-invalid")) {
        setFieldError(input, "");
      }

      if (status.textContent) clearStatus();
    });
  });

  /* ------------------------------ Submit ------------------------------- */

  function resetButton() {
    submitButton.classList.remove("is-loading");
    submitButton.disabled = false;
    submitButton.removeAttribute("aria-busy");
    if (buttonLabel) buttonLabel.textContent = defaultLabel;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearStatus();

    if (!validate()) {
      return;
    }

    submitButton.classList.add("is-loading");
    submitButton.disabled = true;
    submitButton.setAttribute("aria-busy", "true");

    if (buttonLabel) buttonLabel.textContent = "Signing in…";

    var pending =
      Store && typeof Store.login === "function"
        ? Store.login(
            username.value,
            password.value,
            !!(remember && remember.checked)
          )
        : Promise.resolve({
            ok: false,
            message:
              "Sign-in is unavailable. Reload the page and try again.",
          });

    Promise.resolve(pending).then(function (result) {
      if (!result.ok) {
        resetButton();
        setFieldError(password, result.message);
        showStatus(result.message, "is-error");
        password.focus();
        return;
      }

      if (result.mustChangePassword) {
        showStatus(
          "Your temporary password must be replaced before the dashboard opens.",
          "is-info"
        );
        window.setTimeout(function () {
          window.location.href = result.home;
        }, 150);
        return;
      }

      var firstName = String(result.user.name || "there").split(" ")[0];
      showStatus(
        "Welcome back, " +
          firstName +
          "! Opening your " +
          result.user.role +
          " dashboard\u2026",
        "is-info"
      );

      var allowed = {
        Admin: [
          "admin/index.php", "admin/products.php", "admin/inventory.php",
          "admin/stock-in.php", "admin/stock-out.php", "admin/suppliers.php",
          "admin/transactions.php", "admin/attendance.php", "admin/history.php",
          "admin/accounts.php", "admin/reports.php", "admin/settings.php",
          "inventory/index.php",
        ],
        "Inventory Staff": [
          "inventory/index.php", "inventory/products.php", "inventory/inventory.php",
          "inventory/stock-in.php", "inventory/stock-out.php", "inventory/history.php",
          "inventory/attendance.php", "inventory/settings.php",
        ],
        Cashier: [
          "cashier/index.php", "cashier/products.php", "cashier/transactions.php",
          "cashier/attendance.php", "cashier/settings.php",
        ],
      };
      var requested = new URLSearchParams(window.location.search).get("redirect") || "";
      var requestedFile = requested.split("?")[0].replace(/^\/+/, "");
      var permitted = allowed[result.user.role] || [];
      var destination =
        requestedFile && permitted.indexOf(requestedFile) > -1
          ? (window.GuinhawaStore && typeof window.GuinhawaStore.url === "function"
              ? window.GuinhawaStore.url(requested.replace(/^\/+/, ""))
              : window.location.pathname.replace(/\/login(?:\/.*)?$/, "") + "/" + requested.replace(/^\/+/, ""))
          : result.home;

      window.setTimeout(function () {
        window.location.href = destination;
      }, 150);
    });
  });
})();
