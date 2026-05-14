/**
 * Professional i18n - Language Switching (EN/AR)
 * Crisis Management System
 */
(function () {
    "use strict";

    const STORAGE_KEY = "lang";
    const defaultLang = "en";

    const translations = {
        en: {
            welcome: "Welcome, your safety is our priority.",
            searchPlaceholder: "Search emergency, hospitals, shelters, news...",
            searchBtn: "Search",
            loginBtn: "Login / sign up",
            navHome: "Home",
            navResources: "Resources",
            navNews: "News",
            navContact: "Contact",
            quickContact: "Quick Contact",
            emergencyNumber: "Emergency Number",
            evacuationPlans: "Evacuation Plans",
            shelters: "Shelters",
            hospitals: "Hospitals",
            breakingNews: "Breaking News",
            socialMedia: "Social Media Links",
            themeLabel: "Theme"
        },
        ar: {
            welcome: "مرحباً، سلامتك أولويتنا.",
            searchPlaceholder: "ابحث عن الطوارئ، المستشفيات، المأوى، الأخبار...",
            searchBtn: "بحث",
            loginBtn: "تسجيل الدخول",
            navHome: "الرئيسية",
            navResources: "الموارد",
            navNews: "الأخبار",
            navContact: "تواصل",
            quickContact: "اتصال سريع",
            emergencyNumber: "رقم الطوارئ",
            evacuationPlans: "خطط الإخلاء",
            shelters: "المأوى",
            hospitals: "المستشفيات",
            breakingNews: "أخبار عاجلة",
            socialMedia: "روابط التواصل",
            themeLabel: "المظهر"
        }
    };

    function getLang() {
        return localStorage.getItem(STORAGE_KEY) || defaultLang;
    }

    function setLang(lang) {
        localStorage.setItem(STORAGE_KEY, lang);
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
        applyTranslations(lang);
    }

    function applyTranslations(lang) {
        const t = translations[lang] || translations.en;
        const map = {
            "[data-i18n='welcome']": t.welcome,
            "[data-i18n='searchPlaceholder']": t.searchPlaceholder,
            "[data-i18n='searchBtn']": t.searchBtn,
            "[data-i18n='loginBtn']": t.loginBtn,
            "[data-i18n='navHome']": t.navHome,
            "[data-i18n='navResources']": t.navResources,
            "[data-i18n='navNews']": t.navNews,
            "[data-i18n='navContact']": t.navContact,
            "[data-i18n='quickContact']": t.quickContact,
            "[data-i18n='emergencyNumber']": t.emergencyNumber,
            "[data-i18n='evacuationPlans']": t.evacuationPlans,
            "[data-i18n='shelters']": t.shelters,
            "[data-i18n='hospitals']": t.hospitals,
            "[data-i18n='breakingNews']": t.breakingNews,
            "[data-i18n='socialMedia']": t.socialMedia,
            "[data-i18n='themeLabel']": t.themeLabel
        };

        Object.keys(map).forEach(function (sel) {
            document.querySelectorAll(sel).forEach(function (el) {
                if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
                    el.placeholder = map[sel];
                } else {
                    el.textContent = map[sel];
                }
            });
        });

        document.querySelectorAll("#langSelect, #fabLangSelect").forEach(function (el) {
            el.value = lang;
        });
    }

    function init() {
        var selects = document.querySelectorAll("#langSelect, #fabLangSelect");
        if (selects.length) {
            document.documentElement.dir = getLang() === "ar" ? "rtl" : "ltr";
            applyTranslations(getLang());
            selects.forEach(function (el) {
                el.value = getLang();
                el.addEventListener("change", function () {
                    setLang(this.value);
                });
            });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    window.setLang = setLang;
    window.getLang = getLang;
})();
