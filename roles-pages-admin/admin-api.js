/**
 * CrisisControl Admin – API integration (PHP backend)
 * Load after api-config.js + admin.js. Requires window.CRISIS_API_BASE = "../api"
 */
(function () {
    "use strict";

    function esc(s) {
        if (s == null) return "";
        var d = document.createElement("div");
        d.textContent = s;
        return d.innerHTML;
    }

    function toast(msg, type) {
        if (window.__adminToast) window.__adminToast(msg, type || "success");
        else alert(msg);
    }

    function roleLabel(code) {
        if (!code) return "";
        var c = String(code).toLowerCase().trim();
        if (c === "medical" || c === "medical team" || c === "medical_team") return "Medical Team";
        if (c === "admin") return "Admin";
        if (c === "operator") return "Operator";
        if (c === "citizen") return "Citizen";
        if (c === "guest") return "Guest";
        return c.charAt(0).toUpperCase() + c.slice(1);
    }

    function roleValue(label) {
        var c = String(label || "citizen").toLowerCase().trim();
        if (c === "medical team" || c === "medical_team") return "medical";
        if (c === "administrator") return "admin";
        return c;
    }

    function badgeClassForReport(status) {
        var s = (status || "").toLowerCase();
        if (s === "verified" || s === "in_progress") return "verified";
        if (s === "resolved") return "resolved";
        return "pending";
    }

    function ensureAuth() {
        if (!window.CrisisAuthGuard) return false;
        window.CrisisAuthGuard.requireSession({ allowRoles: ["admin", "operator"] });
        return true;
    }

    function hydrateUserChrome() {
        var raw = null;
        try { raw = localStorage.getItem("crisis_user"); } catch (e) {}
        var user = raw ? JSON.parse(raw) : {};
        var name = user.full_name || user.email || "Admin";
        var role = roleLabel(user.role || "admin");
        var letter = (name.charAt(0) || "A").toUpperCase();
        document.querySelectorAll(".admin-user-mini .avatar, .user-btn .avatar").forEach(function (el) {
            el.textContent = letter;
        });
        document.querySelectorAll(".admin-user-mini .name, .user-btn > span").forEach(function (el) {
            if (el.classList.contains("name") || (el.parentElement && el.parentElement.classList.contains("user-btn"))) {
                if (el.tagName === "SPAN" && el.parentElement && el.parentElement.classList.contains("user-btn")) el.textContent = name;
            }
        });
        var nm = document.querySelector(".admin-user-mini .name");
        if (nm) nm.textContent = name;
        var rb = document.querySelector(".admin-user-mini .role");
        if (rb) rb.textContent = role;
        var ub = document.querySelector(".user-btn span");
        if (ub && ub.parentElement && ub.parentElement.id === "userDropdownBtn") ub.textContent = name;
    }

    function bindLogout() {
        if (!window.CrisisAuthGuard) return;
        window.CrisisAuthGuard.bindLogout({
            logoutSelector: "#userDropdownMenu a",
            logoutRedirect: "../login-signup-page.html"
        });
    }

    function loadDashboard() {
        if (!window.CrisisControlAPI || !window.CrisisControlAPI.get) return;
        return window.CrisisControlAPI.get("admin/dashboard/stats").then(function (res) {
            var d = res.data || {};
            var set = function (id, v) {
                var el = document.getElementById(id);
                if (el) el.textContent = String(v != null ? v : 0);
            };
            set("kpiReports", d.reports_total);
            set("kpiIncidents", d.reports_open);
            set("kpiHospitals", d.hospitals);
            set("kpiUsers", d.users);
            set("statShelters", d.shelters);
            set("statAlerts", d.alerts_active);
            set("statPending", d.reports_pending);
            return Promise.all([
                window.CrisisControlAPI.get("admin/incidents/reports?limit=8"),
                window.CrisisControlAPI.get("admin/health/ops")
            ]);
        }).then(function (bundle) {
            var res2 = bundle[0];
            var ops = bundle[1] && bundle[1].data ? bundle[1].data : null;
            var list = res2.data || [];
            var tbody = document.getElementById("recentReportsBody");
            if (!tbody) return;
            if (!list.length) {
                tbody.innerHTML = "<tr><td colspan=\"6\" class=\"empty-state\">No reports yet.</td></tr>";
                return;
            }
            tbody.innerHTML = list.map(function (r) {
                var st = badgeClassForReport(r.status);
                var typeName = r.type_name || r.type_code || "";
                var dt = (r.created_at || "").replace("T", " ").slice(0, 16);
                return "<tr data-report-id=\"" + esc(String(r.id)) + "\" data-status=\"" + esc(String(r.status)) + "\">" +
                    "<td>" + esc(String(r.id)) + "</td><td>" + esc(r.title) + "</td><td>" + esc(typeName) + "</td>" +
                    "<td><span class=\"status-badge " + st + "\">" + esc(String(r.status)) + "</span></td>" +
                    "<td>" + esc(dt) + "</td><td><a href=\"#\" class=\"action-link\">View</a></td></tr>";
            }).join("");
            if (ops) {
                var activity = document.getElementById("activityList");
                if (activity) {
                    activity.innerHTML = "<li class=\"activity-item\"><span class=\"activity-dot\"></span><div><p>System DB Time: " + esc(String(ops.db_time || "-")) + " | Admin unread: " + esc(String((ops.unread || {}).admin || 0)) + "</p><time>Live</time></div></li>";
                }
            }
        }).catch(function () { toast("Could not load dashboard data.", "error"); });
    }

    function downloadCsv(path, filename) {
        if (!window.CrisisControlAPI || !window.CrisisControlAPI.token) {
            toast("No session token", "error");
            return;
        }
        var base = window.API_BASE || (window.CRISIS_API_BASE || "../api");
        var cleanPath = path;
        var extraQuery = "";
        var qidx = path.indexOf("?");
        if (qidx >= 0) {
            cleanPath = path.slice(0, qidx);
            extraQuery = "&" + path.slice(qidx + 1);
        }
        var url = base + "/index.php?path=" + encodeURIComponent(cleanPath) + extraQuery;
        fetch(url, { headers: { Authorization: "Bearer " + window.CrisisControlAPI.token } })
            .then(function (r) {
                if (!r.ok) throw new Error("Export failed");
                return r.blob();
            })
            .then(function (blob) {
                var a = document.createElement("a");
                var u = URL.createObjectURL(blob);
                a.href = u;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(u);
            })
            .catch(function () { toast("Could not export CSV", "error"); });
    }

    function wireCsvExports() {
        var path = window.location.pathname.split("/").pop() || "";
        document.querySelectorAll("[data-export-table]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                if (path === "users.html") return downloadCsv("admin/users/export.csv", "users-export.csv");
                if (path === "reports.html") return downloadCsv("admin/incidents/reports/export.csv", "reports-export.csv");
                if (path === "incidents.html") return downloadCsv("admin/incidents/reports/export.csv", "incidents-export.csv");
                if (path === "hospitals.html") return downloadCsv("admin/hospitals/export.csv", "hospitals-export.csv");
                if (path === "shelters.html") return downloadCsv("admin/shelters/export.csv", "shelters-export.csv");
                toast("Export not available on this page", "warning");
            });
        });
    }

    function ensureAdminMarkAllButton() {
        var header = document.querySelector(".notif-header");
        if (!header || document.getElementById("adminNotifMarkAllReadBtn")) return;
        var btn = document.createElement("button");
        btn.type = "button";
        btn.id = "adminNotifMarkAllReadBtn";
        btn.className = "icon-btn";
        btn.title = "Mark all as read";
        btn.textContent = "Read all";
        header.insertBefore(btn, header.querySelector(".close-notif") || null);
        btn.addEventListener("click", function () {
            if (!window.CrisisControlAPI) return;
            window.CrisisControlAPI.patch("admin/notifications/read-all", {}).then(function () {
                loadAdminNotifications();
            }).catch(function () {});
        });
    }

    function markAdminNotificationRead(id) {
        if (!id || !window.CrisisControlAPI) return;
        window.CrisisControlAPI.patch("admin/notifications/" + encodeURIComponent(id) + "/read", {}).then(function () {
            loadAdminNotifications();
        }).catch(function () {});
    }

    function loadAdminNotifications() {
        if (!window.CrisisControlAPI || !window.CrisisControlAPI.get) return Promise.resolve();
        ensureAdminMarkAllButton();
        return Promise.all([
            window.CrisisControlAPI.get("admin/notifications?limit=30"),
            window.CrisisControlAPI.get("admin/notifications/unread-count")
        ]).then(function (results) {
            var rows = (results[0] && results[0].data) || [];
            var unread = (results[1] && results[1].data) ? Number(results[1].data.count || 0) : 0;
            var list = document.querySelector(".notif-list");
            if (!list) return;
            if (!rows.length) {
                list.innerHTML = "<li><span class=\"notif-dot\"></span><p>No notifications.</p><time>Now</time></li>";
            } else {
                list.innerHTML = rows.map(function (n) {
                    var when = String(n.created_at || "").replace("T", " ").slice(0, 16);
                    var rawBody = n.body ? String(n.body).replace(/\s+/g, " ").trim() : "";
                    var body = rawBody ? "<small title=\"" + esc(rawBody) + "\">" + esc(rawBody.slice(0, 110) + (rawBody.length > 110 ? "..." : "")) + "</small>" : "";
                    var unreadClass = Number(n.is_read) ? "" : " unread";
                    var severity = String(n.severity || "info").toLowerCase();
                    return "<li class=\"notif-row severity-" + esc(severity) + unreadClass + "\" data-notif-id=\"" + esc(String(n.id)) + "\">" +
                        "<span class=\"notif-dot\"></span><p><strong>" + esc(n.title || "Notification") + "</strong>" + body + "</p><time>" + esc(when) + "</time></li>";
                }).join("");
                list.querySelectorAll("[data-notif-id]").forEach(function (item) {
                    item.addEventListener("click", function () {
                        markAdminNotificationRead(item.getAttribute("data-notif-id"));
                    });
                });
            }
            var badge = document.getElementById("adminNotifCount") || document.querySelector("#notifBtn .badge");
            if (badge) badge.textContent = String(unread);
        }).catch(function () {});
    }

    function wireAdminNotificationsReadAll() {
        var notifBtn = document.getElementById("notifBtn");
        var notifPanel = document.getElementById("notifPanel");
        if (!notifBtn) return;
        notifBtn.addEventListener("click", function () {
            if (notifPanel) notifPanel.classList.add("visible");
            loadAdminNotifications();
        });
    }

    function loadUsersTable() {
        return window.CrisisControlAPI.get("admin/users?limit=500").then(function (res) {
            var rows = res.data || [];
            var tbody = document.querySelector(".admin-content .data-table tbody");
            if (!tbody) return;
            tbody.innerHTML = rows.map(function (u) {
                var st = u.is_active ? "active" : "inactive";
                var badge = u.is_active ? "verified" : "pending";
                var ll = u.last_login_at ? String(u.last_login_at).replace("T", " ").slice(0, 16) : "-";
                var rl = roleLabel(u.role_code);
                return "<tr data-user-id=\"" + esc(String(u.id)) + "\" data-role=\"" + esc(rl) + "\" data-status=\"" + st + "\">" +
                    "<td>" + esc(String(u.id)) + "</td><td>" + esc(u.full_name_en) + "</td><td>" + esc(u.email) + "</td>" +
                    "<td>" + esc(rl) + "</td><td><span class=\"status-badge " + badge + "\">" + (u.is_active ? "Active" : "Inactive") + "</span></td>" +
                    "<td>" + esc(ll) + "</td><td><a href=\"#\" class=\"action-link\">Edit</a>" +
                    (u.is_active ? "<a href=\"#\" class=\"action-link danger\">Disable</a>" : "") + "</td></tr>";
            }).join("");
        });
    }

    function loadReportsTable() {
        return window.CrisisControlAPI.get("admin/incidents/reports?limit=500").then(function (res) {
            var rows = res.data || [];
            var tbody = document.querySelector(".admin-content .data-table tbody");
            if (!tbody) return;
            tbody.innerHTML = rows.map(function (r) {
                var st = badgeClassForReport(r.status);
                var loc = r.location_text || (r.lat && r.lng ? r.lat + ", " + r.lng : "-");
                var typeName = r.type_name || "";
                var dt = (r.created_at || "").replace("T", " ").slice(0, 16);
                var actions = "<a href=\"#\" class=\"action-link\">View</a>";
                if ((r.status || "").toLowerCase() === "pending") actions += "<a href=\"#\" class=\"action-link\">Verify</a>";
                return "<tr data-report-id=\"" + esc(String(r.id)) + "\" data-status=\"" + esc(String(r.status || "")) + "\" data-type=\"" + esc(typeName) + "\">" +
                    "<td>" + esc(String(r.id)) + "</td><td>" + esc(r.title) + "</td><td>" + esc(typeName) + "</td><td>" + esc(loc) + "</td>" +
                    "<td><span class=\"status-badge " + st + "\">" + esc(String(r.status)) + "</span></td><td>" + esc(dt) + "</td><td>" + actions + "</td></tr>";
            }).join("");
        });
    }

    function loadHospitalsTable() {
        return window.CrisisControlAPI.get("admin/hospitals").then(function (res) {
            var rows = res.data || [];
            var tbody = document.querySelector(".admin-content .data-table tbody");
            if (!tbody) return;
            tbody.innerHTML = rows.map(function (h) {
                var st = (h.status || "available").toLowerCase() === "busy" ? "busy" : "available";
                var badge = st === "busy" ? "pending" : "verified";
                var bt = st === "busy" ? "Busy" : "Available";
                return "<tr data-hospital-id=\"" + esc(String(h.id)) + "\" data-status=\"" + esc(st) + "\" data-city=\"" + esc(h.city_name || "") + "\">" +
                    "<td>" + esc(String(h.id)) + "</td><td>" + esc(h.name_en) + "</td><td>" + esc(h.city_name) + "</td><td>" + esc(h.phone) + "</td>" +
                    "<td><span class=\"status-badge " + badge + "\">" + bt + "</span></td>" +
                    "<td><a href=\"#\" class=\"action-link\">Edit</a><a href=\"#\" class=\"action-link\">Update status</a><a href=\"#\" class=\"action-link danger\">Delete</a></td></tr>";
            }).join("");
        });
    }

    function loadSheltersTable() {
        return window.CrisisControlAPI.get("admin/shelters").then(function (res) {
            var rows = res.data || [];
            var tbody = document.querySelector(".admin-content .data-table tbody");
            if (!tbody) return;
            tbody.innerHTML = rows.map(function (s) {
                var st = (s.status || "open").toLowerCase();
                var badge = st === "full" ? "pending" : "verified";
                var bt = st === "full" ? "Full" : "Open";
                var med = s.medical_available ? "Yes" : "No";
                var occ = s.current_occupancy != null ? String(s.current_occupancy) : "0";
                return "<tr data-shelter-id=\"" + esc(String(s.id)) + "\" data-status=\"" + esc(st) + "\">" +
                    "<td>" + esc(String(s.id)) + "</td><td>" + esc(s.name_en) + "</td>" +
                    "<td><span class=\"status-badge " + badge + "\">" + bt + "</span></td><td>" + med + "</td>" +
                    "<td>" + esc(String(s.capacity != null ? s.capacity : "0")) + "</td><td>" + esc(occ) + "</td>" +
                    "<td><a href=\"#\" class=\"action-link\">Edit</a><a href=\"#\" class=\"action-link\">Update status</a><a href=\"#\" class=\"action-link danger\">Delete</a></td></tr>";
            }).join("");
        });
    }

    function loadIncidentsFromMap() {
        return window.CrisisControlAPI.get("admin/incidents/reports?limit=500").then(function (res) {
            var inc = res.data || [];
            var tbody = document.querySelector(".admin-content .data-table tbody");
            if (!tbody) return;
            tbody.innerHTML = inc.map(function (x) {
                var id = x.id != null ? x.id : "";
                var loc = x.location_text || ((x.lat != null && x.lng != null) ? (x.lat + ", " + x.lng) : "-");
                var typeName = x.type_name || x.type_code || "Other";
                var st = (x.status || "").toLowerCase();
                var badgeClass = (st === "resolved") ? "resolved" : (st === "verified" || st === "in_progress") ? "verified" : "pending";
                var statusLabel = (st === "resolved") ? "Resolved" : "Active";
                var dt = (x.created_at || "").replace("T", " ").slice(0, 16);
                var actions = "<a href=\"#\" class=\"action-link\">View</a>";
                if (st !== "resolved" && st !== "rejected") actions += "<a href=\"#\" class=\"action-link\">Resolve</a>";
                return "<tr data-report-id=\"" + esc(String(id)) + "\" data-status=\"" + esc(st || "active") + "\" data-type=\"" + esc(typeName) + "\">" +
                    "<td>" + esc(String(id)) + "</td><td>" + esc(x.title || x.name || "") + "</td><td>" + esc(typeName) + "</td><td>" + esc(loc) + "</td>" +
                    "<td><span class=\"status-badge " + badgeClass + "\">" + statusLabel + "</span></td><td>" + esc(dt || "-") + "</td>" +
                    "<td>" + actions + "</td></tr>";
            }).join("");
        });
    }

    function loadAlertsPage() {
        return window.CrisisControlAPI.get("admin/crisis-alerts").then(function (res) {
            var rows = res.data || [];
            var list = document.querySelector(".admin-content .alert-list");
            if (!list) return;
            list.innerHTML = rows.map(function (a) {
                var sev = (a.severity || "info").toLowerCase();
                var sc = sev === "critical" || sev === "high" ? "high" : sev === "warning" || sev === "medium" ? "medium" : "low";
                var meta = "Started: " + (a.starts_at || "").replace("T", " ").slice(0, 16);
                if (a.ends_at) meta += " · Ends: " + String(a.ends_at).replace("T", " ").slice(0, 16);
                return "<li class=\"alert-item\" data-alert-id=\"" + esc(String(a.id)) + "\"><span class=\"severity " + sc + "\"></span>" +
                    "<div class=\"body\"><h4>" + esc(a.title_en) + "</h4><p>" + esc(a.body_en || "") + "</p><span class=\"meta\">" + esc(meta) + "</span></div>" +
                    "<div class=\"actions\"><a href=\"#\" class=\"action-link\">Edit</a><a href=\"#\" class=\"action-link danger\">Delete</a></div></li>";
            }).join("");
        });
    }

    function loadSettingsPage() {
        var SETTINGS_DEFAULTS = {
            default_language: "en",
            default_theme: "light",
            map_center_lat: "31.95",
            map_center_lng: "35.23",
            incident_auto_verify: "0",
            maintenance_mode: "0"
        };
        function syncGlobalUiPrefs(langValue, themeValue) {
            try {
                if (langValue) localStorage.setItem("lang", langValue);
                if (themeValue) localStorage.setItem("theme", themeValue);
            } catch (e) {}
            if (themeValue) {
                document.documentElement.setAttribute("data-theme", themeValue);
            }
            if (langValue) {
                document.documentElement.lang = langValue;
                document.documentElement.dir = langValue === "ar" ? "rtl" : "ltr";
                if (typeof window.setLang === "function") {
                    try { window.setLang(langValue); } catch (e2) {}
                }
            }
        }
        function applyAdminUiNow(opts) {
            var cfg = opts || {};
            if (typeof window.__adminApplySettings === "function") {
                window.__adminApplySettings({
                    siteName: cfg.siteName || "CrisisControl",
                    defaultLang: cfg.defaultLang || "en",
                    defaultTheme: cfg.defaultTheme || "light",
                    mapLat: cfg.mapLat || "31.95",
                    mapLng: cfg.mapLng || "35.23",
                    autoVerify: !!cfg.autoVerify,
                    maintenanceMode: !!cfg.maintenanceMode
                });
            }
        }
        return window.CrisisControlAPI.get("app-settings").then(function (res) {
            var m = res.data || {};
            var form = document.getElementById("adminSettingsForm");
            if (!form) return;
            var site = document.getElementById("siteName");
            if (site) {
                try {
                    var raw = localStorage.getItem("admin_settings");
                    var cfg = raw ? JSON.parse(raw) : {};
                    if (cfg && cfg.siteName) site.value = cfg.siteName;
                } catch (x) {}
                if (!site.value) site.value = "CrisisControl";
            }
            var lang = document.getElementById("defaultLang");
            if (lang) lang.value = m.default_language === "ar" ? "ar" : "en";
            var theme = document.getElementById("defaultTheme");
            if (theme) theme.value = m.default_theme === "dark" ? "dark" : "light";
            syncGlobalUiPrefs(
                m.default_language === "ar" ? "ar" : "en",
                m.default_theme === "dark" ? "dark" : "light"
            );
            var lat = document.getElementById("mapLat");
            if (lat) lat.value = m.map_center_lat || "31.95";
            var lng = document.getElementById("mapLng");
            if (lng) lng.value = m.map_center_lng || "35.23";
            var av = document.getElementById("autoVerify");
            if (av) av.checked = m.incident_auto_verify === "1";
            var mm = document.getElementById("maintenanceMode");
            if (mm) mm.checked = m.maintenance_mode === "1";
            var resetBtn = document.getElementById("settingsResetBtn");
            if (resetBtn) {
                resetBtn.onclick = function () {
                    var resetBody = {
                        default_language: SETTINGS_DEFAULTS.default_language,
                        default_theme: SETTINGS_DEFAULTS.default_theme,
                        map_center_lat: SETTINGS_DEFAULTS.map_center_lat,
                        map_center_lng: SETTINGS_DEFAULTS.map_center_lng,
                        incident_auto_verify: SETTINGS_DEFAULTS.incident_auto_verify,
                        maintenance_mode: SETTINGS_DEFAULTS.maintenance_mode
                    };
                    window.CrisisControlAPI.put("admin/app-settings", resetBody).then(function () {
                        if (lang) lang.value = resetBody.default_language;
                        if (theme) theme.value = resetBody.default_theme;
                        if (lat) lat.value = resetBody.map_center_lat;
                        if (lng) lng.value = resetBody.map_center_lng;
                        if (av) av.checked = false;
                        if (mm) mm.checked = false;
                        syncGlobalUiPrefs(resetBody.default_language, resetBody.default_theme);
                        applyAdminUiNow({
                            siteName: (document.getElementById("siteName") || {}).value || "CrisisControl",
                            defaultLang: resetBody.default_language,
                            defaultTheme: resetBody.default_theme,
                            mapLat: resetBody.map_center_lat,
                            mapLng: resetBody.map_center_lng,
                            autoVerify: false,
                            maintenanceMode: false
                        });
                        try {
                            var o = JSON.parse(localStorage.getItem("admin_settings") || "{}");
                            o.siteName = (document.getElementById("siteName") || {}).value || o.siteName || "CrisisControl";
                            o.defaultLang = resetBody.default_language;
                            o.defaultTheme = resetBody.default_theme;
                            o.mapLat = resetBody.map_center_lat;
                            o.mapLng = resetBody.map_center_lng;
                            o.autoVerify = false;
                            o.maintenanceMode = false;
                            localStorage.setItem("admin_settings", JSON.stringify(o));
                        } catch (e) {}
                        toast("Settings reset to defaults.");
                    }).catch(function (err) {
                        toast(err.message || "Reset failed", "error");
                    });
                };
            }
            form.onsubmit = function (e) {
                e.preventDefault();
                if (!window.CrisisControlAPI.put) return;
                var body = {
                    default_language: (document.getElementById("defaultLang") || {}).value || "en",
                    default_theme: (document.getElementById("defaultTheme") || {}).value || "light",
                    map_center_lat: (document.getElementById("mapLat") || {}).value || "31.95",
                    map_center_lng: (document.getElementById("mapLng") || {}).value || "35.23",
                    incident_auto_verify: (document.getElementById("autoVerify") || {}).checked ? "1" : "0",
                    maintenance_mode: (document.getElementById("maintenanceMode") || {}).checked ? "1" : "0"
                };
                window.CrisisControlAPI.put("admin/app-settings", body).then(function () {
                    syncGlobalUiPrefs(body.default_language, body.default_theme);
                    applyAdminUiNow({
                        siteName: (document.getElementById("siteName") || {}).value || "CrisisControl",
                        defaultLang: body.default_language,
                        defaultTheme: body.default_theme,
                        mapLat: body.map_center_lat,
                        mapLng: body.map_center_lng,
                        autoVerify: body.incident_auto_verify === "1",
                        maintenanceMode: body.maintenance_mode === "1"
                    });
                    try {
                        var o = JSON.parse(localStorage.getItem("admin_settings") || "{}");
                        o.siteName = (document.getElementById("siteName") || {}).value || o.siteName;
                        o.defaultLang = body.default_language;
                        o.defaultTheme = body.default_theme;
                        o.mapLat = body.map_center_lat;
                        o.mapLng = body.map_center_lng;
                        o.autoVerify = body.incident_auto_verify === "1";
                        o.maintenanceMode = body.maintenance_mode === "1";
                        localStorage.setItem("admin_settings", JSON.stringify(o));
                    } catch (x) {}
                    toast("Settings saved on server.");
                }).catch(function (err) {
                    toast(err.message || "Save failed", "error");
                });
            };
        });
    }

    function loadAuditPage() {
        var action = ((document.getElementById("auditAction") || {}).value || "").trim();
        var actor = ((document.getElementById("auditActor") || {}).value || "").trim();
        var from = ((document.getElementById("auditFrom") || {}).value || "").trim();
        var to = ((document.getElementById("auditTo") || {}).value || "").trim();
        var q = "admin/audit-log?limit=500";
        if (action) q += "&action=" + encodeURIComponent(action);
        if (actor) q += "&actor=" + encodeURIComponent(actor);
        if (from) q += "&from=" + encodeURIComponent(from);
        if (to) q += "&to=" + encodeURIComponent(to);
        return window.CrisisControlAPI.get(q).then(function (res) {
            var rows = res.data || [];
            var tbody = document.querySelector(".admin-content .data-table tbody");
            if (!tbody) return;
            if (!rows.length) {
                tbody.innerHTML = "<tr><td colspan=\"7\" class=\"empty-state\">No audit records found.</td></tr>";
                return;
            }
            tbody.innerHTML = rows.map(function (a) {
                var dt = String(a.created_at || "").replace("T", " ").slice(0, 19);
                return "<tr>" +
                    "<td>" + esc(String(a.id || "")) + "</td>" +
                    "<td>" + esc(String(a.action || "")) + "</td>" +
                    "<td>" + esc(String(a.entity_type || "")) + "</td>" +
                    "<td>" + esc(String(a.entity_id || "")) + "</td>" +
                    "<td>" + esc(String(a.actor_email || "-")) + "</td>" +
                    "<td>" + esc(String(a.ip_address || "-")) + "</td>" +
                    "<td>" + esc(dt) + "</td>" +
                    "</tr>";
            }).join("");
        });
    }

    function wireAuditFilters() {
        var form = document.getElementById("auditFilterForm");
        if (!form) return;
        function runDefaultAuditTask() {
            // Suggested default task after reset: show the latest audit records.
            loadAuditPage().then(function () {
                toast("Filters reset. Loaded latest audit records.");
            });
        }
        form.addEventListener("submit", function (e) {
            e.preventDefault();
            loadAuditPage();
        });
        var reset = document.getElementById("auditResetBtn");
        if (reset) {
            reset.addEventListener("click", function () {
                form.reset();
                var action = document.getElementById("auditAction");
                var actor = document.getElementById("auditActor");
                var from = document.getElementById("auditFrom");
                var to = document.getElementById("auditTo");
                if (action) action.value = "";
                if (actor) actor.value = "";
                if (from) from.value = "";
                if (to) to.value = "";
                runDefaultAuditTask();
            });
        }
        var exportBtn = document.getElementById("auditExportBtn");
        if (exportBtn) {
            exportBtn.addEventListener("click", function () {
                var action = ((document.getElementById("auditAction") || {}).value || "").trim();
                var actor = ((document.getElementById("auditActor") || {}).value || "").trim();
                var from = ((document.getElementById("auditFrom") || {}).value || "").trim();
                var to = ((document.getElementById("auditTo") || {}).value || "").trim();
                var path = "admin/audit-log/export.csv";
                var q = [];
                if (action) q.push("action=" + encodeURIComponent(action));
                if (actor) q.push("actor=" + encodeURIComponent(actor));
                if (from) q.push("from=" + encodeURIComponent(from));
                if (to) q.push("to=" + encodeURIComponent(to));
                if (q.length) path += "?" + q.join("&");
                downloadCsv(path, "audit-log-export.csv");
            });
        }
    }

    function tryModalFormSubmit(form, modal) {
        if (!window.CrisisControlAPI || !window.CrisisControlAPI.post) return false;
        var mid = modal && modal.id ? modal.id : "";

        if (mid === "addUserModal") {
            var name = (form.querySelector("[name=\"name\"]") || {}).value || "";
            var email = (form.querySelector("[name=\"email\"]") || {}).value || "";
            var password = (form.querySelector("[name=\"password\"]") || {}).value || "";
            var role = (form.querySelector("[name=\"role\"]") || {}).value || "Citizen";
            window.CrisisControlAPI.post("admin/users", {
                full_name: name.trim(),
                email: email.trim(),
                password: password,
                role: roleValue(role)
            }).then(function () {
                toast("User created.");
                if (modal) modal.classList.remove("visible");
                form.reset();
                loadUsersTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
            }).catch(function (e) { toast(e.message || "Failed", "error"); });
            return true;
        }

        if (mid === "addReportModal") {
            var title = (form.querySelector("[name=\"title\"]") || {}).value || "";
            var type = (form.querySelector("[name=\"type\"]") || {}).value || "Other";
            var location = (form.querySelector("[name=\"location\"]") || {}).value || "";
            window.CrisisControlAPI.post("admin/reports", {
                title: title.trim(),
                type: type,
                location: location.trim()
            }).then(function () {
                toast("Report added.");
                if (modal) modal.classList.remove("visible");
                form.reset();
                loadReportsTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
            }).catch(function (e) { toast(e.message || "Failed", "error"); });
            return true;
        }

        if (mid === "addIncidentModal") {
            var iname = (form.querySelector("[name=\"name\"]") || {}).value || "";
            var itype = (form.querySelector("[name=\"type\"]") || {}).value || "Other";
            var ilocation = (form.querySelector("[name=\"location\"]") || {}).value || "";
            var latRaw = (form.querySelector("[name=\"lat\"]") || {}).value || "";
            var lngRaw = (form.querySelector("[name=\"lng\"]") || {}).value || "";
            var lat = latRaw !== "" ? parseFloat(latRaw) : null;
            var lng = lngRaw !== "" ? parseFloat(lngRaw) : null;
            if (iname.trim() === "") {
                toast("Incident name is required.", "error");
                return true;
            }
            if ((latRaw !== "" && (isNaN(lat) || lat < -90 || lat > 90)) || (lngRaw !== "" && (isNaN(lng) || lng < -180 || lng > 180))) {
                toast("Please enter valid latitude/longitude values.", "error");
                return true;
            }
            var locationValue = ilocation.trim();
            // Backend parses coordinates from location text, so prefer "lat, lng" when provided.
            if (lat !== null && lng !== null) {
                locationValue = String(lat) + ", " + String(lng);
            }
            window.CrisisControlAPI.post("admin/reports", {
                title: iname.trim(),
                type: itype,
                location: locationValue
            }).then(function () {
                toast("Incident added.");
                if (modal) modal.classList.remove("visible");
                form.reset();
                loadIncidentsFromMap().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
            }).catch(function (e) { toast(e.message || "Failed", "error"); });
            return true;
        }

        if (mid === "addHospitalModal") {
            var hname = (form.querySelector("[name=\"name\"]") || {}).value || "";
            var cityEl = form.querySelector("[name=\"city\"]");
            var city = cityEl ? cityEl.value : "";
            var phone = (form.querySelector("[name=\"phone\"]") || {}).value || "";
            var status = (form.querySelector("[name=\"status\"]") || {}).value || "available";
            window.CrisisControlAPI.post("admin/hospitals", {
                name_en: hname.trim(),
                city: city.trim(),
                phone: phone.trim(),
                status: status
            }).then(function () {
                toast("Hospital added.");
                if (modal) modal.classList.remove("visible");
                form.reset();
                loadHospitalsTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
            }).catch(function (e) { toast(e.message || "Failed", "error"); });
            return true;
        }

        if (mid === "addShelterModal") {
            var sname = (form.querySelector("[name=\"name\"]") || {}).value || "";
            var st = (form.querySelector("[name=\"status\"]") || {}).value || "open";
            var med = (form.querySelector("[name=\"medical\"]") || {}).checked;
            var cap = parseInt((form.querySelector("[name=\"capacity\"]") || {}).value || "0", 10);
            window.CrisisControlAPI.post("admin/shelters", {
                name_en: sname.trim(),
                status: st,
                medical_available: med,
                capacity: cap
            }).then(function () {
                toast("Shelter added.");
                if (modal) modal.classList.remove("visible");
                form.reset();
                loadSheltersTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
            }).catch(function (e) { toast(e.message || "Failed", "error"); });
            return true;
        }

        if ((form && form.id === "alertEditForm") || mid === "alertEditModal") {
            var alertIdRaw = (document.getElementById("alertId") || {}).value || "";
            var title = (document.getElementById("alertTitle") || {}).value || "";
            var body = (document.getElementById("alertBody") || {}).value || "";
            var severity = (document.getElementById("alertSeverity") || {}).value || "high";
            var starts = (document.getElementById("alertStart") || {}).value || "";
            var ends = (document.getElementById("alertEnd") || {}).value || "";
            var mapSev = { high: "critical", medium: "warning", low: "info" };
            var payload = {
                title_en: title.trim(),
                body_en: body.trim(),
                severity: mapSev[severity] || severity,
                starts_at: starts.trim() || undefined,
                ends_at: ends.trim() || undefined
            };
            var req = alertIdRaw
                ? window.CrisisControlAPI.patch("admin/crisis-alerts/" + encodeURIComponent(String(alertIdRaw)), payload)
                : window.CrisisControlAPI.post("admin/crisis-alerts", payload);
            req.then(function () {
                toast(alertIdRaw ? "Alert updated." : "Alert saved.");
                if (modal) modal.classList.remove("visible");
                document.body.style.overflow = "";
                var hiddenId = document.getElementById("alertId");
                if (hiddenId) hiddenId.value = "";
                loadAlertsPage();
            }).catch(function (e) { toast(e.message || "Failed", "error"); });
            return true;
        }

        return false;
    }

    function bindVerifyResolveApi() {
        document.querySelectorAll(".admin-content").forEach(function (content) {
            // Persist Hospital/Shelter status changes before the legacy UI-only handler can run.
            content.addEventListener("click", function (e) {
                var linkStatus = e.target.closest("a.action-link");
                if (!linkStatus) return;
                var textStatus = (linkStatus.textContent || "").toLowerCase();
                if (textStatus.indexOf("update status") === -1) return;

                var statusRow = linkStatus.closest("tr");
                if (!statusRow) return;
                var h1Status = content.querySelector("h1");
                var pageStatus = h1Status ? h1Status.textContent : "";

                if (pageStatus.indexOf("Hospitals") !== -1) {
                    var hospitalId = statusRow.getAttribute("data-hospital-id");
                    if (!hospitalId) return;
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    var currentStatus = (statusRow.getAttribute("data-status") || "available").toLowerCase();
                    var nextStatus = currentStatus === "available" ? "busy" : "available";
                    window.CrisisControlAPI.patch("admin/hospitals/" + hospitalId, { status: nextStatus }).then(function () {
                        toast("Hospital status updated.");
                        loadHospitalsTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                    }).catch(function (err) { toast(err.message || "Failed", "error"); });
                    return;
                }

                if (pageStatus.indexOf("Shelters") !== -1) {
                    var shelterId = statusRow.getAttribute("data-shelter-id");
                    if (!shelterId) return;
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    var currentShelterStatus = (statusRow.getAttribute("data-status") || "open").toLowerCase();
                    var nextShelterStatus = currentShelterStatus === "open" ? "full" : "open";
                    window.CrisisControlAPI.patch("admin/shelters/" + shelterId, { status: nextShelterStatus }).then(function () {
                        toast("Shelter status updated.");
                        loadSheltersTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                    }).catch(function (err) { toast(err.message || "Failed", "error"); });
                }
            }, true);

            content.addEventListener("click", function (e) {
                var link = e.target.closest("a.action-link");
                if (!link) return;
                var text = (link.textContent || "").toLowerCase();
                var h1Page = content.querySelector("h1");
                var pageTitleTop = h1Page ? h1Page.textContent : "";

                // Alerts page uses list items (not table rows), so handle it before row logic.
                if (pageTitleTop.indexOf("Crisis Alerts") !== -1) {
                    var alertItemTop = link.closest(".alert-item");
                    if (!alertItemTop) return;
                    if (text.indexOf("edit") !== -1) {
                        e.preventDefault();
                        var aModalTop = document.getElementById("alertEditModal");
                        if (!aModalTop) return;
                        var aIdTop = alertItemTop.getAttribute("data-alert-id") || "";
                        var titleElTop = alertItemTop.querySelector(".body h4");
                        var bodyElTop = alertItemTop.querySelector(".body p");
                        var sevElTop = alertItemTop.querySelector(".severity");
                        var metaElTop = alertItemTop.querySelector(".body .meta");
                        var startTop = "";
                        var endTop = "";
                        if (metaElTop) {
                            var mt = metaElTop.textContent || "";
                            var mm = mt.match(/Started:\s*([^·]+)(?:·\s*Ends:\s*(.+))?/i);
                            if (mm) {
                                startTop = (mm[1] || "").trim();
                                endTop = (mm[2] || "").trim();
                            }
                        }
                        var sevTop = "high";
                        if (sevElTop && sevElTop.classList.contains("medium")) sevTop = "medium";
                        else if (sevElTop && sevElTop.classList.contains("low")) sevTop = "low";
                        var hiddenIdTop = document.getElementById("alertId");
                        if (!hiddenIdTop) {
                            hiddenIdTop = document.createElement("input");
                            hiddenIdTop.type = "hidden";
                            hiddenIdTop.id = "alertId";
                            var fa = aModalTop.querySelector("form");
                            if (fa) fa.appendChild(hiddenIdTop);
                        }
                        hiddenIdTop.value = aIdTop;
                        if (document.getElementById("alertTitle")) document.getElementById("alertTitle").value = titleElTop ? titleElTop.textContent.trim() : "";
                        if (document.getElementById("alertBody")) document.getElementById("alertBody").value = bodyElTop ? bodyElTop.textContent.trim() : "";
                        if (document.getElementById("alertSeverity")) document.getElementById("alertSeverity").value = sevTop;
                        if (document.getElementById("alertStart")) document.getElementById("alertStart").value = startTop;
                        if (document.getElementById("alertEnd")) document.getElementById("alertEnd").value = endTop;
                        var modalTitleTop = document.getElementById("alertModalTitle");
                        if (modalTitleTop) modalTitleTop.textContent = "Edit alert";
                        aModalTop.classList.add("visible");
                        document.body.style.overflow = "hidden";
                        return;
                    }
                    if (text.indexOf("delete") !== -1 && link.classList.contains("danger")) {
                        e.preventDefault();
                        var aidTop = alertItemTop.getAttribute("data-alert-id") || "";
                        if (!aidTop) return;
                        window.CrisisControlAPI.delete("admin/crisis-alerts/" + aidTop).then(function () {
                            toast("Alert deleted.");
                            loadAlertsPage();
                        }).catch(function (err) { toast(err.message || "Failed", "error"); });
                        return;
                    }
                    return;
                }
                var tr = link.closest("tr");
                if (!tr) return;

                if (text.indexOf("view") !== -1) {
                    var reportIdForView = tr.getAttribute("data-report-id");
                    if (reportIdForView && typeof window.openAdminReportDetails === "function") {
                        e.preventDefault();
                        window.openAdminReportDetails(tr);
                        return;
                    }

                    var h1v = content.querySelector("h1");
                    if (h1v && h1v.textContent.indexOf("Incident Reports") !== -1) {
                        e.preventDefault();
                        var cells = tr.querySelectorAll("td");
                        var modal = document.getElementById("reportDetailsModal");
                        if (modal) {
                            var setV = function (id, v) {
                                var el = document.getElementById(id);
                                if (el) el.value = v || "";
                            };
                            setV("viewReportId", (cells[0] && cells[0].textContent.trim()) || "");
                            setV("viewReportTitle", (cells[1] && cells[1].textContent.trim()) || "");
                            setV("viewReportType", (cells[2] && cells[2].textContent.trim()) || "");
                            setV("viewReportLocation", (cells[3] && cells[3].textContent.trim()) || "");
                            var stCell = cells[4] && cells[4].querySelector(".status-badge");
                            setV("viewReportStatus", stCell ? stCell.textContent.trim() : ((cells[4] && cells[4].textContent.trim()) || ""));
                            setV("viewReportDate", (cells[5] && cells[5].textContent.trim()) || "");
                            modal.classList.add("visible");
                            document.body.style.overflow = "hidden";
                        }
                    }
                    return;
                }

                if (text.indexOf("verify") !== -1) {
                    var rid = tr.getAttribute("data-report-id");
                    if (!rid) return;
                    e.preventDefault();
                    window.CrisisControlAPI.patch("admin/incidents/reports/" + rid, { status: "verified" }).then(function () {
                        toast("Report verified.");
                        loadReportsTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                    }).catch(function (err) { toast(err.message || "Failed", "error"); });
                    return;
                }

                if (text.indexOf("resolve") !== -1) {
                    var rid2 = tr.getAttribute("data-report-id");
                    if (!rid2) return;
                    e.preventDefault();
                    window.CrisisControlAPI.patch("admin/incidents/reports/" + rid2, { status: "resolved" }).then(function () {
                        toast("Incident resolved.");
                        loadIncidentsFromMap().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                    }).catch(function (err) { toast(err.message || "Failed", "error"); });
                    return;
                }

                if (text.indexOf("disable") !== -1 && link.classList.contains("danger")) {
                    var uid = tr.getAttribute("data-user-id");
                    if (!uid) return;
                    e.preventDefault();
                    window.CrisisControlAPI.patch("admin/users/" + uid, { is_active: false }).then(function () {
                        toast("User disabled.");
                        loadUsersTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                    }).catch(function (err) { toast(err.message || "Failed", "error"); });
                    return;
                }

                if (text.indexOf("edit") !== -1) {
                    var h1 = content.querySelector("h1");
                    var titlePage = h1 ? h1.textContent : "";
                    if (titlePage.indexOf("Users") !== -1) {
                        e.preventDefault();
                        var uModal = document.getElementById("userEditModal");
                        if (!uModal) return;
                        var cells = tr.querySelectorAll("td");
                        document.getElementById("editUserName").value = (cells[1] && cells[1].textContent.trim()) || "";
                        document.getElementById("editUserEmail").value = (cells[2] && cells[2].textContent.trim()) || "";
                        document.getElementById("editUserRole").value = roleLabel(tr.getAttribute("data-role") || "citizen");
                        var uid2 = tr.getAttribute("data-user-id");
                        var formU = uModal.querySelector("form");
                        formU.onsubmit = function (ev) {
                            ev.preventDefault();
                            window.CrisisControlAPI.patch("admin/users/" + uid2, {
                                full_name: document.getElementById("editUserName").value.trim(),
                                role: roleValue(document.getElementById("editUserRole").value || "citizen")
                            }).then(function () {
                                toast("User updated.");
                                uModal.classList.remove("visible");
                                loadUsersTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                            }).catch(function (err) { toast(err.message || "Failed", "error"); });
                        };
                        uModal.classList.add("visible");
                        document.body.style.overflow = "hidden";
                    } else if (titlePage.indexOf("Hospitals") !== -1) {
                        e.preventDefault();
                        var hid = tr.getAttribute("data-hospital-id");
                        var hModal = document.getElementById("hospitalEditModal");
                        if (!hModal || !hid) return;
                        var c = tr.querySelectorAll("td");
                        document.getElementById("editHospitalName").value = (c[1] && c[1].textContent.trim()) || "";
                        document.getElementById("editHospitalCity").value = (c[2] && c[2].textContent.trim()) || "";
                        document.getElementById("editHospitalPhone").value = (c[3] && c[3].textContent.trim()) || "";
                        var sth = (c[4] && c[4].textContent.toLowerCase().indexOf("busy") !== -1) ? "busy" : "available";
                        document.getElementById("editHospitalStatus").value = sth;
                        hModal.querySelector("form").onsubmit = function (ev) {
                            ev.preventDefault();
                            window.CrisisControlAPI.patch("admin/hospitals/" + hid, {
                                name_en: document.getElementById("editHospitalName").value.trim(),
                                city: document.getElementById("editHospitalCity").value.trim(),
                                phone: document.getElementById("editHospitalPhone").value.trim(),
                                status: document.getElementById("editHospitalStatus").value
                            }).then(function () {
                                toast("Hospital updated.");
                                hModal.classList.remove("visible");
                                loadHospitalsTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                            }).catch(function (err) { toast(err.message || "Failed", "error"); });
                        };
                        hModal.classList.add("visible");
                        document.body.style.overflow = "hidden";
                    } else if (titlePage.indexOf("Shelters") !== -1) {
                        e.preventDefault();
                        var sid = tr.getAttribute("data-shelter-id");
                        var sModal = document.getElementById("shelterEditModal");
                        if (!sModal || !sid) return;
                        var cs = tr.querySelectorAll("td");
                        document.getElementById("editShelterName").value = (cs[1] && cs[1].textContent.trim()) || "";
                        var sts = (cs[2] && cs[2].textContent.toLowerCase().indexOf("full") !== -1) ? "full" : "open";
                        document.getElementById("editShelterStatus").value = sts;
                        document.getElementById("editShelterMedical").checked = (cs[3] && cs[3].textContent.toLowerCase().indexOf("yes") !== -1);
                        document.getElementById("editShelterCapacity").value = (cs[4] && cs[4].textContent.trim()) || "0";
                        sModal.querySelector("form").onsubmit = function (ev) {
                            ev.preventDefault();
                            window.CrisisControlAPI.patch("admin/shelters/" + sid, {
                                name_en: document.getElementById("editShelterName").value.trim(),
                                status: document.getElementById("editShelterStatus").value,
                                medical_available: document.getElementById("editShelterMedical").checked,
                                capacity: parseInt(document.getElementById("editShelterCapacity").value || "0", 10)
                            }).then(function () {
                                toast("Shelter updated.");
                                sModal.classList.remove("visible");
                                loadSheltersTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                            }).catch(function (err) { toast(err.message || "Failed", "error"); });
                        };
                        sModal.classList.add("visible");
                        document.body.style.overflow = "hidden";
                    } else if (titlePage.indexOf("Crisis Alerts") !== -1) {
                        e.preventDefault();
                        var alertItem = link.closest(".alert-item");
                        var aModal = document.getElementById("alertEditModal");
                        if (!alertItem || !aModal) return;
                        var aId = alertItem.getAttribute("data-alert-id") || "";
                        var titleEl = alertItem.querySelector(".body h4");
                        var bodyEl = alertItem.querySelector(".body p");
                        var sevEl = alertItem.querySelector(".severity");
                        var metaEl = alertItem.querySelector(".body .meta");
                        var startVal = "";
                        var endVal = "";
                        if (metaEl) {
                            var metaText = metaEl.textContent || "";
                            var m = metaText.match(/Started:\s*([^·]+)(?:·\s*Ends:\s*(.+))?/i);
                            if (m) {
                                startVal = (m[1] || "").trim();
                                endVal = (m[2] || "").trim();
                            }
                        }
                        var sevVal = "high";
                        if (sevEl && sevEl.classList.contains("medium")) sevVal = "medium";
                        else if (sevEl && sevEl.classList.contains("low")) sevVal = "low";
                        var idInput = document.getElementById("alertId");
                        if (!idInput) {
                            idInput = document.createElement("input");
                            idInput.type = "hidden";
                            idInput.id = "alertId";
                            var formAlert = aModal.querySelector("form");
                            if (formAlert) formAlert.appendChild(idInput);
                        }
                        idInput.value = aId;
                        if (document.getElementById("alertTitle")) document.getElementById("alertTitle").value = titleEl ? titleEl.textContent.trim() : "";
                        if (document.getElementById("alertBody")) document.getElementById("alertBody").value = bodyEl ? bodyEl.textContent.trim() : "";
                        if (document.getElementById("alertSeverity")) document.getElementById("alertSeverity").value = sevVal;
                        if (document.getElementById("alertStart")) document.getElementById("alertStart").value = startVal;
                        if (document.getElementById("alertEnd")) document.getElementById("alertEnd").value = endVal;
                        var modalTitle = document.getElementById("alertModalTitle");
                        if (modalTitle) modalTitle.textContent = "Edit alert";
                        aModal.classList.add("visible");
                        document.body.style.overflow = "hidden";
                    }
                }

                if (text.indexOf("delete") !== -1 && link.classList.contains("danger")) {
                    var h1d = content.querySelector("h1");
                    var pageTitle = h1d ? h1d.textContent : "";
                    if (pageTitle.indexOf("Crisis Alerts") !== -1) {
                        e.preventDefault();
                        var itemAlert = link.closest(".alert-item");
                        var aid = itemAlert ? itemAlert.getAttribute("data-alert-id") : "";
                        if (!aid) return;
                        window.CrisisControlAPI.delete("admin/crisis-alerts/" + aid).then(function () {
                            toast("Alert deleted.");
                            loadAlertsPage();
                        }).catch(function (err) { toast(err.message || "Failed", "error"); });
                        return;
                    }
                    if (pageTitle.indexOf("Hospitals") !== -1) {
                        e.preventDefault();
                        var hid2 = tr.getAttribute("data-hospital-id");
                        if (!hid2) return;
                        window.CrisisControlAPI.delete("admin/hospitals/" + hid2).then(function () {
                            toast("Hospital deleted.");
                            loadHospitalsTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                        }).catch(function (err) { toast(err.message || "Failed", "error"); });
                        return;
                    }
                    if (pageTitle.indexOf("Shelters") !== -1) {
                        e.preventDefault();
                        var sid2 = tr.getAttribute("data-shelter-id");
                        if (!sid2) return;
                        window.CrisisControlAPI.delete("admin/shelters/" + sid2).then(function () {
                            toast("Shelter deleted.");
                            loadSheltersTable().then(function () { if (window.__adminBindFilters) window.__adminBindFilters(); });
                        }).catch(function (err) { toast(err.message || "Failed", "error"); });
                        return;
                    }
                }
            });
        });
    }

    function runPageLoader() {
        var path = window.location.pathname.split("/").pop() || "";
        if (!window.CrisisControlAPI) return Promise.resolve();
        var p = Promise.resolve();
        if (path === "admin.html") p = loadDashboard();
        else if (path === "users.html") p = loadUsersTable();
        else if (path === "reports.html") p = loadReportsTable();
        else if (path === "hospitals.html") p = loadHospitalsTable();
        else if (path === "shelters.html") p = loadSheltersTable();
        else if (path === "incidents.html") p = loadIncidentsFromMap();
        else if (path === "alerts.html") {
            p = loadAlertsPage().then(function () {
                var btn = document.getElementById("newAlertBtn");
                var modal = document.getElementById("alertEditModal");
                var form = document.getElementById("alertEditForm");
                if (btn && modal) {
                    btn.addEventListener("click", function () {
                        modal.classList.add("visible");
                        document.body.style.overflow = "hidden";
                    });
                }
                if (form && modal) {
                    form.addEventListener("submit", function (e) {
                        e.preventDefault();
                        tryModalFormSubmit(form, modal);
                    });
                }
            });
        } else if (path === "settings.html") p = loadSettingsPage();
        else if (path === "audit.html") p = loadAuditPage().then(function () { wireAuditFilters(); });
        return p.then(function () {
            return loadAdminNotifications();
        }).then(function () {
            if (window.__adminBindFilters) window.__adminBindFilters();
        }).catch(function () {});
    }

    window.AdminApi = {
        tryModalFormSubmit: tryModalFormSubmit,
        bindVerifyResolveApi: bindVerifyResolveApi
    };

    document.addEventListener("DOMContentLoaded", function () {
        if (typeof window.CRISIS_API_BASE === "undefined") return;
        if (!ensureAuth()) return;
        hydrateUserChrome();
        bindLogout();
        wireAdminNotificationsReadAll();
        wireCsvExports();
        runPageLoader();
        setInterval(function () { loadAdminNotifications(); }, 15000);
    });
})();
