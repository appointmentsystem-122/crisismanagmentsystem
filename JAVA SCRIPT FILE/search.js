/**
 * Professional Search - Enterprise-grade
 * Crisis Management System
 * Features: Autocomplete, Recent Searches, Keyboard Nav, Clear Button
 */
(function () {
    "use strict";

    const SEARCH_PAGE = "search.html";
    const RECENT_KEY = "search_recent";
    const RECENT_MAX = 5;
    const DEBOUNCE_MS = 200;

    const SEARCH_INDEX = [
        { title: "Emergency Numbers", url: "emergencynumber.html", keywords: "emergency, police, ambulance, fire, 100, 101, 102", category: "emergency", icon: "fa-phone" },
        { title: "Evacuation Plans", url: "evacuation-side.html", keywords: "evacuation, disaster, safety, route", category: "safety", icon: "fa-route" },
        { title: "Shelters", url: "shelters.html", keywords: "shelter, refuge, emergency shelter", category: "safety", icon: "fa-house" },
        { title: "Hospitals", url: "hospital.html", keywords: "hospital, medical, health, ambulance", category: "emergency", icon: "fa-hospital" },
        { title: "Breaking News", url: "Breakingnews.html", keywords: "news, breaking, alert, update", category: "news", icon: "fa-bolt" },
        { title: "News & Updates", url: "news.html", keywords: "news, updates, weather, flood", category: "news", icon: "fa-newspaper" },
        { title: "Resources", url: "resources.html", keywords: "resources, guides, help", category: "info", icon: "fa-book" },
        { title: "Contact Us", url: "contact-us.html", keywords: "contact, support, help", category: "info", icon: "fa-envelope" },
        { title: "Social Media", url: "socialmedia.html", keywords: "social, twitter, facebook", category: "info", icon: "fa-share-nodes" },
        { title: "Home", url: "index.html", keywords: "home, dashboard, map", category: "general", icon: "fa-home" }
    ];

    const POPULAR = ["emergency", "hospital", "shelter", "news", "evacuation", "contact"];

    function getRecent() {
        try {
            var raw = localStorage.getItem(RECENT_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    function saveRecent(query) {
        var q = (query || "").trim().toLowerCase();
        if (!q) return;
        var list = getRecent().filter(function (x) { return x !== q; });
        list.unshift(q);
        if (list.length > RECENT_MAX) list.length = RECENT_MAX;
        localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    }

    function findSuggestions(query) {
        var q = (query || "").trim().toLowerCase();
        if (!q) return [];
        return SEARCH_INDEX.filter(function (item) {
            var text = (item.title + " " + item.keywords).toLowerCase();
            return text.indexOf(q) !== -1;
        });
    }

    function navigateToSearch(query) {
        var q = (query || "").trim();
        if (!q) return;
        saveRecent(q);
        var lang = localStorage.getItem("lang") || "en";
        window.location.href = SEARCH_PAGE + "?q=" + encodeURIComponent(q) + "&lang=" + lang;
    }

    function debounce(fn, ms) {
        var t;
        return function () {
            var a = arguments;
            clearTimeout(t);
            t = setTimeout(function () { fn.apply(null, a); }, ms);
        };
    }

    function initForm(form) {
        var input = form.querySelector('input[type="text"]');
        var btn = form.querySelector('button[type="submit"]');
        if (!input || !btn) return;

        var wrapper = document.createElement("div");
        wrapper.className = "search-pro-wrapper";
        form.parentNode.insertBefore(wrapper, form);
        wrapper.appendChild(form);

        var clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "search-clear";
        clearBtn.setAttribute("aria-label", "Clear search");
        clearBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        clearBtn.style.display = "none";

        var inputWrap = document.createElement("div");
        inputWrap.className = "search-input-wrap";
        input.parentNode.insertBefore(inputWrap, input);
        inputWrap.appendChild(input);
        inputWrap.appendChild(clearBtn);

        var dropdown = document.createElement("div");
        dropdown.className = "search-autocomplete";
        dropdown.setAttribute("role", "listbox");
        dropdown.setAttribute("aria-hidden", "true");
        wrapper.appendChild(dropdown);

        var selectedIdx = -1;
        var items = [];

        function showClear() {
            clearBtn.style.display = input.value.trim() ? "flex" : "none";
        }

        function hideDropdown() {
            dropdown.classList.remove("is-visible");
            dropdown.setAttribute("aria-hidden", "true");
            dropdown.innerHTML = "";
            selectedIdx = -1;
            items = [];
        }

        function renderDropdown() {
            var q = input.value.trim();
            items = [];
            dropdown.innerHTML = "";

            var suggestions = findSuggestions(q);
            var recent = getRecent();

            if (q.length >= 1) {
                if (suggestions.length > 0) {
                    var section = document.createElement("div");
                    section.className = "search-dropdown-section";
                    section.innerHTML = '<div class="search-dropdown-label">Suggestions</div>';
                    suggestions.slice(0, 6).forEach(function (item) {
                        var a = document.createElement("a");
                        a.href = item.url;
                        a.className = "search-dropdown-item";
                        a.setAttribute("role", "option");
                        a.dataset.index = String(items.length);
                        a.innerHTML = '<i class="fa-solid ' + item.icon + '"></i><span>' + escapeHtml(item.title) + '</span>';
                        a.addEventListener("click", function (e) {
                            e.preventDefault();
                            saveRecent(q);
                            window.location.href = item.url;
                        });
                        section.appendChild(a);
                        items.push({ el: a, type: "suggestion", item: item });
                    });
                    dropdown.appendChild(section);
                }
            } else {
                if (recent.length > 0) {
                    var recSection = document.createElement("div");
                    recSection.className = "search-dropdown-section";
                    recSection.innerHTML = '<div class="search-dropdown-label">Recent Searches</div>';
                    recent.forEach(function (r) {
                        var a = document.createElement("a");
                        a.href = "#";
                        a.className = "search-dropdown-item search-dropdown-recent";
                        a.setAttribute("role", "option");
                        a.dataset.index = String(items.length);
                        a.innerHTML = '<i class="fa-solid fa-clock-rotate-left"></i><span>' + escapeHtml(r) + '</span>';
                        a.addEventListener("click", function (e) {
                            e.preventDefault();
                            input.value = r;
                            navigateToSearch(r);
                        });
                        recSection.appendChild(a);
                        items.push({ el: a, type: "recent", value: r });
                    });
                    dropdown.appendChild(recSection);
                }
                var popSection = document.createElement("div");
                popSection.className = "search-dropdown-section";
                popSection.innerHTML = '<div class="search-dropdown-label">Popular</div>';
                var tags = document.createElement("div");
                tags.className = "search-dropdown-tags";
                POPULAR.forEach(function (p) {
                    var tag = document.createElement("span");
                    tag.className = "search-dropdown-tag";
                    tag.textContent = p;
                    tag.addEventListener("click", function () {
                        input.value = p;
                        input.focus();
                        renderDropdown();
                    });
                    tags.appendChild(tag);
                });
                popSection.appendChild(tags);
                dropdown.appendChild(popSection);
            }

            if (dropdown.children.length > 0) {
                dropdown.classList.add("is-visible");
                dropdown.setAttribute("aria-hidden", "false");
            } else {
                hideDropdown();
            }
        }

        function escapeHtml(s) {
            var d = document.createElement("div");
            d.textContent = s;
            return d.innerHTML;
        }

        var renderDebounced = debounce(renderDropdown, DEBOUNCE_MS);

        input.addEventListener("input", function () {
            showClear();
            renderDebounced();
        });
        input.addEventListener("focus", function () {
            renderDropdown();
        });
        input.addEventListener("keydown", function (e) {
            if (e.key === "Escape") {
                hideDropdown();
                input.blur();
                return;
            }
            if (!dropdown.classList.contains("is-visible")) return;
            if (e.key === "ArrowDown") {
                e.preventDefault();
                selectedIdx = Math.min(selectedIdx + 1, items.length - 1);
                updateSelection();
                return;
            }
            if (e.key === "ArrowUp") {
                e.preventDefault();
                selectedIdx = Math.max(selectedIdx - 1, -1);
                updateSelection();
                return;
            }
            if (e.key === "Enter" && selectedIdx >= 0 && items[selectedIdx]) {
                e.preventDefault();
                var it = items[selectedIdx];
                if (it.type === "suggestion" && it.item) {
                    saveRecent(input.value.trim());
                    window.location.href = it.item.url;
                } else if (it.type === "recent") {
                    navigateToSearch(it.value);
                }
                return;
            }
        });

        function updateSelection() {
            items.forEach(function (it, i) {
                it.el.classList.toggle("is-selected", i === selectedIdx);
                if (i === selectedIdx) it.el.scrollIntoView({ block: "nearest" });
            });
        }

        clearBtn.addEventListener("click", function () {
            input.value = "";
            input.focus();
            showClear();
            hideDropdown();
        });

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            hideDropdown();
            navigateToSearch(input.value);
        });

        document.addEventListener("click", function (e) {
            if (!wrapper.contains(e.target)) hideDropdown();
        });

        showClear();
    }

    function init() {
        var forms = document.querySelectorAll("form.search");
        forms.forEach(initForm);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
