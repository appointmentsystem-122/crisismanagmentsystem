(function () {
    "use strict";

    function readStoredUser() {
        try {
            var raw = localStorage.getItem("crisis_user");
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function clearLocalSession() {
        try {
            localStorage.removeItem("crisis_token");
            localStorage.removeItem("crisis_user");
        } catch (e) {}
        if (window.CrisisControlAPI) window.CrisisControlAPI.token = null;
    }

    function roleAllowed(role, allowRoles) {
        if (!allowRoles || !allowRoles.length) return true;
        var normalized = String(role || "").toLowerCase();
        return allowRoles.indexOf(normalized) !== -1;
    }

    function loginUrl(nextPath) {
        var next = encodeURIComponent(nextPath || window.location.pathname.split("/").slice(-2).join("/"));
        return "../login-signup-page.html?next=" + next;
    }

    function redirectLogin() {
        window.location.href = loginUrl();
    }

    function bindLogout(options) {
        options = options || {};
        var selector = options.logoutSelector || "a";
        document.querySelectorAll(selector).forEach(function (a) {
            var text = (a.textContent || "").toLowerCase();
            if (text.indexOf("logout") === -1) return;
            a.addEventListener("click", function (e) {
                e.preventDefault();
                var done = function () {
                    clearLocalSession();
                    window.location.href = options.logoutRedirect || "../login-signup-page.html";
                };
                if (window.CrisisControlAPI && window.CrisisControlAPI.post) {
                    window.CrisisControlAPI.post("auth/logout", {}).then(done).catch(done);
                    return;
                }
                done();
            });
        });
    }

    function requireSession(options) {
        options = options || {};
        var allowRoles = (options.allowRoles || []).map(function (r) { return String(r).toLowerCase(); });
        var token = null;
        try { token = localStorage.getItem("crisis_token"); } catch (e) {}
        if (!token || !window.CrisisControlAPI) {
            redirectLogin();
            return Promise.resolve(null);
        }
        window.CrisisControlAPI.token = token;
        return window.CrisisControlAPI.get("auth/me").then(function (res) {
            var user = res && res.data ? res.data : readStoredUser();
            if (!user || !roleAllowed(user.role, allowRoles)) {
                clearLocalSession();
                redirectLogin();
                return null;
            }
            try { localStorage.setItem("crisis_user", JSON.stringify(user)); } catch (e) {}
            return user;
        }).catch(function () {
            clearLocalSession();
            redirectLogin();
            return null;
        });
    }

    window.CrisisAuthGuard = {
        requireSession: requireSession,
        bindLogout: bindLogout,
        clearLocalSession: clearLocalSession,
        readStoredUser: readStoredUser
    };
})();
