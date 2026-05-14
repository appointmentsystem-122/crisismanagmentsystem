(function () {
    function esc(v) {
        return String(v == null ? "" : v)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function ensureUserUiKit() {
        if (window.CrisisUserUI) return window.CrisisUserUI;

        function buildOverlay(kind, options) {
            const opts = options || {};
            const overlay = document.createElement("div");
            overlay.className = "cc-dialog-overlay";
            overlay.innerHTML = "<div class=\"cc-dialog cc-dialog-" + kind + "\" role=\"dialog\" aria-modal=\"true\">" +
                "<div class=\"cc-dialog-icon\"><i class=\"fa-solid " + esc(opts.icon || "fa-circle-info") + "\"></i></div>" +
                "<div class=\"cc-dialog-content\"><h3>" + esc(opts.title || "Notification") + "</h3><p>" + esc(opts.message || "") + "</p></div>" +
                "<div class=\"cc-dialog-actions\"></div></div>";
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
                const ok = document.createElement("button");
                ok.type = "button";
                ok.className = "btn btn-primary";
                ok.textContent = opts.okText || "OK";
                overlay.querySelector(".cc-dialog-actions").appendChild(ok);
                ok.focus();
                ok.addEventListener("click", function () { closeOverlay(overlay); resolve(true); });
            });
        }

        function confirmBox(options) {
            return new Promise(function (resolve) {
                const opts = options || {};
                const overlay = buildOverlay("danger", Object.assign({ icon: "fa-triangle-exclamation" }, opts));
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

    function showReports() {
        const table = document.getElementById("reportsTable");
        if (!table || !window.CrisisControlAPI) return;
        window.CrisisControlAPI.get("reports/mine?limit=200").then(function (res) {
            const reports = (res && res.data) ? res.data : [];
            if (!reports.length) {
                table.innerHTML = "<tr><td colspan='5'>No reports yet</td></tr>";
                return;
            }
            table.innerHTML = reports.map(function (r) {
                const typeName = r.type_name || r.type_code || "-";
                const location = r.location_text || "-";
                const severity = r.priority || "-";
                const date = String(r.created_at || "").replace("T", " ").slice(0, 16);
                return "<tr>" +
                    "<td>" + esc(typeName) + "</td>" +
                    "<td>" + esc(location) + "</td>" +
                    "<td>" + esc(severity) + "</td>" +
                    "<td>" + esc(date) + "</td>" +
                    "<td><span>" + esc(r.status || "pending") + "</span></td>" +
                    "</tr>";
            }).join("");
        }).catch(function () {
            table.innerHTML = "<tr><td colspan='5'>Failed to load reports</td></tr>";
        });
    }

    function setupReportForm() {
        const form = document.getElementById("reportForm");
        if (!form || !window.CrisisControlAPI) return;
        const ui = ensureUserUiKit();
        form.addEventListener("submit", function (e) {
            e.preventDefault();
            const type = document.getElementById("type");
            const location = document.getElementById("location");
            const description = document.getElementById("description");
            const severity = document.getElementById("severity");
            const submit = form.querySelector("button[type='submit']");
            const payload = {
                title: (type && type.value ? type.value : "Incident report") + " - " + new Date().toISOString().slice(0, 10),
                type: type ? type.value : "other",
                location: location ? location.value : "",
                description: (description ? description.value : "") + " | Severity: " + (severity ? severity.value : "medium")
            };
            if (submit) {
                submit.disabled = true;
                submit.dataset.originalText = submit.textContent;
                submit.textContent = "Submitting...";
            }
            window.CrisisControlAPI.post("reports", payload).then(function () {
                return ui.alert({
                    title: "Report submitted",
                    message: "Your disaster report was saved successfully and sent to the response team.",
                    icon: "fa-circle-check",
                    variant: "success",
                    okText: "Go to dashboard"
                });
            }).then(function () {
                window.location.href = "user.html";
            }).catch(function (err) {
                ui.alert({
                    title: "Could not submit report",
                    message: err && err.message ? err.message : "Please check your connection and try again.",
                    icon: "fa-circle-exclamation",
                    variant: "danger",
                    okText: "OK"
                });
            }).finally(function () {
                if (submit) {
                    submit.disabled = false;
                    submit.textContent = submit.dataset.originalText || "Submit Report";
                }
            });
        });
    }

    document.addEventListener("DOMContentLoaded", function () {
        ensureUserUiKit();
        showReports();
        setupReportForm();
    });
}());
