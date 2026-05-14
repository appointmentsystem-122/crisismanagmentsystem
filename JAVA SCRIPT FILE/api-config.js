/**
 * CrisisControl – API base URL and helpers
 * Use same origin: if site is at /project/, API is at /project/api/
 */
(function () {
    "use strict";

    function unique(arr) {
        var out = [];
        arr.forEach(function (x) { if (x && out.indexOf(x) === -1) out.push(x); });
        return out;
    }

    function normalizeBaseCandidate(candidate) {
        if (!candidate) return null;
        var c = String(candidate).trim();
        if (!c) return null;
        c = c.replace(/\/+$/, "");
        var low = c.toLowerCase();
        if (low.indexOf(".html") !== -1) return null;
        if (!/^https?:\/\//i.test(c)) {
            try {
                c = new URL(c, window.location.href).pathname.replace(/\/+$/, "");
            } catch (e) {
                if (c.charAt(0) !== "/") c = "/" + c;
            }
        }
        return c;
    }

    function detectBases() {
        var candidates = [];
        var host = (typeof window !== "undefined" && window.location && window.location.hostname)
            ? window.location.hostname
            : "localhost";
        if (typeof window !== "undefined" && window.CRISIS_API_BASE) {
            candidates.push(window.CRISIS_API_BASE);
        }

        if (typeof window !== "undefined" && window.location && window.location.pathname) {
            var parts = window.location.pathname.split("/").filter(function (p) { return !!p; });
            if (parts.length > 0 && parts[0] !== "api") {
                // Prefer the API that belongs to the currently opened project folder.
                // This prevents logging in through another XAMPP copy such as /crisis-control/api
                // while the browser is opened on /crisis project managment-web-projet/.
                candidates.push("/" + parts[0] + "/api");
                candidates.push("http://" + host + "/" + parts[0] + "/api");
                candidates.push("http://localhost/" + parts[0] + "/api");
            }
            // Do not guess nested paths like /<project>/<subdir>/api because
            // admin pages live under subfolders (e.g. roles-pages-admin) and this
            // creates invalid URLs such as /roles-pages-admin/api.
        }

        // Fallback deployment target for renamed copies of the project on XAMPP.
        candidates.push("http://" + host + "/crisis-control/api");
        candidates.push("http://localhost/crisis-control/api");
        candidates.push("/crisis-control/api");
        return unique(candidates.map(normalizeBaseCandidate).filter(Boolean));
    }

    var baseCandidates = detectBases();
    var base = baseCandidates[0] || "api";
    var resolvedBase = null;

    function parseResponse(r) {
        return r.text().then(function (txt) {
            var data = null;
            try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
            if (!data) {
                if (!r.ok) throw new Error("HTTP " + r.status + " (non JSON response) @ " + r.url);
                return { success: true, data: null };
            }
            if (!r.ok) throw new Error(data.message || ("HTTP " + r.status));
            return data;
        });
    }

    function ensureWorkingBase(opts) {
        opts = opts || {};
        if (resolvedBase) {
            return Promise.resolve(resolvedBase);
        }
        var timeoutMs = Number(opts.timeoutMs || 12000);
        var idx = 0;
        function fetchWithTimeout(url, init) {
            return Promise.race([
                fetch(url, init),
                new Promise(function (_, reject) {
                    setTimeout(function () { reject(new Error("Request timeout")); }, timeoutMs);
                })
            ]);
        }
        function tryNextBase() {
            if (idx >= baseCandidates.length) {
                return Promise.reject(new Error("No reachable API base"));
            }
            var b = baseCandidates[idx++];
            var probeUrl = b + "/index.php?path=health";
            return fetchWithTimeout(probeUrl, {
                method: "GET",
                headers: { "Accept": "application/json" }
            }).then(function (r) {
                if (!r.ok) {
                    return tryNextBase();
                }
                return r.text().then(function (txt) {
                    var data = null;
                    try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
                    if (data && data.success) {
                        resolvedBase = b;
                        base = b;
                        window.API_BASE = b;
                        return b;
                    }
                    return tryNextBase();
                });
            }).catch(function () {
                return tryNextBase();
            });
        }
        return tryNextBase();
    }

    function requestWithFallback(method, path, body, opts) {
        opts = opts || {};
        var headers = { "Accept": "application/json" };
        if (method !== "GET") headers["Content-Type"] = "application/json";
        if (window.CrisisControlAPI && window.CrisisControlAPI.token) {
            headers["Authorization"] = "Bearer " + window.CrisisControlAPI.token;
        }
        var timeoutMs = Number(opts.timeoutMs || 12000);

        var idx = 0;
        var orderedBases = unique([resolvedBase].concat(baseCandidates).concat([base]).filter(Boolean));
        function buildApiUrl(b, rawPath) {
            var p = String(rawPath || "").replace(/^\//, "");
            var qidx = p.indexOf("?");
            var cleanPath = qidx >= 0 ? p.slice(0, qidx) : p;
            var query = qidx >= 0 ? p.slice(qidx + 1) : "";
            var url = b + "/index.php?path=" + encodeURIComponent(cleanPath);
            if (query) url += "&" + query;
            return url;
        }
        function fetchWithTimeout(url, init) {
            return Promise.race([
                fetch(url, init),
                new Promise(function (_, reject) {
                    setTimeout(function () { reject(new Error("Request timeout")); }, timeoutMs);
                })
            ]);
        }
        function tryNext() {
            var b = orderedBases[idx++] || base;
            base = b; // remember last working base
            window.API_BASE = base;
            var url = buildApiUrl(b, path);
            return fetchWithTimeout(url, {
                method: method,
                headers: headers,
                body: method === "GET" ? undefined : (typeof body === "string" ? body : JSON.stringify(body || {}))
            }).then(function (r) {
                if (opts.raw) return r;
                if ((r.status === 404 || r.status === 405) && idx < orderedBases.length) {
                    return tryNext();
                }
                return parseResponse(r);
            }).catch(function (err) {
                if (idx < orderedBases.length) return tryNext();
                throw err;
            });
        }
        return ensureWorkingBase(opts).then(function () {
            return tryNext();
        });
    }

    if (typeof window !== "undefined") {
        window.API_BASE = base;
        window.CrisisControlAPI = {
            get: function (path, opts) {
                return requestWithFallback("GET", path, null, opts || {});
            },
            post: function (path, body, opts) {
                return window.CrisisControlAPI._json("POST", path, body, opts);
            },
            patch: function (path, body, opts) {
                return window.CrisisControlAPI._json("PATCH", path, body, opts);
            },
            put: function (path, body, opts) {
                return window.CrisisControlAPI._json("PUT", path, body, opts);
            },
            delete: function (path, opts) {
                return requestWithFallback("DELETE", path, null, opts || {});
            },
            _json: function (method, path, body, opts) {
                return requestWithFallback(method, path, body, opts || {});
            },
            token: null
        };
        try {
            var t = localStorage.getItem("crisis_token");
            if (t) window.CrisisControlAPI.token = t;
        } catch (e) {}
    }
})();
