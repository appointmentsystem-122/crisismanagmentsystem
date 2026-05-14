document.addEventListener("DOMContentLoaded", () => {
    function getStoredLang() {
        try { return localStorage.getItem("lang") || "en"; } catch (e) { return "en"; }
    }
    function getStoredTheme() {
        try { return localStorage.getItem("theme") || "light"; } catch (e) { return "light"; }
    }
    function applyUserTheme(theme) {
        const body = document.body;
        if (!body) return;
        body.classList.toggle("user-dark", String(theme).toLowerCase() === "dark");
        document.documentElement.setAttribute("data-theme", String(theme).toLowerCase() === "dark" ? "dark" : "light");
    }
    function applyUserLanguage(lang) {
        const isAr = String(lang).toLowerCase() === "ar";
        document.documentElement.lang = isAr ? "ar" : "en";
        document.documentElement.dir = isAr ? "rtl" : "ltr";

        const t = isAr ? {
            dashboard: "لوحة التحكم",
            report: "الإبلاغ عن كارثة",
            shelters: "عرض الملاجئ",
            alerts: "التنبيهات",
            guide: "دليل الطوارئ",
            profile: "الملف الشخصي",
            settings: "الإعدادات",
            logout: "تسجيل الخروج",
            user: "مستخدم",
            normalUser: "مستخدم عادي",
            search: "ابحث...",
            saveChanges: "حفظ التغييرات",
            reset: "إعادة التعيين"
        } : {
            dashboard: "Dashboard",
            report: "Report Disaster",
            shelters: "View Shelters",
            alerts: "Alerts",
            guide: "Emergency Guide",
            profile: "Profile",
            settings: "setting",
            logout: "Logout",
            user: "User",
            normalUser: "Normal User",
            search: "Search disasters, shelters...",
            saveChanges: "Save Changes",
            reset: "Reset"
        };

        document.querySelectorAll(".sidebar-nav a span").forEach((el) => {
            const txt = (el.textContent || "").trim().toLowerCase();
            if (txt.includes("dashboard") || txt.includes("لوحة")) el.textContent = t.dashboard;
            else if (txt.includes("report disaster") || txt.includes("الإبلاغ")) el.textContent = t.report;
            else if (txt.includes("view shelters") || txt.includes("الملاج")) el.textContent = t.shelters;
            else if (txt.includes("alerts") || txt.includes("التنبيه")) el.textContent = t.alerts;
            else if (txt.includes("emergency guide") || txt.includes("دليل")) el.textContent = t.guide;
            else if (txt.includes("profile") || txt.includes("الملف")) el.textContent = t.profile;
            else if (txt.includes("setting") || txt.includes("الإعداد")) el.textContent = t.settings;
        });
        const search = document.getElementById("globalSearch");
        if (search) search.placeholder = t.search;
        document.querySelectorAll("#userDropdownMenu a").forEach((a) => {
            const tx = (a.textContent || "").toLowerCase();
            if (tx.includes("profile") || tx.includes("الملف")) a.innerHTML = "<i class=\"fa-solid fa-user\"></i> " + t.profile;
            if (tx.includes("setting") || tx.includes("الإعداد")) a.innerHTML = "<i class=\"fa-solid fa-gear\"></i> " + t.settings;
            if (tx.includes("logout") || tx.includes("تسجيل")) a.innerHTML = "<i class=\"fa-solid fa-arrow-right-from-bracket\"></i> " + t.logout;
        });
        const headerUser = document.querySelector("#userDropdownBtn > span");
        if (headerUser && (!headerUser.dataset.userHydrated) && (!headerUser.textContent || ["user", "مستخدم"].includes(headerUser.textContent.trim().toLowerCase()))) headerUser.textContent = t.user;
        const miniName = document.querySelector(".user-user-mini .name");
        if (miniName && (!miniName.dataset.userHydrated) && (!miniName.textContent || miniName.textContent.trim().toLowerCase() === "user" || miniName.textContent.trim() === "مستخدم")) miniName.textContent = t.user;
        const miniRole = document.querySelector(".user-user-mini .role");
        if (miniRole && (!miniRole.dataset.userHydrated) && (!miniRole.textContent || miniRole.textContent.toLowerCase().includes("normal user") || miniRole.textContent.includes("عادي"))) miniRole.textContent = t.normalUser;
        document.querySelectorAll("button[type='submit'], .btn.btn-primary").forEach((btn) => {
            const tx = (btn.textContent || "").trim().toLowerCase();
            if (tx === "save changes" || tx === "حفظ التغييرات") btn.textContent = t.saveChanges;
        });
        document.querySelectorAll("button[type='reset'], .btn.btn-secondary").forEach((btn) => {
            const tx = (btn.textContent || "").trim().toLowerCase();
            if (tx === "reset" || tx === "إعادة التعيين") btn.textContent = t.reset;
        });
    }
    window.applyUserPreferencesGlobal = function () {
        applyUserTheme(getStoredTheme());
        applyUserLanguage(getStoredLang());
    };
    window.applyUserPreferencesGlobal();

    if (window.CrisisAuthGuard) {
        window.CrisisAuthGuard.requireSession({ allowRoles: ["citizen"] });
        window.CrisisAuthGuard.bindLogout({
            logoutSelector: "#userDropdownMenu a, .sidebar-nav a, .sidebar-footer a",
            logoutRedirect: "../login-signup-page.html"
        });
    }

    // ================== Counters ==================
    animateCounter("kpiReports", 0);
    animateCounter("kpiActive", 0);
    animateCounter("kpiAlerts", 0);
    animateCounter("kpiShelters", 0);

    function setCount(id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = String(value || 0);
    }

    function esc(v) {
        return String(v == null ? "" : v)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function safeJsonParse(raw) {
        try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
    }

    function citizenRoleLabel(role) {
        const r = String(role || "citizen").toLowerCase();
        if (r === "admin") return "Admin";
        if (r === "operator") return "Operator";
        if (r === "medical" || r === "medical team" || r === "medical_team") return "Medical Team";
        return "Normal User";
    }

    function hydrateCitizenIdentity(user) {
        if (!user) return;
        const name = String(user.full_name || user.full_name_en || user.name || user.email || "User").trim() || "User";
        const role = citizenRoleLabel(user.role || user.role_code);
        const letter = (name.charAt(0) || "U").toUpperCase();

        document.querySelectorAll(".user-btn .avatar, .user-user-mini .avatar, .profile-card .avatar-large").forEach(function (el) {
            el.textContent = letter;
        });

        document.querySelectorAll("#userDropdownBtn > span, .user-btn > span").forEach(function (el) {
            el.textContent = name;
            el.dataset.userHydrated = "1";
            el.title = name;
        });

        document.querySelectorAll(".user-user-mini .name").forEach(function (el) {
            el.textContent = name;
            el.dataset.userHydrated = "1";
            el.title = name;
        });

        document.querySelectorAll(".user-user-mini .role, .profile-card .role").forEach(function (el) {
            el.textContent = role;
            el.dataset.userHydrated = "1";
        });

        const profileName = document.querySelector(".profile-card h2");
        if (profileName) profileName.textContent = name;
        const profileEmail = document.querySelector(".profile-card .email");
        if (profileEmail && user.email) profileEmail.textContent = user.email;
    }

    function loadCitizenIdentity() {
        const cached = safeJsonParse(localStorage.getItem("crisis_user"));
        if (cached) hydrateCitizenIdentity(cached);
        if (window.CrisisControlAPI && window.CrisisControlAPI.get) {
            window.CrisisControlAPI.get("auth/me").then(function (res) {
                const u = res && res.data ? res.data : null;
                if (!u) return;
                try { localStorage.setItem("crisis_user", JSON.stringify(u)); } catch (e) {}
                hydrateCitizenIdentity(u);
            }).catch(function () {});
        }
    }

    window.CrisisCitizenHydrateIdentity = hydrateCitizenIdentity;
    window.CrisisCitizenLoadIdentity = loadCitizenIdentity;

    function ensureUserUiKit() {
        if (window.CrisisUserUI) return window.CrisisUserUI;

        function buildOverlay(kind, options) {
            const opts = options || {};
            const overlay = document.createElement("div");
            overlay.className = "cc-dialog-overlay";
            overlay.innerHTML = "<div class=\"cc-dialog cc-dialog-" + kind + "\" role=\"dialog\" aria-modal=\"true\">" +
                "<div class=\"cc-dialog-icon\"><i class=\"fa-solid " + esc(opts.icon || "fa-circle-info") + "\"></i></div>" +
                "<div class=\"cc-dialog-content\">" +
                "<h3>" + esc(opts.title || "Notification") + "</h3>" +
                "<p>" + esc(opts.message || "") + "</p>" +
                "</div>" +
                "<div class=\"cc-dialog-actions\"></div>" +
                "</div>";
            document.body.appendChild(overlay);
            requestAnimationFrame(function () { overlay.classList.add("visible"); });
            return overlay;
        }

        function closeOverlay(overlay) {
            if (!overlay) return;
            overlay.classList.remove("visible");
            setTimeout(function () { overlay.remove(); }, 180);
        }

        function alertBox(options) {
            return new Promise(function (resolve) {
                const opts = typeof options === "string" ? { message: options } : (options || {});
                const overlay = buildOverlay(opts.variant || "success", opts);
                const actions = overlay.querySelector(".cc-dialog-actions");
                const ok = document.createElement("button");
                ok.type = "button";
                ok.className = "btn btn-primary";
                ok.textContent = opts.okText || "OK";
                actions.appendChild(ok);
                ok.focus();
                ok.addEventListener("click", function () { closeOverlay(overlay); resolve(true); });
            });
        }

        function confirmBox(options) {
            return new Promise(function (resolve) {
                const opts = options || {};
                const overlay = buildOverlay("danger", Object.assign({ icon: "fa-trash-can" }, opts));
                const actions = overlay.querySelector(".cc-dialog-actions");
                const cancel = document.createElement("button");
                cancel.type = "button";
                cancel.className = "btn btn-secondary";
                cancel.textContent = opts.cancelText || "Cancel";
                const ok = document.createElement("button");
                ok.type = "button";
                ok.className = "btn btn-danger";
                ok.textContent = opts.okText || "Delete";
                actions.appendChild(cancel);
                actions.appendChild(ok);
                cancel.focus();
                cancel.addEventListener("click", function () { closeOverlay(overlay); resolve(false); });
                ok.addEventListener("click", function () { closeOverlay(overlay); resolve(true); });
                overlay.addEventListener("click", function (e) {
                    if (e.target === overlay) { closeOverlay(overlay); resolve(false); }
                }, { once: true });
            });
        }

        function toast(message, type) {
            let container = document.querySelector(".user-toast-container");
            if (!container) {
                container = document.createElement("div");
                container.className = "user-toast-container";
                document.body.appendChild(container);
            }
            const toastEl = document.createElement("div");
            toastEl.className = "user-toast " + (type || "success");
            toastEl.textContent = message;
            container.appendChild(toastEl);
            setTimeout(function () { toastEl.remove(); }, 3200);
        }

        window.CrisisUserUI = { alert: alertBox, confirm: confirmBox, toast: toast };
        return window.CrisisUserUI;
    }

    const userUi = ensureUserUiKit();
    function showToast(message, type) { userUi.toast(message, type || "success"); }
    loadCitizenIdentity();

    function loadCitizenDashboardData() {
        if (!window.CrisisControlAPI) return;
        Promise.all([
            window.CrisisControlAPI.get("reports/mine?limit=100"),
            window.CrisisControlAPI.get("shelters"),
            window.CrisisControlAPI.get("crisis-alerts"),
            window.CrisisControlAPI.get("live/overview")
        ]).then(([myReportsRes, sheltersRes, alertsRes, liveRes]) => {
            const myReports = (myReportsRes && myReportsRes.data) ? myReportsRes.data : [];
            const shelters = (sheltersRes && sheltersRes.data) ? sheltersRes.data : [];
            const alerts = (alertsRes && alertsRes.data) ? alertsRes.data : [];
            setCount("kpiReports", myReports.length);
            setCount("kpiActive", myReports.filter(r => ["pending", "verified", "in_progress"].includes(String(r.status || "").toLowerCase())).length);
            setCount("kpiAlerts", alerts.length);
            setCount("kpiShelters", shelters.length);
            renderLiveWeather(liveRes && liveRes.data ? liveRes.data.weather : null);
            renderReportsTable(myReports);
            loadCitizenNotifications();
        }).catch(() => {});
    }

    function renderLiveWeather(weather) {
        const box = document.getElementById("liveWeatherText");
        if (!box || !weather) return;
        const t = weather.temperature_c == null ? "-" : String(weather.temperature_c) + "C";
        const w = weather.wind_kmh == null ? "-" : String(weather.wind_kmh) + " km/h";
        box.textContent = "Weather: " + t + ", Wind: " + w;
    }

    function notificationSeverityClass(severity) {
        const level = String(severity || "info").toLowerCase();
        if (level === "critical" || level === "high" || level === "danger") return " severity-high";
        if (level === "warning" || level === "medium") return " severity-medium";
        if (level === "low") return " severity-low";
        return " severity-info";
    }

    function ensureCitizenMarkAllButton() {
        const header = document.querySelector(".notif-header");
        if (!header || document.getElementById("notifMarkAllReadBtn")) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.id = "notifMarkAllReadBtn";
        btn.className = "icon-btn";
        btn.title = "Mark all as read";
        btn.textContent = "Read all";
        header.insertBefore(btn, header.querySelector(".close-notif") || null);
        btn.addEventListener("click", function () {
            if (!window.CrisisControlAPI) return;
            window.CrisisControlAPI.patch("notifications/read-all", {}).then(function () {
                loadCitizenNotifications();
            }).catch(() => {});
        });
    }

    function markCitizenNotificationRead(id) {
        if (!id || !window.CrisisControlAPI) return;
        window.CrisisControlAPI.patch("notifications/" + encodeURIComponent(id) + "/read", {}).then(function () {
            loadCitizenNotifications();
        }).catch(() => {});
    }

    function loadCitizenNotifications() {
        if (!window.CrisisControlAPI) return;
        const list = document.querySelector(".notif-list");
        if (!list) return;
        ensureCitizenMarkAllButton();
        Promise.all([
            window.CrisisControlAPI.get("notifications?limit=30"),
            window.CrisisControlAPI.get("notifications/unread-count")
        ]).then(function ([res, unreadRes]) {
            const rows = res && res.data ? res.data : [];
            const unread = unreadRes && unreadRes.data ? Number(unreadRes.data.count || 0) : 0;
            const badge = document.getElementById("notifCount") || document.querySelector("#notifBtn .badge");
            if (badge) badge.textContent = String(unread);
            if (!rows.length) {
                list.innerHTML = "<li class=\"notif-empty\"><div class=\"notif-empty-icon\"><i class=\"fa-regular fa-bell\"></i></div><strong>No notifications</strong><span>You are all caught up.</span></li>";
                return;
            }
            list.innerHTML = rows.map(function (n) {
                const when = String(n.created_at || "").replace("T", " ").slice(0, 16);
                const bodyText = n.body ? esc(String(n.body).slice(0, 180)) : "";
                const body = bodyText ? "<span class=\"notif-body\">" + bodyText + "</span>" : "";
                const unreadClass = Number(n.is_read) ? "" : " unread";
                const severity = String(n.severity || "info").toLowerCase();
                return "<li class=\"notif-row" + notificationSeverityClass(n.severity) + unreadClass + "\" data-notif-id=\"" + esc(n.id) + "\">" +
                    "<span class=\"notif-dot\"></span>" +
                    "<div class=\"notif-main\"><div class=\"notif-title-line\"><strong>" + esc(n.title || "Notification") + "</strong><span class=\"notif-severity\">" + esc(severity) + "</span></div>" + body + "</div>" +
                    "<time>" + esc(when) + "</time>" +
                    "</li>";
            }).join("");
            list.querySelectorAll("[data-notif-id]").forEach(function (item) {
                item.addEventListener("click", function () {
                    markCitizenNotificationRead(item.getAttribute("data-notif-id"));
                });
            });
        }).catch(() => {});
    }

    function renderReportsTable(rows) {
        const tbody = document.getElementById("reportsTable");
        if (!tbody) return;
        window.__myReportsById = {};
        if (!rows || !rows.length) {
            tbody.innerHTML = "<tr><td colspan=\"5\">No reports submitted yet.</td></tr>";
            return;
        }
        tbody.innerHTML = rows.map((r) => {
            try { window.__myReportsById[String(r.id)] = r; } catch (e) {}
            const typeName = r.type_name || r.type_code || "-";
            const loc = r.location_text || "-";
            const status = String(r.status || "pending");
            const date = String(r.created_at || "").replace("T", " ").slice(0, 16);
            return "<tr>" +
                "<td>" + typeName + "</td>" +
                "<td>" + loc + "</td>" +
                "<td>" + status + "</td>" +
                "<td>" + date + "</td>" +
                "<td>" +
                "<a href=\"#\" class=\"report-action\" data-action=\"view\" data-report-id=\"" + esc(r.id) + "\">View</a> " +
                "<a href=\"#\" class=\"report-action danger\" data-action=\"delete\" data-report-id=\"" + esc(r.id) + "\">Delete</a>" +
                "</td>" +
                "</tr>";
        }).join("");
    }

    function openReportModal(r) {
        const modal = document.getElementById("reportDetailsModal");
        if (!modal) return;
        const setVal = (id, v) => {
            const el = document.getElementById(id);
            if (!el) return;
            if (el.tagName === "TEXTAREA") el.value = v || "";
            else el.value = v || "";
        };
        setVal("viewReportId", String(r.id || ""));
        setVal("viewReportTitle", String(r.title || ""));
        setVal("viewReportType", String(r.type_name || r.type_code || ""));
        setVal("viewReportLocation", String(r.location_text || (r.lat && r.lng ? (r.lat + ", " + r.lng) : "") || ""));
        setVal("viewReportStatus", String(r.status || ""));
        setVal("viewReportPriority", String(r.priority || ""));
        setVal("viewReportCreated", String(r.created_at || "").replace("T", " ").slice(0, 16));
        setVal("viewReportDescription", String(r.description || ""));
        modal.classList.add("visible");
        document.body.style.overflow = "hidden";
    }

    function closeReportModal() {
        const modal = document.getElementById("reportDetailsModal");
        if (!modal) return;
        modal.classList.remove("visible");
        document.body.style.overflow = "";
    }

    function bindReportModal() {
        const modal = document.getElementById("reportDetailsModal");
        if (!modal) return;
        const close1 = document.getElementById("closeReportDetails");
        const close2 = document.getElementById("closeReportDetailsFooter");
        if (close1) close1.addEventListener("click", closeReportModal);
        if (close2) close2.addEventListener("click", closeReportModal);
        modal.addEventListener("click", (e) => {
            if (e.target === modal) closeReportModal();
        });
    }

    loadCitizenDashboardData();
    bindReportModal();
    setInterval(() => {
        loadCitizenDashboardData();
    }, 15000);

    const reportsTbody = document.getElementById("reportsTable");
    if (reportsTbody) {
        reportsTbody.addEventListener("click", (e) => {
            const a = e.target.closest("a.report-action");
            if (!a) return;
            e.preventDefault();
            const action = a.getAttribute("data-action");
            const rid = a.getAttribute("data-report-id");
            if (!rid) return;
            if (action === "view") {
                const cached = window.__myReportsById ? window.__myReportsById[String(rid)] : null;
                if (cached) return openReportModal(cached);
                if (window.CrisisControlAPI) {
                    window.CrisisControlAPI.get("reports/" + encodeURIComponent(String(rid))).then((res) => {
                        if (res && res.data) openReportModal(res.data);
                    }).catch(() => {});
                }
                return;
            }
            if (action === "delete") {
                if (!window.CrisisControlAPI || !window.CrisisControlAPI.delete) return;
                userUi.confirm({
                    title: "Delete report?",
                    message: "This report will be permanently removed from the database. This action cannot be undone.",
                    okText: "Delete report",
                    cancelText: "Keep report"
                }).then((confirmed) => {
                    if (!confirmed) return;
                    window.CrisisControlAPI.delete("reports/" + encodeURIComponent(String(rid))).then(() => {
                        closeReportModal();
                        showToast("Report deleted successfully.", "success");
                        loadCitizenDashboardData();
                    }).catch((err) => {
                        showToast(err && err.message ? err.message : "Delete failed.", "error");
                    });
                });
            }
        });
    }

    function animateCounter(id, target) {
        const element = document.getElementById(id);
        if (!element) return;

        let count = 0;
        let speed = 20;

        const interval = setInterval(() => {
            count++;
            element.textContent = count;
            if (count >= target) {
                element.textContent = target;
                clearInterval(interval);
            }
        }, speed);
    }

    // ================== Header user dropdown ==================
    function initHeaderUserDropdown() {
        const dropdown = document.getElementById("userDropdown");
        const dropdownBtn = document.getElementById("userDropdownBtn");
        const dropdownMenu = document.getElementById("userDropdownMenu") || (dropdown ? dropdown.querySelector(".dropdown-menu") : null);

        if (!dropdown || !dropdownBtn || !dropdownMenu || dropdown.dataset.bound === "1") return;
        dropdown.dataset.bound = "1";
        dropdownMenu.id = dropdownMenu.id || "userDropdownMenu";
        dropdownBtn.setAttribute("aria-haspopup", "menu");
        dropdownBtn.setAttribute("aria-expanded", "false");
        dropdownMenu.setAttribute("role", "menu");

        function setOpen(open) {
            dropdown.classList.toggle("open", open);
            dropdownMenu.classList.toggle("show", open);
            dropdownBtn.setAttribute("aria-expanded", open ? "true" : "false");
        }

        dropdownBtn.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(!dropdown.classList.contains("open"));
        });

        dropdownMenu.addEventListener("click", function (event) {
            event.stopPropagation();
        });

        document.addEventListener("click", function (event) {
            if (!dropdown.contains(event.target)) {
                setOpen(false);
            }
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                setOpen(false);
                dropdownBtn.blur();
            }
        });
    }

    initHeaderUserDropdown();

    // ================== Notifications ==================
    const notifBtn = document.getElementById("notifBtn");
    const notifPanel = document.getElementById("notifPanel");
    const closeNotif = document.getElementById("closeNotif");

    if (notifBtn && notifPanel) {
        notifBtn.addEventListener("click", () => {
            notifPanel.classList.add("open", "visible");
            loadCitizenNotifications();
        });
    }

    if (closeNotif && notifPanel) {
        closeNotif.addEventListener("click", () => {
            notifPanel.classList.remove("open", "visible");
        });
    }

    // ================== Sidebar ==================
    const sidebar = document.getElementById("userSidebar");
    const openBtn = document.getElementById("sidebarOpen");
    const closeBtn = document.getElementById("sidebarClose");
    const overlay = document.getElementById("userOverlay");

    if (sidebar && openBtn && overlay) {
        openBtn.addEventListener("click", () => {
            sidebar.classList.add("mobile-open");
            overlay.classList.add("show");
        });
    }

    if (sidebar && closeBtn && overlay) {
        closeBtn.addEventListener("click", () => {
            sidebar.classList.remove("mobile-open");
            overlay.classList.remove("show");
        });
    }

    if (sidebar && overlay) {
        overlay.addEventListener("click", () => {
            sidebar.classList.remove("mobile-open");
            overlay.classList.remove("show");
        });
    }

    // ================== Phone Toast ==================
    function showPhoneToast(message, type="medium", title) {
        const container = document.getElementById("phone-toast-container");
        if (!container) return;

        const toast = document.createElement("div");
        toast.classList.add("phone-toast", type);
        const icon = type === "high"
            ? "fa-triangle-exclamation"
            : type === "low"
            ? "fa-circle-check"
            : "fa-bell";
        const t = title || (type === "high" ? "High risk" : type === "low" ? "Update" : "Alert");
        toast.innerHTML =
            `<div class="ico"><i class="fa-solid ${icon}"></i></div>` +
            `<div class="meta"><div class="t">${esc(t)}</div><div class="b">${esc(message)}</div></div>` +
            `<div class="when">${esc(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))}</div>`;
        container.prepend(toast);

        setTimeout(() => {
            toast.style.animation = "slideOutUp 0.5s forwards";
            toast.addEventListener("animationend", () => toast.remove());
        }, 4000);
    }

    // ================== Alerts (fake feed on left phone) ==================
    function startFakePhoneAlerts() {
        const container = document.getElementById("phone-toast-container");
        if (!container) return;
        if (container.dataset.fakeStarted === "1") return;
        container.dataset.fakeStarted = "1";

        const samples = [
            { type: "high", title: "Earthquake alert", msg: "Tremor detected. Stay away from damaged buildings." },
            { type: "medium", title: "Fire alert", msg: "Smoke reported near industrial zone. Units dispatched." },
            { type: "medium", title: "Road closure", msg: "Main highway partially blocked. Use alternate routes." },
            { type: "low", title: "All clear", msg: "Water levels stabilized. Flood risk decreasing." },
            { type: "high", title: "Severe weather", msg: "Strong winds expected in the next hour. Secure loose objects." }
        ];

        // Seed a few toasts
        const seed = [samples[0], samples[1], samples[3]];
        seed.forEach((s, idx) => {
            setTimeout(() => showPhoneToast(s.msg, s.type, s.title), 250 * idx);
        });

        setInterval(() => {
            const s = samples[Math.floor(Math.random() * samples.length)];
            showPhoneToast(s.msg, s.type, s.title);
        }, 4800);
    }

    const sendBtn = document.getElementById("sendAlertBtn");
    const alertInput = document.getElementById("newAlertText");

    if (sendBtn && alertInput) {
        sendBtn.addEventListener("click", () => {
            const text = alertInput.value.trim();
            if(text !== "") {
                showPhoneToast(text, "medium", "User alert");
                alertInput.value = "";
            }
        });

        alertInput.addEventListener("keydown", (e) => {
            if(e.key === "Enter") sendBtn.click();
        });
    }

    // Keep a live clock if present on alerts page
    const clockEl = document.getElementById("phoneClock");
    if (clockEl) {
        const tick = () => {
            clockEl.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        };
        tick();
        setInterval(tick, 30000);
    }
    startFakePhoneAlerts();
    if (window.CrisisControlAPI) {
        loadCitizenNotifications();
        setInterval(loadCitizenNotifications, 15000);
    }
});