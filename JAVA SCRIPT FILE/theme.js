/**
 * Professional Dark/Light Mode Toggle
 * Crisis Management System
 */
(function () {
    "use strict";

    const STORAGE_KEY = "theme";
    const LIGHT = "light";
    const DARK = "dark";

    function getTheme() {
        try {
            return localStorage.getItem(STORAGE_KEY) || LIGHT;
        } catch (e) {
            return LIGHT;
        }
    }

    function setTheme(theme) {
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch (e) {}
        var root = document.documentElement;
        root.setAttribute("data-theme", theme);
        updateIcon(theme);
    }

    function updateIcon(theme) {
        var selector = "#themeToggle, #fabThemeToggle, .theme-toggle";
        document.querySelectorAll(selector).forEach(function (btn) {
            var icon = btn.querySelector("i");
            if (icon) icon.className = theme === DARK ? "fa-solid fa-sun" : "fa-solid fa-moon";
            btn.setAttribute("aria-label", theme === DARK ? "Switch to light mode" : "Switch to dark mode");
            btn.setAttribute("title", theme === DARK ? "Light mode" : "Dark mode");
        });
    }

    function toggleTheme() {
        var current = getTheme();
        var next = current === DARK ? LIGHT : DARK;
        setTheme(next);
    }

    function init() {
        var theme = getTheme();
        document.documentElement.setAttribute("data-theme", theme);
        updateIcon(theme);
        document.addEventListener("click", function (e) {
            var btn = e.target.closest("#themeToggle, #fabThemeToggle, .theme-toggle");
            if (btn) {
                e.preventDefault();
                toggleTheme();
            }
        });
    }

    if (document.readyState === "loading") {
        document.documentElement.setAttribute("data-theme", getTheme());
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
