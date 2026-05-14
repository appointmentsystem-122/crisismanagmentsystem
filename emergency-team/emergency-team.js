
    (function () {
      "use strict";

      if (window.CrisisAuthGuard) {
        window.CrisisAuthGuard.requireSession({ allowRoles: ["medical"] });
        window.CrisisAuthGuard.bindLogout({
          logoutSelector: "#etUserDropdownMenu a, .et-sidebar a",
          logoutRedirect: "../login-signup-page.html"
        });
      }

      // ---------- Utilities ----------
      function $(id) { return document.getElementById(id); }
      function qs(sel) { return document.querySelector(sel); }
      function qsa(sel) { return document.querySelectorAll(sel); }

      function escapeHtml(s) {
        if (s === null || s === undefined) return "";
        return String(s).replace(/[&<>"']/g, function (c) {
          return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c];
        });
      }


      function confirmDialog(options) {
        options = options || {};
        return new Promise(function (resolve) {
          const oldOverlay = document.querySelector(".et-confirm-overlay");
          if (oldOverlay) oldOverlay.remove();

          const title = options.title || "Are you sure?";
          const message = options.message || "Please confirm this action.";
          const confirmText = options.confirmText || "Confirm";
          const cancelText = options.cancelText || "Cancel";
          const tone = options.tone || "warning";
          const icon = options.icon || "fa-triangle-exclamation";

          const overlay = document.createElement("div");
          overlay.className = "et-modal-overlay et-confirm-overlay visible";
          overlay.setAttribute("role", "dialog");
          overlay.setAttribute("aria-modal", "true");
          overlay.setAttribute("aria-labelledby", "etConfirmTitle");
          overlay.innerHTML = `
            <div class="et-modal et-confirm-modal et-confirm-${escapeHtml(tone)}" role="document">
              <div class="et-confirm-icon" aria-hidden="true">
                <i class="fa-solid ${escapeHtml(icon)}"></i>
              </div>
              <div class="et-confirm-content">
                <h3 id="etConfirmTitle">${escapeHtml(title)}</h3>
                <p>${escapeHtml(message)}</p>
              </div>
              <div class="et-confirm-actions">
                <button type="button" class="et-btn et-btn-secondary" data-confirm-cancel>${escapeHtml(cancelText)}</button>
                <button type="button" class="et-btn ${tone === "danger" ? "et-btn-danger" : "et-btn-primary"}" data-confirm-ok>${escapeHtml(confirmText)}</button>
              </div>
            </div>
          `;

          let settled = false;
          function close(value) {
            if (settled) return;
            settled = true;
            document.removeEventListener("keydown", onKeyDown);
            overlay.remove();
            resolve(value);
          }
          function onKeyDown(event) {
            if (event.key === "Escape") close(false);
            if (event.key === "Enter") close(true);
          }

          overlay.addEventListener("click", function (event) {
            if (event.target === overlay) close(false);
            if (event.target.closest("[data-confirm-cancel]")) close(false);
            if (event.target.closest("[data-confirm-ok]")) close(true);
          });

          document.addEventListener("keydown", onKeyDown);
          document.body.appendChild(overlay);

          const cancel = overlay.querySelector("[data-confirm-cancel]");
          const ok = overlay.querySelector("[data-confirm-ok]");
          if (tone === "danger" && cancel) cancel.focus();
          else if (ok) ok.focus();
        });
      }


      function taskEditDialog(task) {
        return new Promise(function (resolve) {
          const oldOverlay = document.querySelector(".et-task-edit-overlay");
          if (oldOverlay) oldOverlay.remove();

          const safeTask = task || { text: "", priority: "medium" };
          const overlay = document.createElement("div");
          overlay.className = "et-modal-overlay et-task-edit-overlay visible";
          overlay.setAttribute("role", "dialog");
          overlay.setAttribute("aria-modal", "true");
          overlay.setAttribute("aria-labelledby", "etTaskEditTitle");
          overlay.innerHTML = `
            <form class="et-modal et-task-edit-modal" role="document" novalidate>
              <div class="et-modal-header et-task-edit-header">
                <div>
                  <p class="et-modal-kicker">Emergency Team Checklist</p>
                  <h3 id="etTaskEditTitle">Edit task</h3>
                </div>
                <button type="button" class="et-modal-close" data-task-edit-cancel aria-label="Close edit task dialog">
                  <i class="fa-solid fa-xmark"></i>
                </button>
              </div>
              <div class="et-modal-body et-task-edit-body">
                <div class="et-task-edit-icon" aria-hidden="true"><i class="fa-solid fa-list-check"></i></div>
                <div class="et-task-edit-fields">
                  <label for="etTaskEditText">Task description</label>
                  <textarea id="etTaskEditText" rows="4" maxlength="500" required>${escapeHtml(safeTask.text)}</textarea>
                  <p class="et-field-hint">Use a clear operational action that the emergency team can verify quickly.</p>
                  <label for="etTaskEditPriority">Priority</label>
                  <select id="etTaskEditPriority" required>
                    <option value="high" ${safeTask.priority === "high" ? "selected" : ""}>High</option>
                    <option value="medium" ${safeTask.priority === "medium" ? "selected" : ""}>Medium</option>
                    <option value="low" ${safeTask.priority === "low" ? "selected" : ""}>Low</option>
                  </select>
                </div>
              </div>
              <div class="et-modal-footer et-task-edit-footer">
                <button type="button" class="et-btn et-btn-secondary" data-task-edit-cancel>Cancel</button>
                <button type="submit" class="et-btn et-btn-primary"><i class="fa-solid fa-floppy-disk"></i><span>Save changes</span></button>
              </div>
            </form>
          `;

          let settled = false;
          const form = overlay.querySelector("form");
          const textInput = overlay.querySelector("#etTaskEditText");
          const priorityInput = overlay.querySelector("#etTaskEditPriority");

          function close(value) {
            if (settled) return;
            settled = true;
            document.removeEventListener("keydown", onKeyDown);
            overlay.remove();
            resolve(value);
          }

          function onKeyDown(event) {
            if (event.key === "Escape") close(null);
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && form) form.requestSubmit();
          }

          overlay.addEventListener("click", function (event) {
            if (event.target === overlay) close(null);
            if (event.target.closest("[data-task-edit-cancel]")) close(null);
          });

          form.addEventListener("submit", function (event) {
            event.preventDefault();
            const title = String(textInput.value || "").trim();
            const priority = String(priorityInput.value || "medium").toLowerCase();
            if (!title) {
              textInput.focus();
              textInput.setAttribute("aria-invalid", "true");
              return;
            }
            close({ title: title, priority: priority });
          });

          document.addEventListener("keydown", onKeyDown);
          document.body.appendChild(overlay);
          if (textInput) {
            textInput.focus();
            textInput.select();
          }
        });
      }

      function nowHuman() {
        return new Date().toLocaleString(undefined, { hour: "2-digit", minute: "2-digit", year: "numeric", month: "2-digit", day: "2-digit" });
      }

      function csvEscape(value) {
        const raw = value === null || value === undefined ? "" : String(value);
        return '"' + raw.replace(/"/g, '""').replace(/\r?\n/g, " ") + '"';
      }

      function csvRow(values) {
        return values.map(csvEscape).join(",");
      }

      function downloadCsv(filename, rows) {
        const csv = rows.join("\r\n");
        const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 400);
      }

      function buildOpsAuditCsvRows() {
        const exportedAt = new Date().toISOString();
        const rows = [];
        rows.push(csvRow([
          "Record Type",
          "ID",
          "Name / Title",
          "Category / Type",
          "Status",
          "Priority",
          "Location",
          "Assigned / Related",
          "Created / Time",
          "Details",
          "Exported At"
        ]));

        (Array.isArray(state.incidents) ? state.incidents : []).forEach((inc) => {
          const assigned = inc.assignedUnitId ? `Unit #${inc.assignedUnitId}` : "";
          rows.push(csvRow([
            "Incident",
            inc.id,
            inc.name,
            inc.type,
            inc.status,
            inc.priority,
            inc.location,
            assigned,
            inc.createdAt,
            inc.resolvedAt ? `Resolved at ${inc.resolvedAt}` : "",
            exportedAt
          ]));
        });

        (Array.isArray(state.units) ? state.units : []).forEach((unit) => {
          const related = unit.assignedIncidentId ? `Incident #${unit.assignedIncidentId}` : "";
          const eta = unit.etaMinutes !== null && unit.etaMinutes !== undefined ? `ETA ${unit.etaMinutes} minutes` : "";
          rows.push(csvRow([
            "Dispatch Unit",
            unit.id,
            unit.name,
            unit.kind,
            unit.status,
            "",
            "",
            related,
            "",
            eta,
            exportedAt
          ]));
        });

        (Array.isArray(state.tasks) ? state.tasks : []).forEach((task) => {
          rows.push(csvRow([
            "Checklist Task",
            task.id,
            task.text,
            "Checklist",
            task.done ? "Completed" : "Open",
            task.priority,
            "",
            "",
            "",
            "",
            exportedAt
          ]));
        });

        (Array.isArray(state.activityLog) ? state.activityLog : []).forEach((item, index) => {
          rows.push(csvRow([
            "Activity Log",
            index + 1,
            item.msg,
            item.cat,
            "",
            "",
            "",
            "",
            item.t ? new Date(item.t).toISOString() : "",
            item.meta ? JSON.stringify(item.meta) : "",
            exportedAt
          ]));
        });

        const settings = state.settings && typeof state.settings === "object" ? state.settings : {};
        Object.keys(settings).sort().forEach((key) => {
          rows.push(csvRow([
            "Setting",
            "",
            key,
            "System Setting",
            "",
            "",
            "",
            "",
            "",
            settings[key],
            exportedAt
          ]));
        });

        return rows;
      }

      function mapApiStatusToUi(status) {
        var s = String(status || "").toLowerCase();
        if (s === "resolved" || s === "rejected") return "resolved";
        if (s === "verified" || s === "in_progress") return "assigned";
        return "active";
      }

      function mapApiReportsToIncidents(rows) {
        rows = Array.isArray(rows) ? rows : [];
        return rows.map(function (r) {
          var loc = r.location_text || (r.lat && r.lng ? (r.lat + ", " + r.lng) : "N/A");
          return {
            id: Number(r.id || 0),
            name: String(r.title || "Incident"),
            type: String(r.type_name || r.type_code || "Other"),
            location: loc,
            lat: Number(r.lat || 31.95),
            lng: Number(r.lng || 35.23),
            status: mapApiStatusToUi(r.status),
            priority: String(r.priority || "medium").toLowerCase(),
            createdAt: String(r.created_at || "").replace("T", " ").slice(0, 16),
            resolvedAt: mapApiStatusToUi(r.status) === "resolved" ? nowHuman() : null,
            assignedUnitId: null
          };
        });
      }

      function loadIncidentsFromApi() {
        if (!window.CrisisControlAPI) return Promise.resolve();
        return window.CrisisControlAPI.get("medical/incidents/reports?limit=200").then(function (res) {
          var apiRows = (res && res.data) ? res.data : [];
          state.incidents = mapApiReportsToIncidents(apiRows);
          saveState();
          renderIncidents();
          hydrateDispatchAndTabs();
        }).catch(function () {});
      }

      var portalDbSync = false;

      function mapChecklistRow(row) {
        if (!row) return { id: 0, text: "", priority: "medium", done: false };
        var done = row.is_completed === true || row.is_completed === 1 || row.is_completed === "1";
        return {
          id: Number(row.id || 0),
          text: String(row.title || ""),
          priority: String(row.priority || "medium").toLowerCase(),
          done: !!done
        };
      }

      function mapUnitRow(row) {
        if (!row) return { id: 0, name: "", kind: "", status: "Available", etaMinutes: null, assignedIncidentId: null };
        return {
          id: Number(row.id || 0),
          name: String(row.name || ""),
          kind: String(row.unit_kind || ""),
          status: String(row.status || "Available"),
          etaMinutes: row.eta_minutes != null && row.eta_minutes !== "" ? Number(row.eta_minutes) : null,
          assignedIncidentId:
            row.assigned_report_id != null && row.assigned_report_id !== "" ? Number(row.assigned_report_id) : null
        };
      }

      function parseActivityMeta(row) {
        var m = row.meta_json;
        if (m == null || m === "") return null;
        if (typeof m === "object") return m;
        try {
          return JSON.parse(String(m));
        } catch (e) {
          return null;
        }
      }

      function mapActivityRow(row) {
        if (!row) return { t: Date.now(), cat: "ops", msg: "", meta: null };
        var ts = row.created_at ? Date.parse(String(row.created_at).replace(" ", "T")) : Date.now();
        if (Number.isNaN(ts)) ts = Date.now();
        return {
          t: ts,
          cat: String(row.category || "ops"),
          msg: String(row.message || ""),
          meta: parseActivityMeta(row)
        };
      }

      function applyServerSettingsToState(s) {
        if (!s || typeof s !== "object") return;
        if (typeof s.autoResolveOnDispatch === "boolean") state.settings.autoResolveOnDispatch = s.autoResolveOnDispatch;
        if (typeof s.statusOnAssign === "string") state.settings.statusOnAssign = s.statusOnAssign;
        if (typeof s.defaultPriority === "string") state.settings.defaultPriority = s.defaultPriority;
        if (typeof s.darkMode === "boolean") state.settings.darkMode = s.darkMode;
        if (typeof s.siteName === "string" && s.siteName.trim()) state.settings.siteName = s.siteName.trim();
        if (s.defaultLanguage === "en" || s.defaultLanguage === "ar") state.settings.defaultLanguage = s.defaultLanguage;
        if (typeof s.mapCenterLat === "string") state.settings.mapCenterLat = s.mapCenterLat;
        if (typeof s.mapCenterLng === "string") state.settings.mapCenterLng = s.mapCenterLng;
        if (typeof s.autoVerifyReports === "boolean") state.settings.autoVerifyReports = s.autoVerifyReports;
        if (typeof s.maintenanceMode === "boolean") state.settings.maintenanceMode = s.maintenanceMode;
      }

      function loadPortalStateFromApi() {
        if (!window.CrisisControlAPI || !window.CrisisControlAPI.get) {
          return Promise.resolve(false);
        }
        return window.CrisisControlAPI
          .get("medical/portal/state")
          .then(function (res) {
            var d = res && res.data ? res.data : null;
            if (!d) {
              portalDbSync = false;
              return false;
            }
            portalDbSync = true;
            if (Array.isArray(d.checklist)) {
              state.tasks = d.checklist.map(mapChecklistRow);
            }
            if (Array.isArray(d.units)) {
              state.units = d.units.map(mapUnitRow);
            }
            if (Array.isArray(d.activity)) {
              state.activityLog = d.activity.map(mapActivityRow).slice(0, 120);
            }
            if (d.settings && typeof d.settings === "object") {
              applyServerSettingsToState(d.settings);
              saveSettings();
            }
            saveState();
            hydrateDispatchAndTabs();
            initSettingsFormFields();
            applyTheme();
            applySiteChrome();
            applyLanguageAttr();
            applyMaintenanceUi();
            return true;
          })
          .catch(function () {
            portalDbSync = false;
            return false;
          });
      }

      // ---------- State ----------
      const state = {
        incidents: [],
        units: [],
        tasks: [],
        activityLog: [],
        settings: {
          autoResolveOnDispatch: false,
          statusOnAssign: "assigned",
          defaultPriority: "high",
          darkMode: false,
          siteName: "CrisisControl",
          defaultLanguage: "en",
          mapCenterLat: "31.95",
          mapCenterLng: "35.23",
          autoVerifyReports: false,
          maintenanceMode: false
        },
        ui: {
          activeView: "incidents",
          selectedIncidentId: null,
          notifUnread: 3
        }
      };

      // Seed demo data
      function seed() {
        const created = (daysAgo) => {
          const d = new Date();
          d.setDate(d.getDate() - daysAgo);
          return d.toISOString().slice(0, 16).replace("T", " ");
        };

        state.incidents = [
          { id: 1, name: "Fire Response - Market Area", type: "Fire", location: "31.95, 35.24", lat: 31.95, lng: 35.24, status: "active", priority: "high", createdAt: created(0), resolvedAt: null, assignedUnitId: null },
          { id: 2, name: "Flood Warning - North District", type: "Flood", location: "31.96, 35.23", lat: 31.96, lng: 35.23, status: "assigned", priority: "medium", createdAt: created(0), resolvedAt: null, assignedUnitId: 3 },
          { id: 3, name: "Gas Leak - Old City", type: "Gas", location: "31.94, 35.22", lat: 31.94, lng: 35.22, status: "active", priority: "high", createdAt: created(0), resolvedAt: null, assignedUnitId: null },
          { id: 4, name: "Road Block - Highway", type: "Other", location: "32.00, 35.20", lat: 32.00, lng: 35.20, status: "active", priority: "medium", createdAt: created(1), resolvedAt: null, assignedUnitId: null },
          { id: 5, name: "Accident - Near Medical Center", type: "Accident", location: "31.97, 35.25", lat: 31.97, lng: 35.25, status: "active", priority: "low", createdAt: created(1), resolvedAt: null, assignedUnitId: null },
          { id: 6, name: "Industrial Fire - Warehouse Row", type: "Fire", location: "31.93, 35.21", lat: 31.93, lng: 35.21, status: "resolved", priority: "medium", createdAt: created(2), resolvedAt: created(0), assignedUnitId: null }
        ];

        state.units = [
          { id: 1, name: "Fire Response Team A", kind: "Firefighters", status: "Available", etaMinutes: null, assignedIncidentId: null },
          { id: 2, name: "Medical Unit 3", kind: "Paramedics", status: "Available", etaMinutes: null, assignedIncidentId: null },
          { id: 3, name: "Rescue Squad B", kind: "Search & Rescue", status: "On Route", etaMinutes: 7, assignedIncidentId: 2 },
          { id: 4, name: "Civil Support Unit", kind: "Volunteers", status: "Available", etaMinutes: null, assignedIncidentId: null }
        ];

        state.tasks = [
          { id: 1, text: "Verify radio channels and emergency contact list.", priority: "high", done: false },
          { id: 2, text: "Confirm nearest hospital availability for incoming cases.", priority: "medium", done: false },
          { id: 3, text: "Prepare evacuation guidance checklist for residents.", priority: "low", done: true },
          { id: 4, text: "Coordinate with shelter admin for intake readiness.", priority: "medium", done: false }
        ];
      }

      // ---------- Settings (localStorage) ----------
      const STORAGE_KEY = "et_portal_settings_v1";
      const STATE_KEY = "et_portal_state_v1";
      function loadSettings() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) return;
          const obj = JSON.parse(raw);
          if (!obj || typeof obj !== "object") return;
          if (typeof obj.autoResolveOnDispatch === "boolean") state.settings.autoResolveOnDispatch = obj.autoResolveOnDispatch;
          if (typeof obj.statusOnAssign === "string") state.settings.statusOnAssign = obj.statusOnAssign;
          if (typeof obj.defaultPriority === "string") state.settings.defaultPriority = obj.defaultPriority;
          if (typeof obj.darkMode === "boolean") state.settings.darkMode = obj.darkMode;
          if (typeof obj.siteName === "string" && obj.siteName.trim()) state.settings.siteName = obj.siteName.trim();
          if (obj.defaultLanguage === "en" || obj.defaultLanguage === "ar") state.settings.defaultLanguage = obj.defaultLanguage;
          if (typeof obj.mapCenterLat === "string") state.settings.mapCenterLat = obj.mapCenterLat;
          if (typeof obj.mapCenterLng === "string") state.settings.mapCenterLng = obj.mapCenterLng;
          if (typeof obj.autoVerifyReports === "boolean") state.settings.autoVerifyReports = obj.autoVerifyReports;
          if (typeof obj.maintenanceMode === "boolean") state.settings.maintenanceMode = obj.maintenanceMode;
        } catch (_) {}

        // Sync from global app preference if present (shared with admin/public settings).
        try {
          const globalLang = localStorage.getItem("lang");
          if (globalLang === "ar" || globalLang === "en") {
            state.settings.defaultLanguage = globalLang;
          }
        } catch (_) {}
      }

      function saveSettings() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
        } catch (_) {}
      }

      function loadState() {
        try {
          const raw = localStorage.getItem(STATE_KEY);
          if (!raw) return;
          const obj = JSON.parse(raw);
          if (!obj || typeof obj !== "object") return;
          if (Array.isArray(obj.incidents)) state.incidents = obj.incidents;
          if (Array.isArray(obj.units)) state.units = obj.units;
          if (Array.isArray(obj.tasks)) state.tasks = obj.tasks;
          if (Array.isArray(obj.activityLog)) state.activityLog = obj.activityLog.slice(0, 80);
        } catch (_) {}
      }

      function saveState() {
        try {
          localStorage.setItem(
            STATE_KEY,
            JSON.stringify({
              incidents: state.incidents,
              units: state.units,
              tasks: state.tasks,
              activityLog: state.activityLog
            })
          );
        } catch (_) {}
      }

      function logActivity(category, message, meta) {
        function pushLocal() {
          state.activityLog.unshift({
            t: Date.now(),
            cat: category || "ops",
            msg: message,
            meta: meta == null ? null : meta
          });
          state.activityLog = state.activityLog.slice(0, 80);
          saveState();
          renderOpsChrome();
        }
        if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.post) {
          return window.CrisisControlAPI
            .post("medical/portal/activity", {
              category: category || "ops",
              message: String(message || ""),
              meta: meta == null ? null : meta
            })
            .then(function (res) {
              var row = res && res.data ? res.data : null;
              if (row) {
                state.activityLog.unshift(mapActivityRow(row));
              } else {
                pushLocal();
              }
              state.activityLog = state.activityLog.slice(0, 80);
              saveState();
              renderOpsChrome();
            })
            .catch(function () {
              pushLocal();
            });
        }
        pushLocal();
        return Promise.resolve();
      }

      function seedActivityIfEmpty() {
        if (state.activityLog.length) return;
        const t0 = Date.now();
        state.activityLog = [
          { t: t0 - 7200000, cat: "dispatch", msg: "Unit \"Rescue Squad B\" linked to Incident #2 (Flood).", meta: null },
          { t: t0 - 5400000, cat: "incident", msg: "New high-priority incident queued: Gas Leak - Old City.", meta: null },
          { t: t0 - 3600000, cat: "system", msg: "Console policy: MFA recommended for dispatch approvers.", meta: null }
        ];
        saveState();
      }

      function applyTheme() {
        document.body.classList.toggle("et-dark", !!state.settings.darkMode);
      }

      function defaultSettingsObject() {
        return {
          autoResolveOnDispatch: false,
          statusOnAssign: "assigned",
          defaultPriority: "high",
          darkMode: false,
          siteName: "CrisisControl",
          defaultLanguage: "en",
          mapCenterLat: "31.95",
          mapCenterLng: "35.23",
          autoVerifyReports: false,
          maintenanceMode: false
        };
      }

      function ensureMaintenanceBanner() {
        if ($("etMaintenanceBanner")) return;
        const bar = document.createElement("div");
        bar.id = "etMaintenanceBanner";
        bar.className = "et-maintenance-banner";
        bar.setAttribute("role", "alert");
        bar.hidden = true;
        document.body.insertBefore(bar, document.body.firstChild);
      }

      function applyMaintenanceUi() {
        const bar = $("etMaintenanceBanner");
        if (!bar) return;
        if (state.settings.maintenanceMode) {
          bar.hidden = false;
          bar.textContent =
            "Maintenance mode is on. In production, the public site would display a maintenance message (simulated).";
          document.body.classList.add("et-maintenance-active");
        } else {
          bar.hidden = true;
          document.body.classList.remove("et-maintenance-active");
        }
      }

      function applySiteChrome() {
        const name = (state.settings.siteName || "CrisisControl").trim() || "CrisisControl";
        document.title = name + " | Emergency Console";
        qsa(".sidebar-logo span").forEach((el) => {
          el.textContent = name;
        });
      }

      function applyLanguageAttr() {
        const lang = state.settings.defaultLanguage === "ar" ? "ar" : "en";
        document.documentElement.setAttribute("lang", lang);
        document.documentElement.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
        applyEmergencyTranslations(lang);
      }

      function applyEmergencyTranslations(lang) {
        const isAr = lang === "ar";
        const t = isAr
          ? {
              emergencyOps: "عمليات الطوارئ",
              incidents: "الحوادث",
              dispatch: "الإرسال",
              checklist: "قائمة المهام",
              settings: "الإعدادات",
              profile: "الملف الشخصي",
              logout: "تسجيل الخروج",
              team: "الفريق",
              dashboard: "لوحة التحكم",
              consoleTitle: "لوحة عمليات الطوارئ",
              consoleSubtitle: "إدارة الحوادث، إرسال الوحدات، ومتابعة قائمة مهام الفريق.",
              incidentQueue: "قائمة الحوادث",
              noIncidents: "لا توجد حوادث تطابق الفلاتر.",
              searchGlobal: "ابحث عن حادث/فريق...",
              searchByName: "ابحث بالاسم...",
              exportCsv: "تصدير CSV",
              addIncident: "إضافة حادث",
              availableUnits: "الوحدات المتاحة",
              refresh: "تحديث",
              dispatchPlanner: "مخطط الإرسال",
              dispatchUnit: "إرسال الوحدة",
              dispatchLog: "سجل الإرسال",
              markAllDone: "إنهاء الكل",
              addTask: "إضافة مهمة"
            }
          : {
              emergencyOps: "Emergency Ops",
              incidents: "Incidents",
              dispatch: "Dispatch",
              checklist: "Checklist",
              settings: "Settings",
              profile: "Profile",
              logout: "Logout",
              team: "Team",
              dashboard: "Dashboard",
              consoleTitle: "Emergency Operations Console",
              consoleSubtitle: "Manage incidents, dispatch units, and keep the team checklist on track.",
              incidentQueue: "Incident Queue",
              noIncidents: "No incidents match your filters.",
              searchGlobal: "Search incident/unit...",
              searchByName: "Search by name...",
              exportCsv: "Export CSV",
              addIncident: "Add Incident",
              availableUnits: "Available Units",
              refresh: "Refresh",
              dispatchPlanner: "Dispatch Planner",
              dispatchUnit: "Dispatch Unit",
              dispatchLog: "Dispatch Log",
              markAllDone: "Mark All Done",
              addTask: "Add Task"
            };

        // Sidebar labels
        qsa(".et-sidebar nav ul a span").forEach((el) => {
          const txt = (el.textContent || "").trim().toLowerCase();
          if (txt.includes("emergency") || txt.includes("عمليات")) el.textContent = t.emergencyOps;
          else if (txt.includes("incidents") || txt.includes("الحوادث")) el.textContent = t.incidents;
          else if (txt.includes("dispatch") || txt.includes("الإرسال")) el.textContent = t.dispatch;
          else if (txt.includes("checklist") || txt.includes("قائمة")) el.textContent = t.checklist;
          else if (txt.includes("settings") || txt.includes("الإعداد")) el.textContent = t.settings;
        });

        // Tabs labels
        qsa(".et-tabs .et-tab span").forEach((el) => {
          const txt = (el.textContent || "").trim().toLowerCase();
          if (txt.includes("incidents") || txt.includes("الحوادث")) el.textContent = t.incidents;
          else if (txt.includes("dispatch") || txt.includes("الإرسال")) el.textContent = t.dispatch;
          else if (txt.includes("checklist") || txt.includes("قائمة")) el.textContent = t.checklist;
          else if (txt.includes("settings") || txt.includes("الإعداد")) el.textContent = t.settings;
        });

        // Header search
        const globalSearch = $("etGlobalSearch");
        if (globalSearch) globalSearch.placeholder = t.searchGlobal;
        const searchInc = $("etSearchIncidents");
        if (searchInc) searchInc.placeholder = t.searchByName;

        // User dropdown labels
        qsa("#etUserDropdownMenu a span").forEach((el) => {
          const txt = (el.textContent || "").trim().toLowerCase();
          if (txt.includes("profile") || txt.includes("الملف")) el.textContent = t.profile;
          else if (txt.includes("settings") || txt.includes("الإعداد")) el.textContent = t.settings;
          else if (txt.includes("logout") || txt.includes("تسجيل")) el.textContent = t.logout;
        });
        qsa("#etUserDropdownBtn span").forEach((el) => {
          if (el.classList.contains("avatar")) return;
          el.textContent = t.team;
        });

        // Breadcrumb + page title
        qsa(".et-breadcrumb a").forEach((a) => {
          const v = (a.textContent || "").trim().toLowerCase();
          if (v === "dashboard" || v === "لوحة التحكم") a.textContent = t.dashboard;
        });
        const h1 = qs(".et-page-title h1");
        if (h1) h1.textContent = t.consoleTitle;
        const p = qs(".et-page-title p");
        if (p) p.textContent = t.consoleSubtitle;

        // Incidents view headings/buttons
        const qh2 = qs("#view-incidents h2");
        if (qh2) qh2.textContent = t.incidentQueue;
        const empty = $("etIncidentsEmpty");
        if (empty) empty.textContent = t.noIncidents;
        const exportBtn = $("etExportCsvBtn");
        if (exportBtn && exportBtn.querySelector("span")) exportBtn.querySelector("span").textContent = t.exportCsv;
        const addBtn = $("etAddIncidentBtn");
        if (addBtn && addBtn.querySelector("span")) addBtn.querySelector("span").textContent = t.addIncident;

        // Dispatch view headings/buttons (if present)
        const availH2 = qs("#view-dispatch h2");
        if (availH2 && (availH2.textContent || "").toLowerCase().includes("available")) availH2.textContent = t.availableUnits;
        const refreshBtn = $("etRefreshUnitsBtn");
        if (refreshBtn) refreshBtn.textContent = t.refresh;
        const dispH2 = qs("#view-dispatch .et-grid-right h2");
        if (dispH2) dispH2.textContent = t.dispatchPlanner;
        const dispBtn = qs("#etDispatchForm button[type=\"submit\"] span");
        if (dispBtn) dispBtn.textContent = t.dispatchUnit;

        // Checklist view (if present)
        const markAll = $("etMarkAllDoneBtn");
        if (markAll) markAll.textContent = t.markAllDone;
        const addTaskBtn = qs("#etTaskForm button[type=\"submit\"] span");
        if (addTaskBtn) addTaskBtn.textContent = t.addTask;
      }

      // ---------- Toasts ----------
      function toast(message, type) {
        type = type || "success";
        const container = qs(".et-toast-container");
        const t = document.createElement("div");
        t.className = "et-toast " + type;
        t.setAttribute("role", "status");
        t.innerHTML = (type === "success"
          ? '<i class="fa-solid fa-circle-check"></i>'
          : type === "error"
          ? '<i class="fa-solid fa-circle-xmark"></i>'
          : '<i class="fa-solid fa-triangle-exclamation"></i>'
        ) + " " + escapeHtml(message);
        container.appendChild(t);
        setTimeout(() => {
          t.style.opacity = "0";
          t.style.transform = "translateY(8px)";
          setTimeout(() => t.remove(), 250);
        }, 3000);
      }

      // ---------- Notifications ----------
      const notifListEl = $("etNotifList");

      function ensureMedicalMarkAllButton() {
        const header = document.querySelector("#etNotifPanel .et-notif-header, #etNotifPanel .et-modal-header, #etNotifPanel .notif-header");
        if (!header || $("etNotifMarkAllReadBtn")) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.id = "etNotifMarkAllReadBtn";
        btn.className = "et-btn et-btn-secondary";
        btn.textContent = "Mark all read";
        header.insertBefore(btn, $("etNotifCloseBtn") || null);
        btn.addEventListener("click", function () {
          if (!window.CrisisControlAPI) return;
          window.CrisisControlAPI.patch("medical/notifications/read-all", {}).then(function () {
            renderInitialNotifications();
          }).catch(function () {});
        });
      }

      function markMedicalNotificationRead(id) {
        if (!id || !window.CrisisControlAPI) return;
        window.CrisisControlAPI.patch("medical/notifications/" + encodeURIComponent(id) + "/read", {}).then(function () {
          renderInitialNotifications();
        }).catch(function () {});
      }

      function addNotification(text, type) {
        if (!notifListEl) return;
        const li = document.createElement("li");
        li.className = "et-notif-item is-local";
        const dotColor = type === "error" ? "var(--danger)" : type === "warning" ? "var(--warning)" : "var(--accent)";
        li.innerHTML = `
          <div class="row">
            <span class="et-notif-dot" style="background:${dotColor}"></span>
            <div>
              <p>${escapeHtml(text)}</p>
              <time>${escapeHtml(nowHuman())}</time>
            </div>
          </div>
        `;
        notifListEl.prepend(li);
      }

      function renderInitialNotifications() {
        if (!notifListEl) return;
        if (!window.CrisisControlAPI) return;
        ensureMedicalMarkAllButton();
        Promise.all([
          window.CrisisControlAPI.get("medical/notifications?limit=30"),
          window.CrisisControlAPI.get("medical/notifications/unread-count")
        ]).then(function (results) {
          const rows = results[0] && results[0].data ? results[0].data : [];
          const unread = results[1] && results[1].data ? Number(results[1].data.count || 0) : 0;
          notifListEl.innerHTML = "";
          if (!rows.length) {
            notifListEl.innerHTML = '<li class="et-notif-item"><div class="row"><span class="et-notif-dot"></span><div><p>No notifications.</p><time>Now</time></div></div></li>';
          } else {
            rows.forEach(function (n) {
              const li = document.createElement("li");
              li.className = "et-notif-item" + (Number(n.is_read) ? "" : " unread");
              li.setAttribute("data-notif-id", String(n.id || ""));
              const level = String(n.severity || "info").toLowerCase();
              const dotColor = level === "critical" || level === "high" ? "var(--danger)" : (level === "warning" || level === "medium" ? "var(--warning)" : "var(--accent)");
              const when = String(n.created_at || "").replace("T", " ").slice(0, 16);
              const body = n.body ? `<small>${escapeHtml(String(n.body).slice(0, 160))}</small>` : "";
              li.innerHTML = `
              <div class="row">
                <span class="et-notif-dot" style="background:${dotColor}"></span>
                <div>
                  <p><strong>${escapeHtml(n.title || "Notification")}</strong>${body}</p>
                  <time>${escapeHtml(when)}</time>
                </div>
              </div>
            `;
              li.addEventListener("click", function () {
                markMedicalNotificationRead(li.getAttribute("data-notif-id"));
              });
              notifListEl.appendChild(li);
            });
          }
          const badge = $("etNotifBadge") || document.querySelector("#etNotifBtn .badge");
          if (badge) badge.textContent = String(unread);
          state.ui.notifUnread = unread;
        }).catch(function () {});
      }

      function setNotifPanelOpen(open) {
        const panel = $("etNotifPanel");
        panel.classList.toggle("visible", open);
        panel.setAttribute("aria-hidden", String(!open));
        if (open) {
          renderInitialNotifications();
        }
      }

      // ---------- Modal helpers ----------
      function openModal(overlayEl) {
        overlayEl.classList.add("visible");
        overlayEl.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
      }

      function closeModal(overlayEl) {
        overlayEl.classList.remove("visible");
        overlayEl.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
      }

      function closeAllModals() {
        ["etAddIncidentModal", "etIncidentDetailsModal", "etAssignModal"].forEach((id) => {
          const el = $(id);
          if (el) closeModal(el);
        });
        const sc = $("etShortcutsModal");
        if (sc) closeModal(sc);
      }

      // ---------- View switching ----------
      function setActiveView(view) {
        state.ui.activeView = view;
        qsa(".et-tab").forEach((b) => {
          const isActive = b.dataset.view === view;
          b.classList.toggle("active", isActive);
          b.setAttribute("aria-selected", String(isActive));
        });
        qsa(".et-view").forEach((v) => v.classList.toggle("active", v.id === "view-" + view));
      }

      // ---------- Incident rendering & actions ----------
      function formatStatusBadge(status) {
        if (status === "active") return `<span class="et-badge active"><i class="fa-solid fa-bolt"></i>Active</span>`;
        if (status === "assigned") return `<span class="et-badge assigned"><i class="fa-solid fa-route"></i>Assigned</span>`;
        return `<span class="et-badge resolved"><i class="fa-solid fa-circle-check"></i>Resolved</span>`;
      }

      function formatPriority(priority) {
        const cls = priority === "high" ? "high" : priority === "medium" ? "medium" : "low";
        const label = priority === "high" ? "High" : priority === "medium" ? "Medium" : "Low";
        return `<span class="et-priority ${cls}">${label}</span>`;
      }

      function getFilters() {
        return {
          status: $("etFilterStatus").value,
          type: $("etFilterType").value,
          search: ($("etSearchIncidents").value || "").toLowerCase().trim()
        };
      }

      function getFilteredIncidents() {
        const { status, type, search } = getFilters();
        return state.incidents.filter((inc) => {
          let ok = true;
          if (status !== "all" && inc.status !== status) ok = false;
          if (type !== "all" && inc.type !== type) ok = false;
          if (search && !inc.name.toLowerCase().includes(search)) ok = false;
          return ok;
        });
      }

      function renderIncidents() {
        const tbody = $("etIncidentsBody");
        const empty = $("etIncidentsEmpty");
        const list = getFilteredIncidents();
        tbody.innerHTML = "";

        if (!list.length) {
          empty.classList.remove("et-hidden");
          return;
        }
        empty.classList.add("et-hidden");

        const html = list.map((inc) => {
          const actions = [];
          actions.push(`<a href="#" class="et-action" data-action="view" data-incident-id="${inc.id}"><i class="fa-solid fa-eye"></i>View</a>`);

          if (inc.status !== "resolved") {
            actions.push(`<a href="#" class="et-action" data-action="assign" data-incident-id="${inc.id}"><i class="fa-solid fa-hand"></i>Assign</a>`);
            actions.push(`<a href="#" class="et-action danger" data-action="resolve" data-incident-id="${inc.id}"><i class="fa-solid fa-circle-check"></i>Resolve</a>`);
          }

          return `
            <tr>
              <td data-label="ID">${inc.id}</td>
              <td data-label="Name">${escapeHtml(inc.name)}</td>
              <td data-label="Type">${escapeHtml(inc.type)}</td>
              <td data-label="Location">${escapeHtml(inc.location)}</td>
              <td data-label="Status">${formatStatusBadge(inc.status)}</td>
              <td data-label="Priority">${formatPriority(inc.priority)}</td>
              <td data-label="Created">${escapeHtml(inc.createdAt)}</td>
              <td data-label="Actions">${actions.join("")}</td>
            </tr>
          `;
        }).join("");

        tbody.innerHTML = html;
      }

      function findUnit(unitId) {
        return state.units.find((u) => u.id === unitId) || null;
      }

      function findIncident(incidentId) {
        return state.incidents.find((i) => i.id === incidentId) || null;
      }

      function resolveIncident(incidentId, resolvedBy = "Team") {
        const inc = findIncident(incidentId);
        if (!inc) return;
        if (inc.status === "resolved") {
          toast("Incident is already resolved.");
          return;
        }

        // Optimistic UI update (will be reconciled from API)
        const prevStatus = inc.status;
        const prevResolvedAt = inc.resolvedAt;
        const prevAssignedUnitId = inc.assignedUnitId;

        inc.status = "resolved";
        inc.resolvedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
        if (inc.assignedUnitId != null) {
          const u = findUnit(inc.assignedUnitId);
          if (u) {
            u.status = "Available";
            u.etaMinutes = null;
            u.assignedIncidentId = null;
          }
        }
        inc.assignedUnitId = null;
        renderIncidents();
        renderUnits();
        renderDispatchSelects();

        if (!window.CrisisControlAPI || !window.CrisisControlAPI.patch) {
          // No API available -> revert to prevent misleading UI.
          inc.status = prevStatus;
          inc.resolvedAt = prevResolvedAt;
          inc.assignedUnitId = prevAssignedUnitId;
          toast("Could not resolve incident (API unavailable).", "error");
          renderIncidents();
          renderUnits();
          renderDispatchSelects();
          return;
        }

        window.CrisisControlAPI
          .patch("medical/incidents/reports/" + encodeURIComponent(String(inc.id)), { status: "resolved" })
          .then(function () {
            if (portalDbSync && prevAssignedUnitId) {
              return window.CrisisControlAPI
                .patch("medical/portal/units/" + encodeURIComponent(String(prevAssignedUnitId)), {
                  status: "Available",
                  eta_minutes: null,
                  assigned_report_id: null
                })
                .catch(function () {});
            }
          })
          .then(function () {
            saveState();
            logActivity("resolve", `Incident #${inc.id} marked resolved: ${inc.name}`, { incidentId: inc.id });
            addNotification(`Incident resolved: "${inc.name}"`, "success");
            renderInitialNotifications();
            toast("Incident resolved successfully.", "success");
            // Re-sync from database so the status won't revert.
            loadIncidentsFromApi();
          })
          .catch(function (err) {
            // Revert optimistic update on failure
            inc.status = prevStatus;
            inc.resolvedAt = prevResolvedAt;
            inc.assignedUnitId = prevAssignedUnitId;
            toast((err && err.message) ? err.message : "Resolve failed.", "error");
            renderIncidents();
            renderUnits();
            renderDispatchSelects();
          });
      }

      function openIncidentDetails(incidentId) {
        const overlay = $("etIncidentDetailsModal");
        const inc = findIncident(incidentId);
        if (!inc) return;
        state.ui.selectedIncidentId = incidentId;

        $("etDetId").textContent = String(inc.id);
        $("etDetType").textContent = inc.type;
        $("etDetName").textContent = inc.name;
        $("etDetLocation").textContent = inc.location;
        $("etDetStatus").textContent = inc.status;
        $("etDetPriority").textContent = inc.priority;
        $("etDetCreated").textContent = inc.createdAt;

        const isResolved = inc.status === "resolved";
        $("etDetailsAssignBtn").disabled = isResolved;
        $("etDetailsResolveBtn").disabled = isResolved;
        openModal(overlay);
      }

      // ---------- Units rendering & dispatch ----------
      function statusToChip(unit) {
        const base = unit.status === "On Route" ? "assigned" : "active";
        const icon = unit.status === "On Route" ? "fa-route" : "fa-circle";
        const label = unit.status;
        return `<span class="et-badge ${base}"><i class="fa-solid ${icon}"></i>${escapeHtml(label)}</span>`;
      }

      function renderUnits() {
        const grid = $("etUnitsGrid");
        grid.innerHTML = "";

        const unitsSorted = [...state.units].sort((a, b) => {
          const order = (s) => (s.status === "On Route" ? 0 : 1);
          return order(a) - order(b);
        });

        if (!unitsSorted.length) {
          grid.innerHTML = `<div class="et-empty">No units found.</div>`;
          return;
        }

        const html = unitsSorted.map((u) => {
          const assignedInc = u.assignedIncidentId != null ? findIncident(u.assignedIncidentId) : null;
          const etaText = u.etaMinutes != null ? `ETA: ${u.etaMinutes} min` : "ETA: -";
          const assignedText = assignedInc ? `Assigned: #${assignedInc.id} (${assignedInc.type})` : "Assigned: -";

          const isOnRoute = u.status === "On Route";
          const actionBtn = isOnRoute
            ? `
              <button type="button" class="et-btn et-btn-secondary et-mini-btn" data-unit-toggle-availability="${u.id}">
                <i class="fa-solid fa-rotate-left"></i>
                <span>Busy</span>
              </button>
            `
            : `
              <button type="button" class="et-btn et-btn-secondary et-mini-btn" data-unit-quick-assign="${u.id}">
                <i class="fa-solid fa-hand"></i>
                <span>Select Unit</span>
              </button>
            `;

          return `
            <div class="et-unit-card">
              <h3>${escapeHtml(u.name)}</h3>
              <p>Type: ${escapeHtml(u.kind)}</p>
              <div class="et-unit-meta">
                ${statusToChip(u)}
              </div>
              <p style="margin-top:8px;">${escapeHtml(etaText)}</p>
              <p>${escapeHtml(assignedText)}</p>
              ${actionBtn}
            </div>
          `;
        }).join("");

        grid.innerHTML = html;
      }

      function renderDispatchSelects() {
        const incSel = $("etDispatchIncident");
        const unitSel = $("etDispatchUnit");
        const assignUnitSel = $("etAssignUnit");

        // Incidents for dispatch: active or assigned but not resolved
        const dispatchIncidents = state.incidents.filter((i) => i.status !== "resolved");
        const availableUnits = state.units.filter((u) => u.status !== "On Route");

        function fillSelect(sel, items, getValue, getLabel) {
          sel.innerHTML = items.map((it) => `<option value="${escapeHtml(getValue(it))}">${escapeHtml(getLabel(it))}</option>`).join("");
        }

        fillSelect(incSel, dispatchIncidents, (i) => i.id, (i) => `#${i.id} - ${i.name} (${i.type})`);
        fillSelect(unitSel, availableUnits.length ? availableUnits : state.units, (u) => u.id, (u) => `${u.name} - ${u.status}`);
        fillSelect(assignUnitSel, availableUnits.length ? availableUnits : state.units, (u) => u.id, (u) => `${u.name} - ${u.status}`);

        // If incident selection invalid, set first.
        if (dispatchIncidents.length) {
          if (![...incSel.options].some(o => String(o.value) === String(incSel.value))) incSel.value = String(dispatchIncidents[0].id);
        }
      }

      function appendDispatchLog(text) {
        const log = $("etDispatchLog");
        const li = document.createElement("li");
        li.innerHTML = `<strong>${escapeHtml(text)}</strong><div><time>${escapeHtml(nowHuman())}</time></div>`;
        log.prepend(li);
      }

      function dispatchIncident(incidentId, unitId, notes) {
        const inc = findIncident(incidentId);
        const u = findUnit(unitId);
        if (!inc || !u) return;
        if (inc.status === "resolved") {
          toast("This incident is resolved already.", "error");
          return;
        }

        if (u.status === "On Route") {
          toast("Selected unit is already on route.", "warning");
          return;
        }

        // Optimistic UI update (reconciled from API on success)
        const prevStatus = inc.status;
        const prevAssignedUnitId = inc.assignedUnitId;
        const prevUnitStatus = u.status;
        const prevUnitAssigned = u.assignedIncidentId;
        const prevEta = u.etaMinutes;

        inc.status = state.settings.statusOnAssign || "assigned";
        inc.assignedUnitId = u.id;
        u.status = "On Route";
        u.assignedIncidentId = inc.id;
        u.etaMinutes = Math.max(2, Math.floor(3 + Math.random() * 11));
        renderIncidents();
        renderUnits();
        renderDispatchSelects();

        if (!window.CrisisControlAPI || !window.CrisisControlAPI.patch) {
          inc.status = prevStatus;
          inc.assignedUnitId = prevAssignedUnitId;
          u.status = prevUnitStatus;
          u.assignedIncidentId = prevUnitAssigned;
          u.etaMinutes = prevEta;
          toast("Could not dispatch (API unavailable).", "error");
          renderIncidents();
          renderUnits();
          renderDispatchSelects();
          return;
        }

        const note = notes && notes.trim() ? `Unit "${u.name}". Notes: ${notes.trim()}` : `Unit "${u.name}" dispatched.`;
        window.CrisisControlAPI
          .patch("medical/incidents/reports/" + encodeURIComponent(String(inc.id)), { status: "in_progress" })
          .then(function () {
            if (portalDbSync && u && u.id) {
              return window.CrisisControlAPI
                .patch("medical/portal/units/" + encodeURIComponent(String(u.id)), {
                  status: "On Route",
                  eta_minutes: u.etaMinutes,
                  assigned_report_id: inc.id
                })
                .catch(function () {});
            }
          })
          .then(function () {
            saveState();
            logActivity("dispatch", `Unit "${u.name}" dispatched to Incident #${inc.id} (ETA ${u.etaMinutes} min).`, {
              incidentId: inc.id,
              unitId: u.id
            });
            appendDispatchLog(`Unit "${u.name}" assigned to Incident #${inc.id}`);
            addNotification(`Dispatch sent: "${u.name}" -> Incident #${inc.id}.`, "success");
            renderInitialNotifications();
            toast("Dispatch sent successfully.", "success");

            // Persist a human note in activity log; database already reflects in_progress.
            logActivity("dispatch_note", note, { incidentId: inc.id, unitId: u.id });

            // Auto-resolve after dispatch if enabled
            if (state.settings.autoResolveOnDispatch) {
              resolveIncident(inc.id, "Auto");
            } else {
              loadIncidentsFromApi();
            }
          })
          .catch(function (err) {
            inc.status = prevStatus;
            inc.assignedUnitId = prevAssignedUnitId;
            u.status = prevUnitStatus;
            u.assignedIncidentId = prevUnitAssigned;
            u.etaMinutes = prevEta;
            toast((err && err.message) ? err.message : "Dispatch failed.", "error");
            renderIncidents();
            renderUnits();
            renderDispatchSelects();
          });
      }

      // ---------- Tasks rendering ----------
      function renderTasks() {
        const list = $("etTasksList");
        const total = state.tasks.length;
        const done = state.tasks.filter(t => t.done).length;

        $("etTasksTotalCount").textContent = String(total);
        $("etTasksDoneCount").textContent = String(done);
        const percent = total ? Math.round((done / total) * 100) : 0;
        $("etTasksProgressMeta").textContent = `${percent}% completed`;

        if (!total) {
          list.innerHTML = `<div class="et-empty">No tasks yet.</div>`;
          return;
        }

        list.innerHTML = state.tasks.map((t) => {
          const cls = t.priority === "high" ? "high" : t.priority === "medium" ? "medium" : "low";
          const label = t.priority === "high" ? "High" : t.priority === "medium" ? "Medium" : "Low";
          const checked = t.done ? "checked" : "";
          return `
            <div class="et-unit-card" style="padding:14px;">
              <div style="display:flex; gap:12px; align-items:flex-start;">
                <input type="checkbox" data-task-toggle="${t.id}" ${checked} style="transform:scale(1.2); margin-top:4px;" />
                <div style="flex:1;">
                  <h3 style="margin:0 0 6px; font-size:.98rem; text-decoration:${t.done ? "line-through" : "none"};">
                    ${escapeHtml(t.text)}
                  </h3>
                  <p style="margin:0;">
                    <span class="et-priority ${cls}">${label}</span>
                  </p>
                  <div style="margin-top:10px; display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="et-btn et-btn-secondary" style="height:36px; padding:0 12px;"
                      data-task-edit="${t.id}">
                      <i class="fa-solid fa-pen"></i><span>Edit</span>
                    </button>
                    <button type="button" class="et-btn et-btn-danger" style="height:36px; padding:0 12px;"
                      data-task-delete="${t.id}">
                      <i class="fa-solid fa-trash"></i><span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join("");
      }

      function updateTaskDone(taskId, done) {
        const t = state.tasks.find(x => x.id === taskId);
        if (!t) return;
        if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.patch) {
          window.CrisisControlAPI
            .patch("medical/portal/checklist/" + encodeURIComponent(String(taskId)), { is_completed: !!done })
            .then(function (res) {
              var row = res && res.data ? res.data : null;
              if (row) {
                var m = mapChecklistRow(row);
                t.text = m.text;
                t.priority = m.priority;
                t.done = m.done;
              } else {
                t.done = done;
              }
              saveState();
              logActivity("checklist", done ? `Task completed: ${t.text.slice(0, 80)}` : `Task reopened: ${t.text.slice(0, 80)}`, { taskId: t.id });
              toast(done ? "Task marked done." : "Task reopened.", done ? "success" : "warning");
              renderTasks();
            })
            .catch(function (err) {
              toast((err && err.message) ? err.message : "Could not update task.", "error");
            });
          return;
        }
        t.done = done;
        saveState();
        logActivity("checklist", done ? `Task completed: ${t.text.slice(0, 80)}` : `Task reopened: ${t.text.slice(0, 80)}`, { taskId: t.id });
        toast(done ? "Task marked done." : "Task reopened.", done ? "success" : "warning");
        renderTasks();
      }

      function deleteTask(taskId) {
        if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.delete) {
          window.CrisisControlAPI
            .delete("medical/portal/checklist/" + encodeURIComponent(String(taskId)))
            .then(function () {
              state.tasks = state.tasks.filter(t => t.id !== taskId);
              saveState();
              logActivity("checklist", "Checklist item removed.", { taskId: taskId });
              toast("Task deleted.", "error");
              renderTasks();
            })
            .catch(function (err) {
              toast((err && err.message) ? err.message : "Delete failed.", "error");
            });
          return;
        }
        state.tasks = state.tasks.filter(t => t.id !== taskId);
        saveState();
        logActivity("checklist", "Checklist item removed.", { taskId: taskId });
        toast("Task deleted.", "error");
        renderTasks();
      }

      async function editTask(taskId) {
        const t = state.tasks.find(x => x.id === taskId);
        if (!t) return;
        const changes = await taskEditDialog(t);
        if (!changes) return;
        const trimmed = changes.title.trim();
        const priority = ["high", "medium", "low"].includes(changes.priority) ? changes.priority : "medium";
        if (!trimmed) {
          toast("Task text cannot be empty.", "error");
          return;
        }
        if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.patch) {
          window.CrisisControlAPI
            .patch("medical/portal/checklist/" + encodeURIComponent(String(taskId)), { title: trimmed, priority: priority })
            .then(function (res) {
              var row = res && res.data ? res.data : null;
              if (row) {
                var m = mapChecklistRow(row);
                t.text = m.text;
                t.priority = m.priority;
                t.done = m.done;
              } else {
                t.text = trimmed;
                t.priority = priority;
              }
              saveState();
              logActivity("checklist", "Checklist item updated.", { taskId: taskId, priority: t.priority });
              toast("Task updated.", "success");
              renderTasks();
            })
            .catch(function (err) {
              toast((err && err.message) ? err.message : "Update failed.", "error");
            });
          return;
        }
        t.text = trimmed;
        t.priority = priority;
        saveState();
        logActivity("checklist", "Checklist item updated.", { taskId: taskId, priority: t.priority });
        toast("Task updated.", "success");
        renderTasks();
      }

      // ---------- Event binding ----------
      function bindSidebar() {
        const sidebar = $("etSidebar");
        const overlay = $("etOverlay");
        const openBtn = $("etSidebarOpen");
        const closeBtn = $("etSidebarClose");

        // Desktop: keep open by default
        if (window.innerWidth <= 1100) {
          sidebar.classList.remove("et-sidebar-collapsed");
        } else {
          sidebar.style.transform = "translateX(0)";
        }

        function openSidebar() {
          sidebar.classList.add("mobile-open");
          overlay.classList.add("visible");
          document.body.style.overflow = "hidden";
        }
        function closeSidebar() {
          sidebar.classList.remove("mobile-open");
          overlay.classList.remove("visible");
          document.body.style.overflow = "";
        }

        // Mobile only
        openBtn && openBtn.addEventListener("click", openSidebar);
        closeBtn && closeBtn.addEventListener("click", closeSidebar);
        overlay && overlay.addEventListener("click", closeSidebar);
        window.addEventListener("resize", () => {
          if (window.innerWidth > 1100) {
            sidebar.classList.remove("mobile-open");
            overlay.classList.remove("visible");
            document.body.style.overflow = "";
          }
        });

        // Sidebar navigation (tabs)
        qsa(".et-sidebar nav a[data-nav]").forEach((a) => {
          a.addEventListener("click", (e) => {
            e.preventDefault();
            const view = a.getAttribute("data-nav");
            setActiveView(view);
            closeSidebar();
          });
        });
      }

      function bindUserDropdown() {
        const dd = $("etUserDropdown");
        const btn = $("etUserDropdownBtn");
        if (!dd || !btn) return;

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          dd.classList.toggle("open");
        });
        document.addEventListener("click", () => dd.classList.remove("open"));
        dd.addEventListener("click", (e) => e.stopPropagation());

        // Open settings from dropdown
        qsa('.et-dropdown-menu a[data-action="open-settings"]').forEach((a) => {
          a.addEventListener("click", (e) => {
            e.preventDefault();
            setActiveView("settings");
          });
        });
      }

      function bindTabs() {
        qsa(".et-tab").forEach((btn) => {
          btn.addEventListener("click", () => {
            const view = btn.dataset.view;
            setActiveView(view);
          });
        });
      }

      function bindIncidentsUI() {
        const filters = ["etFilterStatus", "etFilterType"];
        filters.forEach((id) => {
          const el = $(id);
          if (el) el.addEventListener("change", renderIncidents);
        });
        const search = $("etSearchIncidents");
        if (search) {
          search.addEventListener("input", renderIncidents);
        }

        const exportBtn = $("etExportCsvBtn");
        if (exportBtn) {
          exportBtn.addEventListener("click", () => {
            const list = getFilteredIncidents();
            if (!list.length) {
              toast("No incidents to export with the current filters.", "warning");
              return;
            }

            const headers = ["ID", "Name", "Type", "Location", "Status", "Priority", "Created"];
            const csvEscape = (val) => {
              const s = String(val ?? "");
              return '"' + s.replace(/"/g, '""') + '"';
            };

            const lines = [];
            lines.push(headers.map(csvEscape).join(","));
            list.forEach((inc) => {
              lines.push([
                inc.id,
                inc.name,
                inc.type,
                inc.location,
                inc.status,
                inc.priority,
                inc.createdAt
              ].map(csvEscape).join(","));
            });

            const csv = lines.join("\r\n");
            const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "emergency-incidents-export-" + new Date().toISOString().slice(0, 10) + ".csv";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 250);

            logActivity("export", `Incidents exported to CSV (${list.length} rows, filtered view).`, null);
            toast("Export completed.", "success");
          });
        }

        $("etIncidentsBody").addEventListener("click", (e) => {
          const link = e.target.closest("a.et-action");
          if (!link) return;
          e.preventDefault();
          const action = link.dataset.action;
          const incidentId = Number(link.dataset.incidentId);

          if (!Number.isFinite(incidentId)) return;

          if (action === "view") {
            openIncidentDetails(incidentId);
            return;
          }
          if (action === "assign") {
            state.ui.selectedIncidentId = incidentId;
            // open assign modal and preselect incident
            renderDispatchSelects();
            $("etAssignNotes").value = "";
            $("etAssignModal").querySelector("#etAssignUnit").value = String(
              (findAvailableUnitForIncident(incidentId) || state.units.find(u => u.status !== "On Route") || state.units[0]).id
            );
            openModal($("etAssignModal"));
            return;
          }
          if (action === "resolve") {
            resolveIncident(incidentId);
            return;
          }
        });
      }

      function findAvailableUnitForIncident(incidentId) {
        // simple heuristic: choose a matching kind (demo)
        const inc = findIncident(incidentId);
        if (!inc) return null;
        const wanted = inc.type === "Fire" ? "Firefighters" : inc.type === "Flood" ? "Search" : inc.type === "Accident" ? "Paramedics" : inc.type === "Gas" ? "Paramedics" : "Volunteers";
        const candidates = state.units.filter(u => u.status !== "On Route");
        return candidates.find(u => u.kind && u.kind.toLowerCase().includes(wanted.toLowerCase().split(" ")[0])) || candidates[0] || null;
      }

      function bindModals() {
        // Close buttons / overlay click
        qsa("[data-close-modal]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.preventDefault();
            closeAllModals();
          });
        });

        ["etAddIncidentModal", "etIncidentDetailsModal", "etAssignModal"].forEach((id) => {
          const overlay = $(id);
          if (!overlay) return;
          overlay.addEventListener("click", (e) => {
            if (e.target === overlay) closeModal(overlay);
          });
        });

        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape") closeAllModals();
        });

        // Add Incident modal
        $("etAddIncidentBtn").addEventListener("click", () => {
          $("etIncPriority").value = state.settings.defaultPriority || "high";
          $("etIncType").value = "Other";
          $("etIncName").value = "";
          $("etIncLocation").value = "";
          $("etIncLat").value = state.settings.mapCenterLat != null ? String(state.settings.mapCenterLat) : "";
          $("etIncLng").value = state.settings.mapCenterLng != null ? String(state.settings.mapCenterLng) : "";
          openModal($("etAddIncidentModal"));
        });

        $("etAddIncidentForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const submitBtn = qs('button[form="etAddIncidentForm"][type="submit"]');
          const name = $("etIncName").value.trim();
          const type = $("etIncType").value;
          const location = $("etIncLocation").value.trim();
          const priority = $("etIncPriority").value;
          const lat = $("etIncLat").value.trim();
          const lng = $("etIncLng").value.trim();

          if (!name || !type || !location || !priority) {
            toast("Please fill all required fields.", "error");
            return;
          }
          if ((lat && !lng) || (!lat && lng)) {
            toast("Please enter both latitude and longitude, or leave both empty.", "error");
            return;
          }
          if (lat && (Number.isNaN(Number(lat)) || Number(lat) < -90 || Number(lat) > 90)) {
            toast("Latitude must be a number between -90 and 90.", "error");
            return;
          }
          if (lng && (Number.isNaN(Number(lng)) || Number(lng) < -180 || Number(lng) > 180)) {
            toast("Longitude must be a number between -180 and 180.", "error");
            return;
          }

          if (!window.CrisisControlAPI || !window.CrisisControlAPI.post) {
            toast("Cannot save incident because the API connection is unavailable.", "error");
            return;
          }

          const payload = {
            title: name,
            type: type,
            location: location,
            priority: priority
          };
          if (lat && lng) {
            payload.lat = Number(lat);
            payload.lng = Number(lng);
          }

          if (submitBtn) submitBtn.disabled = true;
          form.classList.add("is-saving");

          window.CrisisControlAPI
            .post("medical/incidents/reports", payload)
            .then(function (res) {
              const row = res && res.data ? res.data : null;
              const createdId = row && row.id ? Number(row.id) : null;
              addNotification(`Incident added: "${name}" (Priority: ${priority})`, "warning");
              renderInitialNotifications();
              toast("Incident saved to database successfully.", "success");
              closeModal($("etAddIncidentModal"));
              return loadIncidentsFromApi().then(function () {
                if (createdId) {
                  logActivity("incident", `New incident created: #${createdId} ${name} (${type}, ${priority}).`, { incidentId: createdId });
                }
              });
            })
            .catch(function (err) {
              toast((err && err.message) ? err.message : "Could not save incident to database.", "error");
            })
            .finally(function () {
              if (submitBtn) submitBtn.disabled = false;
              form.classList.remove("is-saving");
              renderIncidents();
              renderUnits();
              renderDispatchSelects();
            });
        });

        // Incident details modal buttons
        $("etDetailsResolveBtn").addEventListener("click", () => {
          const id = state.ui.selectedIncidentId;
          if (!id) return;
          resolveIncident(id);
          closeAllModals();
        });

        $("etDetailsAssignBtn").addEventListener("click", () => {
          const id = state.ui.selectedIncidentId;
          if (!id) return;
          state.ui.selectedIncidentId = id;
          // prefill selects
          renderDispatchSelects();
          // Set incident select to this incident
          $("etDispatchIncident").value = String(id);
          // Choose first available unit
          const firstUnit = state.units.find(u => u.status !== "On Route") || state.units[0];
          $("etAssignUnit").value = String(firstUnit.id);
          $("etAssignNotes").value = "";
          closeModal($("etIncidentDetailsModal"));
          openModal($("etAssignModal"));
        });

        $("etAssignForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const incidentId = Number(state.ui.selectedIncidentId);
          const unitId = Number($("etAssignUnit").value);
          const notes = $("etAssignNotes").value || "";

          if (!incidentId || !unitId) {
            toast("Missing incident/unit for assignment.", "error");
            return;
          }

          dispatchIncident(incidentId, unitId, notes);
          closeAllModals();
        });
      }

      function bindDispatchUI() {
        // Quick select buttons on unit cards
        $("etUnitsGrid").addEventListener("click", (e) => {
          const btn = e.target.closest("[data-unit-quick-assign]");
          const toggleBtn = e.target.closest("[data-unit-toggle-availability]");
          if (btn) {
            const unitId = Number(btn.getAttribute("data-unit-quick-assign"));
            if (!unitId) return;
            $("etDispatchUnit").value = String(unitId);
            toast("Unit selected for dispatch.", "success");
            return;
          }
          if (toggleBtn) {
            const unitId = Number(toggleBtn.getAttribute("data-unit-toggle-availability"));
            if (!unitId) return;
            const u = findUnit(unitId);
            if (!u) return;
            // Mark unit back as available (local console state).
            // This portal doesn't persist units to DB yet.
            u.status = "Available";
            u.etaMinutes = null;
            u.assignedIncidentId = null;
            saveState();
            renderUnits();
            renderDispatchSelects();
            if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.patch) {
              window.CrisisControlAPI
                .patch("medical/portal/units/" + encodeURIComponent(String(unitId)), {
                  status: "Available",
                  eta_minutes: null,
                  assigned_report_id: null
                })
                .catch(function () {});
            }
            toast("Unit set to available.", "success");
            return;
          }
        });

        $("etRefreshUnitsBtn").addEventListener("click", () => {
          renderUnits();
          renderDispatchSelects();
          loadIncidentsFromApi().finally(function () {
            toast("Units refreshed.", "success");
          });
        });

        $("etDispatchForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const incidentId = Number($("etDispatchIncident").value);
          const unitId = Number($("etDispatchUnit").value);
          const notes = $("etDispatchNotes").value || "";
          dispatchIncident(incidentId, unitId, notes);
          // Clear notes
          $("etDispatchNotes").value = "";
        });
      }

      function bindTasksUI() {
        $("etTaskForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const text = $("etNewTaskText").value.trim();
          const priority = $("etNewTaskPriority").value;
          if (!text) {
            toast("Task text is required.", "error");
            return;
          }
          if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.post) {
            window.CrisisControlAPI
              .post("medical/portal/checklist", { title: text, priority: priority })
              .then(function (res) {
                var row = res && res.data ? res.data : null;
                if (row) {
                  state.tasks.unshift(mapChecklistRow(row));
                } else {
                  const maxId = state.tasks.reduce((m, t) => Math.max(m, t.id), 0);
                  state.tasks.unshift({ id: maxId + 1, text, priority, done: false });
                }
                saveState();
                logActivity("checklist", `Task added: ${text.slice(0, 80)}`, { priority: priority });
                $("etNewTaskText").value = "";
                toast("Task added.", "success");
                renderTasks();
              })
              .catch(function (err) {
                toast((err && err.message) ? err.message : "Could not add task.", "error");
              });
            return;
          }
          const maxId = state.tasks.reduce((m, t) => Math.max(m, t.id), 0);
          state.tasks.unshift({
            id: maxId + 1,
            text,
            priority,
            done: false
          });
          saveState();
          logActivity("checklist", `Task added: ${text.slice(0, 80)}`, { priority: priority });
          $("etNewTaskText").value = "";
          toast("Task added.", "success");
          renderTasks();
        });

        $("etMarkAllDoneBtn").addEventListener("click", () => {
          if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.post) {
            window.CrisisControlAPI
              .post("medical/portal/checklist", { mark_all_complete: true })
              .then(function (res) {
                var list = res && res.data && res.data.checklist ? res.data.checklist : null;
                if (Array.isArray(list)) {
                  state.tasks = list.map(mapChecklistRow);
                } else {
                  state.tasks.forEach(t => t.done = true);
                }
                saveState();
                logActivity("checklist", "All checklist items marked complete.", null);
                toast("All tasks marked done.", "success");
                renderTasks();
              })
              .catch(function (err) {
                toast((err && err.message) ? err.message : "Could not update tasks.", "error");
              });
            return;
          }
          state.tasks.forEach(t => t.done = true);
          saveState();
          logActivity("checklist", "All checklist items marked complete.", null);
          toast("All tasks marked done.", "success");
          renderTasks();
        });

        $("etTasksList").addEventListener("click", async (e) => {
          const toggle = e.target.closest("[data-task-toggle]");
          if (toggle) {
            const id = Number(toggle.getAttribute("data-task-toggle"));
            updateTaskDone(id, toggle.checked);
            return;
          }
          const del = e.target.closest("[data-task-delete]");
          if (del) {
            const id = Number(del.getAttribute("data-task-delete"));
            const ok = await confirmDialog({
              title: "Delete checklist task?",
              message: "This task will be removed from the emergency operations checklist.",
              confirmText: "Delete task",
              cancelText: "Keep task",
              tone: "danger",
              icon: "fa-trash-can"
            });
            if (!ok) return;
            deleteTask(id);
            return;
          }
          const edit = e.target.closest("[data-task-edit]");
          if (edit) {
            const id = Number(edit.getAttribute("data-task-edit"));
            await editTask(id);
            return;
          }
        });
      }

      function bindSettingsUI() {
        const form = $("etSettingsForm");
        const resetBtn = $("etResetSettingsBtn");
        if (!form || !resetBtn) return;

        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const siteName = ($("etSiteName") && $("etSiteName").value.trim()) || "CrisisControl";
          const latRaw = ($("etMapLat") && $("etMapLat").value.trim()) || "";
          const lngRaw = ($("etMapLng") && $("etMapLng").value.trim()) || "";
          if (latRaw && Number.isNaN(Number(latRaw))) {
            toast("Enter a valid latitude (number).", "error");
            return;
          }
          if (lngRaw && Number.isNaN(Number(lngRaw))) {
            toast("Enter a valid longitude (number).", "error");
            return;
          }

          state.settings.siteName = siteName;
          state.settings.defaultLanguage = ($("etDefaultLanguage") && $("etDefaultLanguage").value) || "en";
          state.settings.darkMode = ($("etDefaultTheme") && $("etDefaultTheme").value) === "dark";
          state.settings.mapCenterLat = latRaw || state.settings.mapCenterLat;
          state.settings.mapCenterLng = lngRaw || state.settings.mapCenterLng;
          state.settings.autoVerifyReports = !!( $("etAutoVerifyReports") && $("etAutoVerifyReports").checked);
          state.settings.maintenanceMode = !!( $("etMaintenanceMode") && $("etMaintenanceMode").checked);
          state.settings.autoResolveOnDispatch = $("etAutoResolve") && $("etAutoResolve").value === "yes";
          state.settings.statusOnAssign = ($("etAutoStatusOnAssign") && $("etAutoStatusOnAssign").value) || "assigned";
          state.settings.defaultPriority = ($("etDefaultPriority") && $("etDefaultPriority").value) || "high";

          saveSettings();
          if (portalDbSync && window.CrisisControlAPI && window.CrisisControlAPI.put) {
            window.CrisisControlAPI.put("medical/portal/settings", state.settings).catch(function () {});
          }
          try { localStorage.setItem("lang", state.settings.defaultLanguage === "ar" ? "ar" : "en"); } catch (_) {}
          applyTheme();
          applySiteChrome();
          applyLanguageAttr();
          applyMaintenanceUi();
          logActivity("settings", "Console settings saved (general, map, reports, maintenance, dispatch).", null);
          toast("Changes saved successfully.", "success");
        });

        resetBtn.addEventListener("click", async () => {
          const ok = await confirmDialog({
            title: "Reset settings to defaults?",
            message: "This will restore the Emergency Team console preferences to the installation defaults. Incident records, dispatch data, checklist items, and activity history will not be deleted.",
            confirmText: "Reset defaults",
            cancelText: "Cancel",
            tone: "warning",
            icon: "fa-rotate-left"
          });
          if (!ok) return;
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch (_) {}
          state.settings = defaultSettingsObject();
          saveSettings();
          initSettingsFormFields();
          applyTheme();
          applySiteChrome();
          applyLanguageAttr();
          applyMaintenanceUi();
          logActivity("settings", "Settings restored to installation defaults.", null);
          toast("Settings reset to defaults.", "warning");
        });
      }

      function initSettingsFormFields() {
        const sn = $("etSiteName");
        if (sn) sn.value = state.settings.siteName || "CrisisControl";
        const lang = $("etDefaultLanguage");
        if (lang) lang.value = state.settings.defaultLanguage === "ar" ? "ar" : "en";
        const th = $("etDefaultTheme");
        if (th) th.value = state.settings.darkMode ? "dark" : "light";
        const lat = $("etMapLat");
        if (lat) lat.value = state.settings.mapCenterLat != null ? String(state.settings.mapCenterLat) : "31.95";
        const lng = $("etMapLng");
        if (lng) lng.value = state.settings.mapCenterLng != null ? String(state.settings.mapCenterLng) : "35.23";
        const av = $("etAutoVerifyReports");
        if (av) av.checked = !!state.settings.autoVerifyReports;
        const mm = $("etMaintenanceMode");
        if (mm) mm.checked = !!state.settings.maintenanceMode;
        const ar = $("etAutoResolve");
        if (ar) ar.value = state.settings.autoResolveOnDispatch ? "yes" : "no";
        const st = $("etAutoStatusOnAssign");
        if (st) st.value = state.settings.statusOnAssign || "assigned";
        const dp = $("etDefaultPriority");
        if (dp) dp.value = state.settings.defaultPriority || "high";
      }

      function bindNotificationsUI() {
        $("etNotifBtn").addEventListener("click", () => {
          const open = !$("etNotifPanel").classList.contains("visible");
          setNotifPanelOpen(open);
        });
        $("etNotifCloseBtn").addEventListener("click", () => setNotifPanelOpen(false));
        // Close on click outside panel for small screens is handled via Escape only
      }

      function bindHeaderSearch() {
        const input = $("etGlobalSearch");
        if (!input) return;
        input.addEventListener("keydown", (e) => {
          if (e.key !== "Enter") return;
          const q = (input.value || "").trim().toLowerCase();
          if (!q) return;
          const incident = state.incidents.find(i => i.name.toLowerCase().includes(q));
          const unit = state.units.find(u => u.name.toLowerCase().includes(q));
          if (incident) {
            setActiveView("incidents");
            $("etFilterStatus").value = "all";
            $("etFilterType").value = "all";
            $("etSearchIncidents").value = incident.name;
            renderIncidents();
            toast("Found matching incident. Filters updated.", "success");
          } else if (unit) {
            setActiveView("dispatch");
            $("etDispatchUnit").value = String(unit.id);
            renderDispatchSelects();
            toast("Found matching unit. Dispatch planner updated.", "success");
          } else {
            toast("No matches found.", "warning");
          }
        });
      }

      // ---------- Command center (KPIs, audit trail, shortcuts) ----------
      function formatActivityTime(ts) {
        try {
          return new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
        } catch (_) {
          return "—";
        }
      }

      function computeKpis() {
        const inc = state.incidents;
        const open = inc.filter((i) => i.status !== "resolved");
        const highOpen = open.filter((i) => i.priority === "high").length;
        const assigned = inc.filter((i) => i.status === "assigned").length;
        const unitsAvail = state.units.filter((u) => u.status === "Available").length;
        const unitsRoute = state.units.filter((u) => u.status === "On Route").length;
        const tasksOpen = state.tasks.filter((t) => !t.done).length;
        return {
          openCount: open.length,
          highOpen,
          assigned,
          unitsAvail,
          unitsRoute,
          tasksOpen
        };
      }

      function renderOpsChrome() {
        const kpi = $("etKpiGrid");
        const list = $("etActivityLogList");
        const statusEl = $("etHeaderOpsStatus");
        const k = computeKpis();

        if (kpi) {
          const tiles = [
            { v: k.openCount, l: "Open incidents", mod: k.highOpen ? " accent" : "" },
            { v: k.highOpen, l: "High priority open", mod: k.highOpen ? " accent" : "" },
            { v: k.assigned, l: "Dispatch pipeline", mod: "" },
            { v: k.unitsAvail, l: "Units available", mod: "" },
            { v: k.unitsRoute, l: "Units en route", mod: k.unitsRoute ? " accent" : "" },
            { v: k.tasksOpen, l: "Checklist open", mod: "" }
          ];
          kpi.innerHTML = tiles
            .map(
              (t) => `
            <div class="et-kpi-tile${t.mod}">
              <div class="et-kpi-val">${t.v}</div>
              <div class="et-kpi-lbl">${escapeHtml(t.l)}</div>
            </div>`
            )
            .join("");
        }

        if (list) {
          list.innerHTML = state.activityLog
            .slice(0, 12)
            .map((a) => {
              const catClass =
                a.cat === "dispatch"
                  ? "et-act-dispatch"
                  : a.cat === "resolve"
                  ? "et-act-resolve"
                  : a.cat === "settings"
                  ? "et-act-settings"
                  : a.cat === "export"
                  ? "et-act-export"
                  : "et-act-default";
              return `
              <li class="et-act-item ${catClass}">
                <span class="et-act-time">${escapeHtml(formatActivityTime(a.t))}</span>
                <span class="et-act-msg">${escapeHtml(a.msg)}</span>
              </li>`;
            })
            .join("");
        }

        if (statusEl) {
          const degraded = k.highOpen > 3 || k.openCount > 8;
          statusEl.classList.toggle("et-ops-status--warn", degraded);
          statusEl.innerHTML = degraded
            ? '<span class="et-ops-pulse et-ops-pulse--warn"></span><span>Elevated load — prioritize queue</span>'
            : '<span class="et-ops-pulse"></span><span>All channels nominal</span>';
        }
      }

      function injectEnterpriseShell() {
        const content = qs(".et-content");
        const title = qs(".et-page-title");
        if (!content || !title || $("etEnterpriseBar")) return;

        const section = document.createElement("section");
        section.id = "etEnterpriseBar";
        section.className = "et-enterprise-bar";
        section.setAttribute("aria-label", "Command center overview");
        section.innerHTML = `
    <div class="et-enterprise-bar-inner">
      <div class="et-kpi-panel">
        <div class="et-kpi-panel-hd">
          <div>
            <h3>Live operational KPIs</h3>
            <span class="et-kpi-hint">Reflects incidents, units, and checklist in real time (local demo).</span>
          </div>
        </div>
        <div class="et-kpi-grid" id="etKpiGrid"></div>
      </div>
      <aside class="et-ops-feed" aria-label="Operational activity log">
        <div class="et-ops-feed-hd">
          <h3>Activity timeline</h3>
          <button type="button" class="et-btn et-btn-secondary et-kpi-export" id="etExportOpsPackBtn">
            <i class="fa-solid fa-file-csv"></i><span>Export CSV</span>
          </button>
        </div>
        <ul class="et-activity-log" id="etActivityLogList"></ul>
      </aside>
    </div>
  `;
        title.insertAdjacentElement("afterend", section);

        const headerActions = qs(".et-header-actions");
        const notifBtn = $("etNotifBtn");
        if (headerActions && notifBtn && !$("etHeaderOpsStatus")) {
          const stat = document.createElement("div");
          stat.className = "et-header-ops-status";
          stat.id = "etHeaderOpsStatus";
          stat.setAttribute("title", "Simulated health — connect to real telemetry in production");
          headerActions.insertBefore(stat, notifBtn);
        }
        if (headerActions && notifBtn && !$("etShortcutsBtn")) {
          const help = document.createElement("button");
          help.type = "button";
          help.className = "et-icon-btn";
          help.id = "etShortcutsBtn";
          help.setAttribute("aria-label", "Keyboard shortcuts");
          help.innerHTML = '<i class="fa-solid fa-keyboard"></i>';
          headerActions.insertBefore(help, notifBtn);
        }

        ensureShortcutsModal();
      }

      function ensureShortcutsModal() {
        if ($("etShortcutsModal")) return;
        const ov = document.createElement("div");
        ov.id = "etShortcutsModal";
        ov.className = "et-modal-overlay";
        ov.setAttribute("aria-hidden", "true");
        ov.innerHTML = `
    <div class="et-modal et-shortcuts-modal" role="dialog" aria-modal="true" aria-labelledby="etShortcutsTitle">
      <div class="et-modal-header">
        <h3 id="etShortcutsTitle">Keyboard shortcuts</h3>
        <button type="button" class="et-modal-close" data-close-shortcuts aria-label="Close"><i class="fa-solid fa-times"></i></button>
      </div>
      <div class="et-modal-body">
        <p class="et-shortcuts-lead">Duty-desk accelerators. Disabled while focus is in a field so you can type normally.</p>
        <dl class="et-shortcuts-dl">
          <div><dt><kbd>?</kbd></dt><dd>Open this panel (Shift + /)</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Close modals and panels</dd></div>
          <div><dt><kbd>Enter</kbd></dt><dd>In global search — locate incident or unit and switch tab</dd></div>
        </dl>
      </div>
    </div>
  `;
        document.body.appendChild(ov);
        ov.addEventListener("click", (e) => {
          if (e.target === ov) closeModal(ov);
        });
        const closer = ov.querySelector("[data-close-shortcuts]");
        if (closer) closer.addEventListener("click", () => closeModal(ov));
        const box = ov.querySelector(".et-modal");
        if (box) box.addEventListener("click", (e) => e.stopPropagation());
      }

      function bindEnterpriseChrome() {
        const btn = $("etShortcutsBtn");
        if (btn) {
          btn.addEventListener("click", () => {
            const m = $("etShortcutsModal");
            if (m) openModal(m);
          });
        }
        const pack = $("etExportOpsPackBtn");
        if (pack) {
          pack.addEventListener("click", () => {
            const rows = buildOpsAuditCsvRows();
            if (rows.length <= 1) {
              toast("No operational data available to export.", "warning");
              return;
            }

            logActivity("export", `Full operational audit pack exported to CSV (${rows.length - 1} rows).`, null);
            const refreshedRows = buildOpsAuditCsvRows();
            const fileDate = new Date().toISOString().slice(0, 10);
            downloadCsv("emergency-ops-audit-pack-" + fileDate + ".csv", refreshedRows);
            toast("Audit pack exported as CSV.", "success");
          });
        }

        document.addEventListener("keydown", (e) => {
          const tag = (e.target && e.target.tagName) || "";
          if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
          if (e.target && e.target.isContentEditable) return;
          const helpKey = e.key === "?" || (e.key === "/" && e.shiftKey);
          if (!helpKey) return;
          const modal = $("etShortcutsModal");
          if (!modal) return;
          e.preventDefault();
          openModal(modal);
        });
      }

      function applyProfileChrome() {
        try {
          const raw = localStorage.getItem("et_profile_v1");
          if (!raw) return;
          const p = JSON.parse(raw);
          if (!p || typeof p !== "object") return;
          const name = p.fullName || "Emergency Team";
          const role = p.roleTitle || "Operation Console";
          const ini = String(name)
            .split(/\s+/)
            .filter(Boolean)
            .map((w) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase() || "ET";
          qsa(".sidebar-footer .et-user-mini .avatar").forEach((el) => {
            el.textContent = ini;
          });
          const nm = document.querySelector(".sidebar-footer .et-user-mini .name");
          const rl = document.querySelector(".sidebar-footer .et-user-mini .role");
          if (nm) nm.textContent = name;
          if (rl) rl.textContent = role;
          const dropBtn = $("etUserDropdownBtn");
          if (dropBtn) {
            const av = dropBtn.querySelector(".avatar");
            if (av) av.textContent = ini;
            const spans = dropBtn.querySelectorAll("span");
            if (spans.length > 1) spans[1].textContent = name.split(/\s+/)[0] || "Team";
          }
        } catch (_) {}
      }

      // ---------- Init ----------
      function initSettingsUI() {
        loadSettings();
        ensureMaintenanceBanner();
        applyTheme();
        applySiteChrome();
        applyLanguageAttr();
        applyMaintenanceUi();
        initSettingsFormFields();
      }

      function hydrateDispatchAndTabs() {
        renderIncidents();
        renderUnits();
        renderDispatchSelects();
        renderTasks();
      }

      function wireNavToTabs() {
        // From dropdown or sidebar links:
        qsa('[data-action="open-settings"]').forEach((a) => {
          a.addEventListener("click", (e) => {
            e.preventDefault();
            setActiveView("settings");
          });
        });
      }

      function initDispatchLog() {
        const log = $("etDispatchLog");
        const items = [
          "Unit \"Rescue Squad B\" currently working on Flood Warning.",
          "Team reminder: update incident statuses after each dispatch step."
        ];
        log.innerHTML = "";
        items.forEach((t) => {
          const li = document.createElement("li");
          li.innerHTML = `<strong>${escapeHtml(t)}</strong><div><time>${escapeHtml(nowHuman())}</time></div>`;
          log.appendChild(li);
        });
      }

      function boot() {
        loadState();
        if (!(state.incidents.length || state.units.length || state.tasks.length)) {
          seed();
          saveState();
        }
        injectEnterpriseShell();
        applyProfileChrome();
        // Activate the correct view when the page is loaded directly
        const initialView = document.body && document.body.dataset ? document.body.dataset.initialView : "";
        if (initialView) setActiveView(initialView);
        initSettingsUI();
        renderInitialNotifications();
        hydrateDispatchAndTabs();
        initDispatchLog();
        renderOpsChrome();

        // Unread badge is loaded from the API so the count remains accurate after refresh.

        bindSidebar();
        bindUserDropdown();
        bindTabs();
        bindIncidentsUI();
        bindDispatchUI();
        bindTasksUI();
        bindSettingsUI();
        bindModals();
        bindNotificationsUI();
        bindHeaderSearch();
        bindEnterpriseChrome();

        // Render dispatch-only controls
        // Incidents toolbar should react to view changes
        qsa(".et-tabs .et-tab").forEach(()=>{});

        wireNavToTabs();
        Promise.all([
          loadIncidentsFromApi(),
          loadPortalStateFromApi().then(function (synced) {
            if (!synced || !state.activityLog.length) {
              seedActivityIfEmpty();
            }
            renderOpsChrome();
          })
        ]);
        setInterval(function () {
          renderInitialNotifications();
          loadIncidentsFromApi();
        }, 15000);
      }

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
      } else {
        boot();
      }
    })();
  
