const signInButton = document.getElementById("signIn");
const signUpButton = document.getElementById("signUp");
const container = document.getElementById("container");

if (signUpButton && container) {
    signUpButton.addEventListener("click", function () {
        container.classList.add("right-panel-active");
    });
}
if (signInButton && container) {
    signInButton.addEventListener("click", function () {
        container.classList.remove("right-panel-active");
    });
}

function showError(el, msg) {
    if (!el) return;
    el.textContent = msg || "";
    el.style.display = msg ? "block" : "none";
}

function ensureToastContainer() {
    var id = "authToastContainer";
    var el = document.getElementById(id);
    if (el) return el;
    el = document.createElement("div");
    el.id = id;
    el.className = "auth-toast-container";
    document.body.appendChild(el);
    return el;
}

function showToast(message, type) {
    if (!message) return;
    var container = ensureToastContainer();
    var toast = document.createElement("div");
    toast.className = "auth-toast " + (type || "info");
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(-4px)";
        setTimeout(function () { toast.remove(); }, 220);
    }, 3200);
}

function setButtonLoading(button, loading, loadingText) {
    if (!button) return;
    if (loading) {
        if (!button.dataset.originalText) {
            button.dataset.originalText = button.textContent || "";
        }
        button.disabled = true;
        button.textContent = loadingText || "Please wait...";
        return;
    }
    button.disabled = false;
    if (button.dataset.originalText) {
        button.textContent = button.dataset.originalText;
    }
}

function validateStrongPassword(password) {
    if (!password || password.length < 8) {
        return "Password must be at least 8 characters.";
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
        return "Password must contain uppercase, lowercase, and a number.";
    }
    return "";
}

function initPasswordToggles() {
    var buttons = document.querySelectorAll(".password-toggle");
    buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
            var targetId = btn.getAttribute("data-target");
            if (!targetId) return;
            var input = document.getElementById(targetId);
            if (!input) return;
            var isPassword = input.type === "password";
            input.type = isPassword ? "text" : "password";
            var icon = btn.querySelector("i");
            if (icon) {
                icon.className = isPassword ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
            }
            btn.setAttribute("aria-pressed", isPassword ? "true" : "false");
            btn.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
        });
    });
}

initPasswordToggles();

function resolvePostLoginRedirect(user, loginEmail) {
    var email = (user && user.email ? String(user.email) : (loginEmail || "")).toLowerCase();
    var role = user && user.role ? String(user.role).toLowerCase() : "";
    try {
        var params = new URLSearchParams(window.location.search || "");
        var next = (params.get("next") || "").trim();
        // Prevent open redirects; only allow local html pages.
        if (next && !/^https?:\/\//i.test(next) && /^[a-zA-Z0-9_\-./]+\.html$/.test(next)) {
            return next;
        }
    } catch (e) {}
    if (role === "medical") {
        return "emergency-team/emergency-team-portal.html";
    }
    if (role === "admin" || role === "operator") {
        return "roles-pages-admin/admin.html";
    }
    return "roles/user.html";
}

if (window.CrisisControlAPI) {
    var signInForm = document.getElementById("signInForm");
    var signUpForm = document.getElementById("signUpForm");
    var signInError = document.getElementById("signInError");
    var signUpError = document.getElementById("signUpError");
    var signInSubmitBtn = signInForm ? signInForm.querySelector("button[type='submit']") : null;
    var signUpSubmitBtn = signUpForm ? signUpForm.querySelector("button[type='submit']") : null;

    if (signInForm) {
        signInForm.addEventListener("submit", function (e) {
            e.preventDefault();
            showError(signInError, "");
            var email = document.getElementById("signInEmail").value.trim().toLowerCase();
            var password = document.getElementById("signInPassword").value;
            if (!email || !password) {
                showError(signInError, "Email and password are required.");
                return;
            }
            setButtonLoading(signInSubmitBtn, true, "Signing in...");
            window.CrisisControlAPI.post("auth/login", { email: email, password: password })
                .then(function (res) {
                    if (res.data && res.data.token) {
                        try { localStorage.setItem("crisis_token", res.data.token); } catch (x) {}
                        window.CrisisControlAPI.token = res.data.token;
                        if (res.data.user) {
                            try {
                                localStorage.setItem("crisis_user", JSON.stringify(res.data.user));
                                if (res.data.user.preferred_lang) localStorage.setItem("lang", res.data.user.preferred_lang);
                                if (res.data.user.preferred_theme) localStorage.setItem("theme", res.data.user.preferred_theme);
                            } catch (x) {}
                        }
                        showToast("Login successful.", "success");
                        window.location.href = resolvePostLoginRedirect(res.data.user || null, email);
                    }
                })
                .catch(function (err) {
                    showError(signInError, err && err.message ? err.message : "Login failed.");
                    showToast(err && err.message ? err.message : "Login failed.", "error");
                })
                .finally(function () {
                    setButtonLoading(signInSubmitBtn, false);
                });
        });
    }

    if (signUpForm) {
        signUpForm.addEventListener("submit", function (e) {
            e.preventDefault();
            showError(signUpError, "");
            var name = document.getElementById("signUpName").value.trim();
            var email = document.getElementById("signUpEmail").value.trim().toLowerCase();
            var password = document.getElementById("signUpPassword").value;
            if (!name || !email || !password) {
                showError(signUpError, "Name, email and password are required.");
                return;
            }
            var passwordMessage = validateStrongPassword(password);
            if (passwordMessage) {
                showError(signUpError, passwordMessage);
                return;
            }
            setButtonLoading(signUpSubmitBtn, true, "Creating...");
            window.CrisisControlAPI.post("auth/register", {
                full_name: name,
                email: email,
                password: password
            })
                .then(function () {
                    showError(signUpError, "");
                    showToast("Account created and saved to database.", "success");
                    container.classList.remove("right-panel-active");
                    if (signInError) showError(signInError, "Account created. You can sign in now.");
                    signUpForm.reset();
                })
                .catch(function (err) {
                    var msg = err && err.message ? err.message : "Registration failed.";
                    showError(signUpError, msg);
                    showToast(msg, "error");
                })
                .finally(function () {
                    setButtonLoading(signUpSubmitBtn, false);
                });
        });
    }

    var forgotLink = document.getElementById("forgotPasswordLink");
    var forgotPanel = document.getElementById("forgotPasswordPanel");
    var forgotEmail = document.getElementById("forgotEmail");
    var forgotStatus = document.getElementById("forgotStatus");
    var requestResetBtn = document.getElementById("requestResetBtn");
    var resetTokenInput = document.getElementById("resetToken");
    var resetNewPasswordInput = document.getElementById("resetNewPassword");
    var resetPasswordBtn = document.getElementById("resetPasswordBtn");

    function showForgotStatus(message, isError) {
        if (!forgotStatus) return;
        forgotStatus.style.display = message ? "block" : "none";
        forgotStatus.style.color = isError ? "#c00" : "#0a7f3f";
        forgotStatus.textContent = message || "";
    }

    if (forgotLink && forgotPanel) {
        forgotLink.addEventListener("click", function (e) {
            e.preventDefault();
            var open = forgotPanel.style.display === "block";
            forgotPanel.style.display = open ? "none" : "block";
            if (!open && forgotEmail && signInForm) {
                var signInEmail = document.getElementById("signInEmail");
                if (signInEmail && signInEmail.value && !forgotEmail.value) {
                    forgotEmail.value = signInEmail.value.trim();
                }
            }
            showForgotStatus("", false);
        });
    }

    if (requestResetBtn) {
        requestResetBtn.addEventListener("click", function () {
            showForgotStatus("", false);
            var email = forgotEmail ? forgotEmail.value.trim() : "";
            if (!email) {
                showForgotStatus("Please enter your email first.", true);
                return;
            }

            window.CrisisControlAPI.post("auth/forgot-password", { email: email })
                .then(function (res) {
                    var msg = (res && res.data && res.data.message) ? res.data.message : "Reset request accepted.";
                    var token = (res && res.data && res.data.debug_reset_token) ? String(res.data.debug_reset_token) : "";
                    if (token && resetTokenInput && !resetTokenInput.value) {
                        resetTokenInput.value = token;
                        msg += " (Local debug token auto-filled)";
                    }
                    showForgotStatus(msg, false);
                })
                .catch(function (err) {
                    showForgotStatus(err && err.message ? err.message : "Could not process reset request.", true);
                });
        });
    }

    if (resetPasswordBtn) {
        resetPasswordBtn.addEventListener("click", function () {
            showForgotStatus("", false);
            var token = resetTokenInput ? resetTokenInput.value.trim() : "";
            var newPassword = resetNewPasswordInput ? resetNewPasswordInput.value : "";
            if (!token || !newPassword) {
                showForgotStatus("Token and new password are required.", true);
                return;
            }
            var resetPasswordMessage = validateStrongPassword(newPassword);
            if (resetPasswordMessage) {
                showForgotStatus(resetPasswordMessage, true);
                return;
            }

            window.CrisisControlAPI.post("auth/reset-password", {
                token: token,
                new_password: newPassword
            })
                .then(function () {
                    showForgotStatus("Password updated successfully. You can sign in now.", false);
                    if (resetNewPasswordInput) resetNewPasswordInput.value = "";
                    if (resetTokenInput) resetTokenInput.value = "";
                    if (document.getElementById("signInPassword")) {
                        document.getElementById("signInPassword").focus();
                    }
                })
                .catch(function (err) {
                    showForgotStatus(err && err.message ? err.message : "Password reset failed.", true);
                });
        });
    }
}
