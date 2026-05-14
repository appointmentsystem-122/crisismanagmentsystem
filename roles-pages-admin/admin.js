/**
 * CrisisControl Admin – Enterprise front-end (HTML + CSS + JS)
 * Sidebar, filters, export, modals, settings, toast
 */
(function () {
    "use strict";

    // Force logout navigation to login page and clear local auth.
    document.addEventListener("click", function (e) {
        var link = e.target && e.target.closest ? e.target.closest("a") : null;
        if (!link) return;
        var txt = (link.textContent || "").toLowerCase();
        var href = (link.getAttribute("href") || "").toLowerCase();
        if (txt.indexOf("logout") === -1 && href.indexOf("login-signup-page.html") === -1) return;
        e.preventDefault();
        try {
            localStorage.removeItem("crisis_token");
            localStorage.removeItem("crisis_user");
        } catch (x) {}
        window.location.href = "../login-signup-page.html";
    });

    var STORAGE_PREFIX = "admin_";
    var SETTINGS_KEY = STORAGE_PREFIX + "settings";
    var SETTINGS_DEFAULTS = {
        siteName: "CrisisControl",
        defaultLang: "en",
        defaultTheme: "light",
        mapLat: "31.95",
        mapLng: "35.23",
        autoVerify: false,
        maintenanceMode: false
    };
    var currentSettings = null;

    function byId(id) { return document.getElementById(id); }
    function bySel(s) { return document.querySelector(s); }
    function bySelAll(s) { return document.querySelectorAll(s); }

    function escapeHtml(s) {
        if (s == null) return "";
        var d = document.createElement("div");
        d.textContent = s;
        return d.innerHTML;
    }

    function toast(message, type) {
        type = type || "success";
        var container = bySel(".admin-toast-container");
        if (!container) {
            container = document.createElement("div");
            container.className = "admin-toast-container";
            document.body.appendChild(container);
        }
        var t = document.createElement("div");
        t.className = "admin-toast " + type;
        t.setAttribute("role", "alert");
        t.innerHTML = "<i class=\"fa-solid fa-circle-check\"></i> " + escapeHtml(message);
        container.appendChild(t);
        setTimeout(function () {
            t.style.opacity = "0";
            setTimeout(function () { t.remove(); }, 300);
        }, 3000);
    }



    function reportBadgeClass(status) {
        var st = String(status || "").toLowerCase();
        if (st === "resolved") return "resolved";
        if (st === "verified" || st === "in_progress") return "verified";
        return "pending";
    }

    function normaliseStatus(value) {
        var raw = String(value || "").trim();
        if (!raw) return "-";
        return raw.replace(/_/g, " ").replace(/\b\w/g, function (m) { return m.toUpperCase(); });
    }

    function ensureAdminReportDetailsModal() {
        var existing = byId("adminReportQuickViewModal");
        if (existing) return existing;

        var overlay = document.createElement("div");
        overlay.id = "adminReportQuickViewModal";
        overlay.className = "admin-modal-overlay admin-report-view-overlay";
        overlay.setAttribute("aria-hidden", "true");
        overlay.innerHTML =
            "<div class=\"admin-modal admin-report-view-modal\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"adminReportViewTitle\">" +
                "<div class=\"admin-modal-header admin-report-view-header\">" +
                    "<div>" +
                        "<span class=\"admin-modal-eyebrow\">Incident report</span>" +
                        "<h3 id=\"adminReportViewTitle\">Report details</h3>" +
                    "</div>" +
                    "<button type=\"button\" class=\"admin-modal-close\" data-modal-close aria-label=\"Close\"><i class=\"fa-solid fa-times\"></i></button>" +
                "</div>" +
                "<div class=\"admin-modal-body\">" +
                    "<div class=\"report-view-summary\">" +
                        "<div class=\"report-view-icon\"><i class=\"fa-solid fa-triangle-exclamation\"></i></div>" +
                        "<div class=\"report-view-main\">" +
                            "<h4 data-rv=\"title\">Loading...</h4>" +
                            "<p data-rv=\"description\">Fetching report information from the database.</p>" +
                        "</div>" +
                        "<span class=\"status-badge pending\" data-rv=\"status\">Loading</span>" +
                    "</div>" +
                    "<div class=\"report-view-grid\">" +
                        "<div class=\"report-view-field\"><span>ID</span><strong data-rv=\"id\">-</strong></div>" +
                        "<div class=\"report-view-field\"><span>Type</span><strong data-rv=\"type\">-</strong></div>" +
                        "<div class=\"report-view-field\"><span>Location</span><strong data-rv=\"location\">-</strong></div>" +
                        "<div class=\"report-view-field\"><span>Priority</span><strong data-rv=\"priority\">-</strong></div>" +
                        "<div class=\"report-view-field\"><span>Source</span><strong data-rv=\"source\">-</strong></div>" +
                        "<div class=\"report-view-field\"><span>Submitted by</span><strong data-rv=\"createdBy\">-</strong></div>" +
                        "<div class=\"report-view-field\"><span>Created at</span><strong data-rv=\"createdAt\">-</strong></div>" +
                        "<div class=\"report-view-field\"><span>Coordinates</span><strong data-rv=\"coords\">-</strong></div>" +
                    "</div>" +
                "</div>" +
                "<div class=\"admin-modal-footer\">" +
                    "<button type=\"button\" class=\"btn btn-secondary\" data-modal-close>Close</button>" +
                    "<a class=\"btn btn-primary\" data-rv=\"openFull\" href=\"reports.html\">Open reports page</a>" +
                "</div>" +
            "</div>";
        document.body.appendChild(overlay);
        return overlay;
    }

    function setReportViewValue(modal, key, value) {
        var el = modal.querySelector("[data-rv='" + key + "']");
        if (!el) return;
        if (key === "status") {
            var cls = reportBadgeClass(String(value || ""));
            el.className = "status-badge " + cls;
            el.textContent = normaliseStatus(value);
            return;
        }
        el.textContent = value == null || value === "" ? "-" : String(value);
    }

    function rowReportFallback(tr) {
        var cells = tr ? tr.querySelectorAll("td") : [];
        var isDashboard = cells.length === 6;
        return {
            id: tr ? tr.getAttribute("data-report-id") || (cells[0] && cells[0].textContent.trim()) : "",
            title: cells[1] ? cells[1].textContent.trim() : "Report details",
            type_name: cells[2] ? cells[2].textContent.trim() : "-",
            location_text: isDashboard ? "Open the full reports page for location details" : (cells[3] ? cells[3].textContent.trim() : "-"),
            status: tr ? tr.getAttribute("data-status") || (isDashboard ? (cells[3] && cells[3].textContent.trim()) : (cells[4] && cells[4].textContent.trim())) : "",
            created_at: isDashboard ? (cells[4] && cells[4].textContent.trim()) : (cells[5] && cells[5].textContent.trim()),
            description: "Loading the full report details was not possible, so these values were read from the table row."
        };
    }

    function renderReportDetails(modal, data) {
        data = data || {};
        var loc = data.location_text || ((data.lat && data.lng) ? (data.lat + ", " + data.lng) : "-");
        var coords = (data.lat && data.lng) ? (data.lat + ", " + data.lng) : "-";
        var created = data.created_at ? String(data.created_at).replace("T", " ").slice(0, 16) : "-";
        setReportViewValue(modal, "id", data.id);
        setReportViewValue(modal, "title", data.title || "Report details");
        setReportViewValue(modal, "description", data.description || "No description provided.");
        setReportViewValue(modal, "type", data.type_name || data.type_code || "-");
        setReportViewValue(modal, "location", loc);
        setReportViewValue(modal, "status", data.status || "-");
        setReportViewValue(modal, "priority", normaliseStatus(data.priority || "medium"));
        setReportViewValue(modal, "source", normaliseStatus(data.source || "-"));
        setReportViewValue(modal, "createdBy", data.created_by_email || "-");
        setReportViewValue(modal, "createdAt", created);
        setReportViewValue(modal, "coords", coords);
        var openFull = modal.querySelector("[data-rv='openFull']");
        if (openFull) openFull.href = "reports.html#report-" + encodeURIComponent(String(data.id || ""));
    }

    function openAdminReportDetails(tr) {
        var modal = ensureAdminReportDetailsModal();
        var fallback = rowReportFallback(tr);
        renderReportDetails(modal, fallback);
        modal.classList.add("visible");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";

        var reportId = fallback.id;
        if (!reportId || !window.CrisisControlAPI || !window.CrisisControlAPI.get) return;
        window.CrisisControlAPI.get("reports/" + encodeURIComponent(String(reportId))).then(function (res) {
            renderReportDetails(modal, (res && res.data) || fallback);
        }).catch(function () {
            toast("Could not load full report details. Showing table data instead.", "warning");
        });
    }

    // Expose the professional report details modal so the API integration file
    // can use the same View behavior after dynamic rows are loaded from the database.
    window.openAdminReportDetails = openAdminReportDetails;

    function loadSettings() {
        if (currentSettings) return currentSettings;
        var cfg = {};
        try {
            var saved = localStorage.getItem(SETTINGS_KEY);
            if (saved) cfg = JSON.parse(saved) || {};
        } catch (e) { cfg = {}; }
        currentSettings = Object.assign({}, SETTINGS_DEFAULTS, cfg);
        return currentSettings;
    }

    function saveSettings(obj) {
        currentSettings = Object.assign({}, SETTINGS_DEFAULTS, obj || {});
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings)); } catch (e) {}
        applySettings(currentSettings);
    }

    function applySettings(cfg) {
        cfg = cfg || loadSettings();
        var siteName = cfg.siteName || SETTINGS_DEFAULTS.siteName;
        var isArabic = cfg.defaultLang === "ar";

        // Document title
        if (document.title && document.title.indexOf("|") !== -1) {
            document.title = document.title.replace(/\|.*/, "| " + siteName);
        }

        // Logo text
        var logoSpan = bySel(".sidebar-logo span");
        if (logoSpan) logoSpan.textContent = siteName;

        // Admin body theme
        var body = bySel("body.admin-body");
        if (body) {
            body.classList.toggle("admin-dark", cfg.defaultTheme === "dark");
        }

        // Lang / dir
        var html = document.documentElement;
        if (cfg.defaultLang === "ar") {
            html.lang = "ar";
            html.dir = "rtl";
        } else {
            html.lang = "en";
            html.dir = "ltr";
        }

        applyAdminTranslations(isArabic ? "ar" : "en");

        // Maintenance badge in header
        var header = bySel(".admin-header");
        if (header) {
            var pill = header.querySelector(".maintenance-pill");
            if (!pill) {
                pill = document.createElement("div");
                pill.className = "maintenance-pill";
                pill.innerHTML = "<i class=\"fa-solid fa-wrench\"></i><span>Maintenance mode</span>";
                header.appendChild(pill);
            }
            pill.style.display = cfg.maintenanceMode ? "flex" : "none";
        }
    }

    function applyAdminTranslations(lang) {
        var isAr = lang === "ar";
        var t = isAr ? {
            dashboard: "لوحة التحكم",
            reports: "التقارير",
            incidents: "الحوادث",
            hospitals: "المستشفيات",
            shelters: "الملاجئ",
            users: "المستخدمون",
            audit: "سجل التدقيق",
            alerts: "التنبيهات",
            settings: "الإعدادات",
            search: "بحث...",
            profile: "الملف الشخصي",
            logout: "تسجيل الخروج",
            saveChanges: "حفظ التغييرات",
            reset: "إعادة تعيين"
        } : {
            dashboard: "Dashboard",
            reports: "Reports",
            incidents: "Incidents",
            hospitals: "Hospitals",
            shelters: "Shelters",
            users: "Users",
            audit: "Audit Log",
            alerts: "Alerts",
            settings: "Settings",
            search: "Search...",
            profile: "Profile",
            logout: "Logout",
            saveChanges: "Save changes",
            reset: "Reset"
        };

        bySelAll(".sidebar-nav a span").forEach(function (span) {
            var txt = (span.textContent || "").trim().toLowerCase();
            if (txt.indexOf("dashboard") !== -1 || txt.indexOf("لوحة") !== -1) span.textContent = t.dashboard;
            else if (txt.indexOf("report") !== -1 || txt.indexOf("التقارير") !== -1) span.textContent = t.reports;
            else if (txt.indexOf("incident") !== -1 || txt.indexOf("الحوادث") !== -1) span.textContent = t.incidents;
            else if (txt.indexOf("hospital") !== -1 || txt.indexOf("المستش") !== -1) span.textContent = t.hospitals;
            else if (txt.indexOf("shelter") !== -1 || txt.indexOf("الملاج") !== -1) span.textContent = t.shelters;
            else if (txt.indexOf("user") !== -1 || txt.indexOf("المستخدم") !== -1) span.textContent = t.users;
            else if (txt.indexOf("audit") !== -1 || txt.indexOf("التدقيق") !== -1) span.textContent = t.audit;
            else if (txt.indexOf("alert") !== -1 || txt.indexOf("التنبيه") !== -1) span.textContent = t.alerts;
            else if (txt.indexOf("setting") !== -1 || txt.indexOf("الإعداد") !== -1) span.textContent = t.settings;
        });

        var search = byId("globalSearch");
        if (search) search.placeholder = t.search;

        bySelAll("#userDropdownMenu a").forEach(function (a) {
            var text = (a.textContent || "").toLowerCase();
            if (text.indexOf("profile") !== -1 || text.indexOf("الملف") !== -1) a.innerHTML = "<i class=\"fa-solid fa-user\"></i> " + t.profile;
            if (text.indexOf("logout") !== -1 || text.indexOf("تسجيل") !== -1) a.innerHTML = "<i class=\"fa-solid fa-arrow-right-from-bracket\"></i> " + t.logout;
            if (text.indexOf("setting") !== -1 || text.indexOf("الإعداد") !== -1) a.innerHTML = "<i class=\"fa-solid fa-gear\"></i> " + t.settings;
        });

        bySelAll("button").forEach(function (btn) {
            var label = (btn.textContent || "").trim().toLowerCase();
            if (label === "save changes" || label === "حفظ التغييرات") btn.textContent = t.saveChanges;
            if (label === "reset" || label === "إعادة تعيين") btn.textContent = t.reset;
        });
    }

    function openModal(id) {
        var overlay = bySel(".admin-modal-overlay[data-modal=\"" + id + "\"]") || bySel("#" + id) && bySel("#" + id).closest(".admin-modal-overlay");
        var el = id ? document.getElementById(id) : null;
        if (el && el.classList && el.classList.contains("admin-modal-overlay")) {
            el.classList.add("visible");
            document.body.style.overflow = "hidden";
        }
        var o = bySel(".admin-modal-overlay.visible");
        if (o) document.body.style.overflow = "hidden";
    }

    function closeModal() {
        bySelAll(".admin-modal-overlay.visible").forEach(function (o) {
            o.classList.remove("visible");
        });
        document.body.style.overflow = "";
    }

    function filterTable(table, opts) {
        if (!table) return;
        var tbody = table.querySelector("tbody");
        if (!tbody) return;
        var rows = tbody.querySelectorAll("tr:not(.no-results)");
        var search = (opts.search || "").toLowerCase().trim();
        var filters = opts.filters || {};
        var noRow = tbody.querySelector("tr.no-results");
        if (!noRow) {
            noRow = document.createElement("tr");
            noRow.className = "no-results";
            noRow.innerHTML = "<td colspan=\"20\">No results match your filters.</td>";
            tbody.appendChild(noRow);
        }
        var visible = 0;
        rows.forEach(function (tr) {
            var text = tr.textContent.toLowerCase();
            var show = true;
            if (search && text.indexOf(search) === -1) show = false;
            Object.keys(filters).forEach(function (key) {
                var val = filters[key];
                if (!val) return;
                var dataVal = tr.getAttribute("data-" + key);
                if (dataVal !== undefined && dataVal !== null && dataVal !== "" && dataVal !== val) show = false;
            });
            tr.classList.toggle("hidden-by-filter", !show);
            if (show) visible++;
        });
        noRow.style.display = visible ? "none" : "table-row";
    }

    function bindTableFilters() {
        bySelAll(".admin-content .page-toolbar").forEach(function (toolbar) {
            var card = toolbar.closest(".admin-content");
            if (!card) return;
            var table = card.querySelector(".data-table");
            if (!table) return;
            var searchInput = toolbar.querySelector("input[type=\"search\"]");
            var selects = toolbar.querySelectorAll("select");
            function runFilter() {
                var search = searchInput ? searchInput.value : "";
                var filters = {};
                selects.forEach(function (s) {
                    var id = (s.id || "").replace(/^filter/, "");
                    var key = id ? id.charAt(0).toLowerCase() + id.slice(1) : "";
                    if (key) filters[key] = s.value;
                });
                filterTable(table, { search: search, filters: filters });
            }
            runFilter();
            if (searchInput) {
                searchInput.addEventListener("input", runFilter);
                searchInput.addEventListener("keyup", runFilter);
            }
            selects.forEach(function (s) { s.addEventListener("change", runFilter); });
        });
    }

    function exportTableToCsv(btn) {
        var card = btn.closest(".admin-content");
        if (!card) return;
        var table = card.querySelector(".data-table");
        if (!table) return;
        var ths = table.querySelectorAll("thead th");
        var rows = table.querySelectorAll("tbody tr:not(.no-results):not(.hidden-by-filter)");
        var headers = [];
        ths.forEach(function (th) {
            var t = th.textContent.trim();
            if (t && t !== "Actions") headers.push(t);
        });
        var colCount = headers.length;
        var lines = [headers.map(function (h) { return "\"" + String(h).replace(/"/g, "\"\"") + "\""; }).join(",")];
        rows.forEach(function (tr) {
            var cells = tr.querySelectorAll("td");
            var row = [];
            for (var i = 0; i < colCount && i < cells.length; i++) {
                var cell = cells[i];
                var text = cell.querySelector(".status-badge") ? cell.querySelector(".status-badge").textContent : cell.textContent;
                row.push("\"" + String(text).trim().replace(/"/g, "\"\"") + "\"");
            }
            if (row.length) lines.push(row.join(","));
        });
        var csv = lines.join("\r\n");
        var blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "export-" + (new Date().toISOString().slice(0, 10)) + ".csv";
        a.click();
        URL.revokeObjectURL(a.href);
        toast("Export completed.");
    }

    function bindExport() {
        bySelAll("[data-export-table]").forEach(function (btn) {
            btn.addEventListener("click", function () { exportTableToCsv(btn); });
        });
        bySelAll(".page-toolbar .btn-secondary").forEach(function (btn) {
            if (btn.textContent.indexOf("Export") !== -1 && !btn.dataset.bound) {
                btn.dataset.bound = "1";
                btn.addEventListener("click", function () { exportTableToCsv(btn); });
            }
        });
    }

    function bindModals() {
        bySelAll("[data-modal-open]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                var id = btn.getAttribute("data-modal-open");
                var overlay = document.getElementById(id);
                if (overlay) {
                    overlay.classList.add("visible");
                    document.body.style.overflow = "hidden";
                }
            });
        });
        bySelAll("[data-modal-close], .admin-modal-close").forEach(function (btn) {
            btn.addEventListener("click", closeModal);
        });
        bySelAll(".admin-modal-overlay").forEach(function (overlay) {
            overlay.addEventListener("click", function (e) {
                if (e.target === overlay) closeModal();
            });
        });
    }

    function addRowFromForm(tableId, formId, rowTemplate) {
        var form = document.getElementById(formId);
        var table = document.querySelector(tableId + " tbody");
        if (!form || !table) return;
        form.addEventListener("submit", function (e) {
            e.preventDefault();
            var data = {};
            bySelAll("#" + formId + " [name]").forEach(function (input) {
                if (input.name && input.type !== "submit") data[input.name] = input.type === "checkbox" ? input.checked : input.value;
            });
            var tr = document.createElement("tr");
            tr.innerHTML = rowTemplate(data);
            table.insertBefore(tr, table.querySelector("tr.no-results") || null);
            closeModal();
            form.reset();
            toast("Added successfully.");
        });
    }

    function initSettingsForm() {
        if (typeof window !== "undefined" && window.CRISIS_API_BASE) {
            return;
        }
        var form = bySel("#adminSettingsForm") || bySel(".admin-content form");
        if (!form || !form.closest(".admin-content")) return;
        var cfg = loadSettings();

        // Fill form from settings
        Object.keys(SETTINGS_DEFAULTS).forEach(function (k) {
            var el = form.querySelector("[name=\"" + k + "\"], #" + k);
            if (!el) return;
            var val = cfg[k];
            if (el.type === "checkbox") el.checked = !!val;
            else if (val !== undefined) el.value = val;
        });

        // Apply immediately on settings page load
        applySettings(cfg);

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            var o = {};
            form.querySelectorAll("input, select, textarea").forEach(function (el) {
                var k = el.name || el.id;
                if (k) o[k] = el.type === "checkbox" ? el.checked : el.value;
            });
            saveSettings(o);
            toast("Settings saved.");
        });
        var resetBtn = form.querySelector("button[type=\"button\"]");
        if (resetBtn && resetBtn.textContent.trim().toLowerCase().indexOf("reset") !== -1) {
            resetBtn.addEventListener("click", function () {
                try { localStorage.removeItem(SETTINGS_KEY); } catch (e) {}
                currentSettings = null;
                var cfgReset = loadSettings();
                Object.keys(SETTINGS_DEFAULTS).forEach(function (k) {
                    var el = form.querySelector("[name=\"" + k + "\"], #" + k);
                    if (el) {
                        if (el.type === "checkbox") el.checked = !!cfgReset[k];
                        else el.value = cfgReset[k];
                    }
                });
                applySettings(cfgReset);
                toast("Settings reset to defaults.");
            });
        }
    }

    function bindVerifyResolve() {
        if (typeof window !== "undefined" && window.CRISIS_API_BASE && window.AdminApi && typeof window.AdminApi.bindVerifyResolveApi === "function") {
            window.AdminApi.bindVerifyResolveApi();
            return;
        }
        bySelAll(".admin-content").forEach(function (content) {
            content.addEventListener("click", function (e) {
                var link = e.target.closest("a.action-link");
                if (!link) return;
                var text = link.textContent.toLowerCase();

                // Handle Alerts "End" (list items, not table rows)
                var h1Alerts = content.querySelector("h1");
                if (h1Alerts && h1Alerts.textContent.indexOf("Crisis Alerts") !== -1 &&
                    text.indexOf("end") !== -1 && link.classList.contains("danger")) {
                    e.preventDefault();
                    var item = link.closest(".alert-item");
                    if (item && !item.getAttribute("data-ended")) {
                        item.setAttribute("data-ended", "1");
                        item.style.opacity = "0.55";
                        var sevEl = item.querySelector(".severity");
                        if (sevEl) {
                            sevEl.className = "severity";
                            sevEl.style.background = "var(--admin-text-muted)";
                        }
                        var meta = item.querySelector(".meta");
                        var now = new Date().toISOString().slice(0, 16).replace("T", " ");
                        if (meta) {
                            meta.textContent = meta.textContent + " · Ended: " + now;
                        }
                        link.textContent = "Ended";
                        link.classList.remove("danger");
                        link.style.pointerEvents = "none";
                        link.style.opacity = "0.6";
                        toast("Alert ended.");
                    }
                    return;
                }

                var tr = link.closest("tr");
                if (!tr) return;

                // Handle "View" actions (reports & incidents)
                if (text.indexOf("view") !== -1) {
                    e.preventDefault();
                    if (tr.getAttribute("data-report-id")) {
                        openAdminReportDetails(tr);
                        return;
                    }
                    var cells = tr.querySelectorAll("td");
                    var id = cells[0] && cells[0].textContent.trim();
                    var c1 = cells[1] && cells[1].textContent.trim();
                    var c2 = cells[2] && cells[2].textContent.trim();
                    var c3 = cells[3] && cells[3].textContent.trim();
                    var status = cells[4] && cells[4].textContent.trim();
                    var date = cells[5] && cells[5].textContent.trim();

                    var h1 = content.querySelector("h1");
                    var titleText = h1 ? h1.textContent : "";
                    if (titleText.indexOf("Incident Reports") !== -1) {
                        var modal = byId("reportDetailsModal");
                        if (modal) {
                            var setVal = function (id2, val) {
                                var el = byId(id2);
                                if (el) el.value = val || "";
                            };
                            setVal("viewReportId", id);
                            setVal("viewReportTitle", c1);
                            setVal("viewReportType", c2);
                            setVal("viewReportLocation", c3);
                            setVal("viewReportStatus", status);
                            setVal("viewReportDate", date);
                            modal.classList.add("visible");
                            document.body.style.overflow = "hidden";
                        }
                    } else if (titleText.indexOf("Map Incidents") !== -1) {
                        var imod = byId("incidentDetailsModal");
                        if (imod) {
                            var setValI = function (id2, val) {
                                var el = byId(id2);
                                if (el) el.value = val || "";
                            };
                            setValI("viewIncidentId", id);
                            setValI("viewIncidentName", c1);
                            setValI("viewIncidentType", c2);
                            setValI("viewIncidentLocation", c3);
                            setValI("viewIncidentStatus", status);
                            setValI("viewIncidentDate", date);
                            imod.classList.add("visible");
                            document.body.style.overflow = "hidden";
                        }
                    }
                    return;
                }

                var statusCell = tr.querySelector("td:nth-child(5)") || tr.querySelector("td:nth-child(6)");
                if (text.indexOf("verify") !== -1 && statusCell) {
                    e.preventDefault();
                    var badge = statusCell.querySelector(".status-badge");
                    if (badge) {
                        badge.textContent = "Verified";
                        badge.className = "status-badge verified";
                        tr.setAttribute("data-status", "verified");
                        toast("Report verified.");
                    }
                } else if (text.indexOf("resolve") !== -1 && statusCell) {
                    e.preventDefault();
                    var badge = statusCell.querySelector(".status-badge");
                    if (badge) {
                        badge.textContent = "Resolved";
                        badge.className = "status-badge resolved";
                        tr.setAttribute("data-status", "resolved");
                        toast("Incident resolved.");
                    }
                } else if (text.indexOf("edit") !== -1) {
                    e.preventDefault();
                    var cellsEdit = tr.querySelectorAll("td");
                    var h1e = content.querySelector("h1");
                    var titlePage = h1e ? h1e.textContent : "";

                    if (titlePage.indexOf("Hospitals") !== -1) {
                        var hModal = byId("hospitalEditModal");
                        if (hModal) {
                            byId("editHospitalName").value = (cellsEdit[1] && cellsEdit[1].textContent.trim()) || "";
                            byId("editHospitalCity").value = (cellsEdit[2] && cellsEdit[2].textContent.trim()) || "";
                            byId("editHospitalPhone").value = (cellsEdit[3] && cellsEdit[3].textContent.trim()) || "";
                            var statusText = (cellsEdit[4] && cellsEdit[4].textContent.trim().toLowerCase()) || "available";
                            byId("editHospitalStatus").value = statusText === "busy" ? "busy" : "available";
                            var formH = hModal.querySelector("form");
                            formH.onsubmit = function (ev) {
                                ev.preventDefault();
                                cellsEdit[1].textContent = byId("editHospitalName").value;
                                cellsEdit[2].textContent = byId("editHospitalCity").value;
                                cellsEdit[3].textContent = byId("editHospitalPhone").value;
                                var newStatus = byId("editHospitalStatus").value;
                                tr.setAttribute("data-status", newStatus);
                                var badge = cellsEdit[4].querySelector(".status-badge");
                                if (badge) {
                                    badge.textContent = newStatus === "busy" ? "Busy" : "Available";
                                    badge.className = "status-badge " + (newStatus === "busy" ? "pending" : "verified");
                                }
                                hModal.classList.remove("visible");
                                document.body.style.overflow = "";
                                toast("Hospital updated.");
                            };
                            hModal.classList.add("visible");
                            document.body.style.overflow = "hidden";
                        }
                    } else if (titlePage.indexOf("Shelters") !== -1) {
                        var sModal = byId("shelterEditModal");
                        if (sModal) {
                            byId("editShelterName").value = (cellsEdit[1] && cellsEdit[1].textContent.trim()) || "";
                            var statusTextS = (cellsEdit[2] && cellsEdit[2].textContent.trim().toLowerCase()) || "open";
                            byId("editShelterStatus").value = statusTextS === "full" ? "full" : "open";
                            byId("editShelterMedical").checked = (cellsEdit[3] && cellsEdit[3].textContent.trim().toLowerCase() === "yes");
                            byId("editShelterCapacity").value = (cellsEdit[4] && cellsEdit[4].textContent.trim()) || "";
                            var formS = sModal.querySelector("form");
                            formS.onsubmit = function (ev) {
                                ev.preventDefault();
                                cellsEdit[1].textContent = byId("editShelterName").value;
                                var newStatusS = byId("editShelterStatus").value;
                                tr.setAttribute("data-status", newStatusS);
                                var badgeS = cellsEdit[2].querySelector(".status-badge");
                                if (badgeS) {
                                    badgeS.textContent = newStatusS === "full" ? "Full" : "Open";
                                    badgeS.className = "status-badge " + (newStatusS === "full" ? "pending" : "verified");
                                }
                                cellsEdit[3].textContent = byId("editShelterMedical").checked ? "Yes" : "No";
                                cellsEdit[4].textContent = byId("editShelterCapacity").value || "0";
                                sModal.classList.remove("visible");
                                document.body.style.overflow = "";
                                toast("Shelter updated.");
                            };
                            sModal.classList.add("visible");
                            document.body.style.overflow = "hidden";
                        }
                    } else if (titlePage.indexOf("Users") !== -1) {
                        var uModal = byId("userEditModal");
                        if (uModal) {
                            byId("editUserName").value = (cellsEdit[1] && cellsEdit[1].textContent.trim()) || "";
                            byId("editUserEmail").value = (cellsEdit[2] && cellsEdit[2].textContent.trim()) || "";
                            byId("editUserRole").value = (cellsEdit[3] && cellsEdit[3].textContent.trim()) || "Citizen";
                            var formU = uModal.querySelector("form");
                            formU.onsubmit = function (ev) {
                                ev.preventDefault();
                                cellsEdit[1].textContent = byId("editUserName").value;
                                cellsEdit[2].textContent = byId("editUserEmail").value;
                                cellsEdit[3].textContent = byId("editUserRole").value;
                                tr.setAttribute("data-role", byId("editUserRole").value);
                                uModal.classList.remove("visible");
                                document.body.style.overflow = "";
                                toast("User updated.");
                            };
                            uModal.classList.add("visible");
                            document.body.style.overflow = "hidden";
                        }
                    }
                } else if (text.indexOf("update status") !== -1) {
                    e.preventDefault();
                    var h1p = content.querySelector("h1");
                    var tPage = h1p ? h1p.textContent : "";
                    var cellsU = tr.querySelectorAll("td");
                    if (tPage.indexOf("Hospitals") !== -1) {
                        var current = (cellsU[4] && cellsU[4].textContent.trim().toLowerCase()) || "available";
                        var next = current === "available" ? "busy" : "available";
                        tr.setAttribute("data-status", next);
                        var b = cellsU[4].querySelector(".status-badge");
                        if (b) {
                            b.textContent = next === "busy" ? "Busy" : "Available";
                            b.className = "status-badge " + (next === "busy" ? "pending" : "verified");
                        }
                        toast("Hospital status updated.");
                    } else if (tPage.indexOf("Shelters") !== -1) {
                        var currentS = (cellsU[2] && cellsU[2].textContent.trim().toLowerCase()) || "open";
                        var nextS = currentS === "open" ? "full" : "open";
                        tr.setAttribute("data-status", nextS);
                        var bS = cellsU[2].querySelector(".status-badge");
                        if (bS) {
                            bS.textContent = nextS === "full" ? "Full" : "Open";
                            bS.className = "status-badge " + (nextS === "full" ? "pending" : "verified");
                        }
                        toast("Shelter status updated.");
                    }
                } else if (text.indexOf("disable") !== -1 && link.classList.contains("danger")) {
                    e.preventDefault();
                    var badgeUser = tr.querySelector("td:nth-child(5) .status-badge");
                    if (badgeUser) {
                        badgeUser.textContent = "Inactive";
                        badgeUser.className = "status-badge pending";
                        tr.setAttribute("data-status", "inactive");
                        toast("User disabled.");
                    }
                }
            });
        });
    }

    function bindAddButtons() {
        bySelAll("[data-modal-open]").forEach(function (btn) {
            var modalId = btn.getAttribute("data-modal-open");
            var modal = document.getElementById(modalId);
            if (!modal) return;
            var form = modal.querySelector("form");
            if (!form) return;
            var table = document.querySelector(".admin-content .data-table tbody");
            if (!table) return;
            form.onsubmit = function (e) {
                e.preventDefault();
                if (window.AdminApi && typeof window.AdminApi.tryModalFormSubmit === "function" && window.AdminApi.tryModalFormSubmit(form, modal)) {
                    return;
                }
                var get = function (name) { var el = form.querySelector("[name=\"" + name + "\"]"); return el ? el.value : ""; };
                var getCheck = function (name) { var el = form.querySelector("[name=\"" + name + "\"]"); return el ? el.checked : false; };
                var title = get("title");
                var name = get("name");
                if (title || name) {
                    var newTr = document.createElement("tr");
                    var content = table.closest(".admin-content");
                    var h1 = content ? content.querySelector("h1") : null;
                    var h1Text = h1 ? h1.textContent : "";
                    var cfg = loadSettings();
                    if (h1Text.indexOf("Report") !== -1) {
                        var id = 100 + table.querySelectorAll("tr:not(.no-results)").length + 1;
                        var isAuto = !!cfg.autoVerify;
                        var statusVal = isAuto ? "verified" : "pending";
                        newTr.setAttribute("data-status", statusVal);
                        newTr.setAttribute("data-type", get("type") || "Other");
                        var badgeClass = isAuto ? "verified" : "pending";
                        var badgeText = isAuto ? "Verified" : "Pending";
                        newTr.innerHTML = "<td>" + id + "</td><td>" + escapeHtml(title || name) + "</td><td>" + escapeHtml(get("type") || "-") + "</td><td>" + escapeHtml(get("location") || "-") + "</td><td><span class=\"status-badge " + badgeClass + "\">" + badgeText + "</span></td><td>" + new Date().toISOString().slice(0, 16).replace("T", " ") + "</td><td><a href=\"#\" class=\"action-link\">View</a><a href=\"#\" class=\"action-link\">Verify</a></td>";
                    } else if (h1Text.indexOf("Hospital") !== -1) {
                        newTr.setAttribute("data-status", get("status") || "available");
                        newTr.setAttribute("data-city", get("city") || "");
                        newTr.innerHTML = "<td>" + (table.querySelectorAll("tr:not(.no-results)").length + 1) + "</td><td>" + escapeHtml(name || title) + "</td><td>" + escapeHtml(get("city") || "") + "</td><td>" + escapeHtml(get("phone") || "") + "</td><td><span class=\"status-badge verified\">Available</span></td><td><a href=\"#\" class=\"action-link\">Edit</a></td>";
                    } else if (h1Text.indexOf("Shelter") !== -1) {
                        newTr.setAttribute("data-status", get("status") || "open");
                        newTr.innerHTML = "<td>" + (table.querySelectorAll("tr:not(.no-results)").length + 1) + "</td><td>" + escapeHtml(name || title) + "</td><td><span class=\"status-badge verified\">Open</span></td><td>" + (getCheck("medical") ? "Yes" : "No") + "</td><td>" + escapeHtml(get("capacity") || "0") + "</td><td>0</td><td><a href=\"#\" class=\"action-link\">Edit</a></td>";
                    } else if (h1Text.indexOf("User") !== -1) {
                        newTr.setAttribute("data-role", get("role") || "Citizen");
                        newTr.innerHTML = "<td>" + (table.querySelectorAll("tr:not(.no-results)").length + 1) + "</td><td>" + escapeHtml(name || title) + "</td><td>" + escapeHtml(get("email") || "") + "</td><td>" + escapeHtml(get("role") || "Citizen") + "</td><td><span class=\"status-badge verified\">Active</span></td><td>-</td><td><a href=\"#\" class=\"action-link\">Edit</a></td>";
                    } else if (h1Text.indexOf("Incident") !== -1) {
                        newTr.setAttribute("data-status", "active");
                        newTr.innerHTML = "<td>" + (table.querySelectorAll("tr:not(.no-results)").length + 1) + "</td><td>" + escapeHtml(name || title) + "</td><td>" + escapeHtml(get("type") || "Other") + "</td><td>-</td><td><span class=\"status-badge verified\">Active</span></td><td>" + new Date().toISOString().slice(0, 16).replace("T", " ") + "</td><td><a href=\"#\" class=\"action-link\">View</a><a href=\"#\" class=\"action-link\">Resolve</a></td>";
                    }
                    table.insertBefore(newTr, table.querySelector("tr.no-results"));
                    closeModal();
                    form.reset();
                    toast("Added successfully.");
                }
            };
        });
    }

    function initSidebar() {
        var sidebar = byId("adminSidebar");
        var overlay = byId("adminOverlay");
        var sidebarOpen = byId("sidebarOpen");
        var sidebarClose = byId("sidebarClose");
        var userDropdownBtn = byId("userDropdownBtn");
        var userDropdown = byId("userDropdown");
        var notifBtn = byId("notifBtn");
        var notifPanel = byId("notifPanel");
        var closeNotif = byId("closeNotif");

        function openSidebar() {
            if (sidebar) sidebar.classList.add("mobile-open");
            if (overlay) overlay.classList.add("visible");
            document.body.style.overflow = "hidden";
        }
        function closeSidebar() {
            if (sidebar) sidebar.classList.remove("mobile-open");
            if (overlay) overlay.classList.remove("visible");
            document.body.style.overflow = "";
            if (notifPanel) notifPanel.classList.remove("visible");
        }
        if (sidebarOpen) sidebarOpen.addEventListener("click", openSidebar);
        if (sidebarClose) sidebarClose.addEventListener("click", closeSidebar);
        if (overlay) overlay.addEventListener("click", closeSidebar);
        window.addEventListener("resize", function () { if (window.innerWidth > 992) closeSidebar(); });

        if (userDropdownBtn && userDropdown) {
            userDropdownBtn.addEventListener("click", function (e) { e.stopPropagation(); userDropdown.classList.toggle("open"); });
            document.addEventListener("click", function () { userDropdown.classList.remove("open"); });
            userDropdown.addEventListener("click", function (e) { e.stopPropagation(); });
        }
        if (notifBtn && notifPanel) {
            notifBtn.addEventListener("click", function () { notifPanel.classList.toggle("visible"); });
            if (closeNotif) closeNotif.addEventListener("click", function () { notifPanel.classList.remove("visible"); });
        }
    }

    function initDashboardKpi() {
        // Enterprise mode: never inject mock KPIs/reports.
        // Dashboard values must come only from server APIs (admin-api.js).
        return;
    }

    function bindDashboardLinks() {
        var h1 = bySel(".admin-content h1");
        if (!h1 || h1.textContent.indexOf("Dashboard") === -1) return;

        // KPI "View all" cards
        bySelAll(".kpi-card .kpi-link").forEach(function (link) {
            link.addEventListener("click", function (e) {
                e.preventDefault();
                var href = (link.getAttribute("href") || "").toLowerCase();
                if (href.indexOf("reports") !== -1 || href === "#reports") {
                    window.location.href = "reports.html";
                } else if (href.indexOf("incidents") !== -1 || href === "#incidents") {
                    window.location.href = "incidents.html";
                } else if (href.indexOf("hospitals") !== -1 || href === "#hospitals") {
                    window.location.href = "hospitals.html";
                } else if (href.indexOf("users") !== -1 || href === "#users") {
                    window.location.href = "users.html";
                }
            });
        });

        // Card "View all" actions
        bySelAll(".card .card-action").forEach(function (a) {
            a.addEventListener("click", function (e) {
                e.preventDefault();
                var parentTitle = a.closest(".card").querySelector("h2");
                var title = parentTitle ? parentTitle.textContent : "";
                if (title.indexOf("Recent Reports") !== -1) {
                    window.location.href = "reports.html";
                } else if (title.indexOf("Activity Feed") !== -1) {
                    // For now redirect to incidents page as activity view
                    window.location.href = "incidents.html";
                }
            });
        });
    }

    function bindAlertsPage() {
        if (typeof window !== "undefined" && window.CRISIS_API_BASE) {
            return;
        }
        var content = bySel(".admin-content");
        if (!content) return;
        var h1 = content.querySelector("h1");
        if (!h1 || h1.textContent.indexOf("Crisis Alerts") === -1) return;

        var list = content.querySelector(".alert-list");
        var btnNew = byId("newAlertBtn");
        var modal = byId("alertEditModal");
        var form = modal && modal.querySelector("#alertEditForm");
        if (!list || !btnNew || !modal || !form) return;

        function openModal(mode, index, item) {
            var titleEl = byId("alertModalTitle");
            var modeInput = byId("alertMode");
            var indexInput = byId("alertIndex");
            modeInput.value = mode;
            indexInput.value = typeof index === "number" ? String(index) : "-1";

            if (mode === "edit" && item) {
                if (titleEl) titleEl.textContent = "Edit alert";
                var body = item.querySelector(".body");
                var sev = item.querySelector(".severity");
                var title = body.querySelector("h4").textContent.trim();
                var msg = body.querySelector("p").textContent.trim();
                var meta = body.querySelector(".meta").textContent.trim();

                var start = "";
                var end = "";
                var mMatch = meta.match(/Started:\s*([^·]+)(?:·\s*Ends:\s*(.+))?/);
                if (mMatch) {
                    start = (mMatch[1] || "").trim();
                    end = (mMatch[2] || "").trim();
                } else if (meta.toLowerCase().indexOf("active until") !== -1) {
                    start = "";
                    end = "";
                }

                byId("alertTitle").value = title;
                byId("alertBody").value = msg;
                byId("alertStart").value = start;
                byId("alertEnd").value = end;
                byId("alertSeverity").value =
                    sev.classList.contains("high") ? "high" :
                    sev.classList.contains("medium") ? "medium" : "low";
            } else {
                if (titleEl) titleEl.textContent = "New alert";
                byId("alertTitle").value = "";
                byId("alertBody").value = "";
                byId("alertStart").value = "";
                byId("alertEnd").value = "";
                byId("alertSeverity").value = "high";
            }

            modal.classList.add("visible");
            document.body.style.overflow = "hidden";
        }

        btnNew.addEventListener("click", function () {
            openModal("new", -1, null);
        });

        form.onsubmit = function (e) {
            e.preventDefault();
            var mode = byId("alertMode").value || "new";
            var index = parseInt(byId("alertIndex").value || "-1", 10);
            var title = byId("alertTitle").value.trim();
            var msg = byId("alertBody").value.trim();
            var severity = byId("alertSeverity").value || "high";
            var start = byId("alertStart").value.trim();
            var end = byId("alertEnd").value.trim();

            if (!title || !msg) {
                toast("Title and message are required.", "error");
                return;
            }

            var metaText;
            if (start && end) metaText = "Started: " + start + " · Ends: " + end;
            else if (start) metaText = "Started: " + start;
            else metaText = "Active until further notice";

            var sevClass = severity === "medium" ? "medium" : severity === "low" ? "low" : "high";

            if (mode === "edit" && index >= 0 && index < list.children.length) {
                var item = list.children[index];
                var body = item.querySelector(".body");
                body.querySelector("h4").textContent = title;
                body.querySelector("p").textContent = msg;
                body.querySelector(".meta").textContent = metaText;
                var sevEl = item.querySelector(".severity");
                sevEl.className = "severity " + sevClass;
                toast("Alert updated.");
            } else {
                var li = document.createElement("li");
                li.className = "alert-item";
                li.innerHTML =
                    "<span class=\"severity " + sevClass + "\"></span>" +
                    "<div class=\"body\">" +
                    "<h4>" + escapeHtml(title) + "</h4>" +
                    "<p>" + escapeHtml(msg) + "</p>" +
                    "<span class=\"meta\">" + escapeHtml(metaText) + "</span>" +
                    "</div>" +
                    "<div class=\"actions\"><a href=\"#\" class=\"action-link\">Edit</a><a href=\"#\" class=\"action-link danger\">End</a></div>";
                list.insertBefore(li, list.firstChild);
                toast("Alert created.");
            }

            modal.classList.remove("visible");
            document.body.style.overflow = "";
        };

        // make Edit on alerts open the modal with correct item/index
        content.addEventListener("click", function (e) {
            var link = e.target.closest("a.action-link");
            if (!link) return;
            if (link.textContent.toLowerCase().indexOf("edit") === -1) return;
            var item = link.closest(".alert-item");
            if (!item) return;
            e.preventDefault();
            var items = Array.prototype.slice.call(list.children);
            var idx = items.indexOf(item);
            openModal("edit", idx, item);
        });
    }

    function run() {
        // Apply global settings on every admin page load
        applySettings(loadSettings());
        initSidebar();
        initDashboardKpi();
        bindTableFilters();
        bindExport();
        bindModals();
        bindVerifyResolve();
        bindAddButtons();
        initSettingsForm();
        bindAlertsPage();
        bindDashboardLinks();
        window.__adminBindFilters = bindTableFilters;
        window.__adminToast = toast;
        window.__adminApplySettings = applySettings;
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
    else run();
})();
