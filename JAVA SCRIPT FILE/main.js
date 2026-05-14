
/* ===============================
   1️⃣ Scroll Reveal (Optimized)
================================ */

const revealElements = document.querySelectorAll("section");

const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add("active-section");
        }
    });
}, { threshold: 0.15 });

revealElements.forEach(section => {
    revealObserver.observe(section);
});


/* ===============================
   2️⃣ Sticky Navbar Shadow
================================ */

const header = document.querySelector("header");

window.addEventListener("scroll", () => {
    if (!header) return;
    header.classList.toggle("scrolled", window.scrollY > 50);
});


/* ===============================
   3️⃣ Smooth Scroll
================================ */

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute("href"));
        if (target) {
            target.scrollIntoView({ behavior: "smooth" });
        }
    });
});


/* ===============================
   4️⃣ Back To Top
================================ */

const backToTop = document.createElement("div");
backToTop.className = "back-to-top";
backToTop.innerHTML = "↑";
document.body.appendChild(backToTop);

window.addEventListener("scroll", () => {
    backToTop.style.opacity = window.scrollY > 400 ? "1" : "0";
    backToTop.style.pointerEvents = window.scrollY > 400 ? "auto" : "none";
});

backToTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
});


/* ===============================
   🌍 Live Emergency Map PRO+
================================ */

document.addEventListener("DOMContentLoaded", function () {

    const mapElement = document.getElementById("map");
    if (!mapElement) return;

    const map = L.map('map').setView([31.9522, 35.2332], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    const markers = L.layerGroup().addTo(map);

    /* ===============================
       Icons
    ================================ */

    const icons = {
        hospital: L.icon({
            iconUrl: "https://maps.google.com/mapfiles/ms/icons/green-dot.png",
            iconSize: [28, 28]
        }),
        shelter: L.icon({
            iconUrl: "https://maps.google.com/mapfiles/ms/icons/yellow-dot.png",
            iconSize: [28, 28]
        }),
        incident: L.icon({
            iconUrl: "https://maps.google.com/mapfiles/ms/icons/red-dot.png",
            iconSize: [28, 28]
        })
    };

    /* ===============================
       Map Data (API with fallback)
    ================================ */
    var hospitalsData = [
        { name: "City Hospital", lat: 31.955, lon: 35.225 },
        { name: "Central Medical Center", lat: 31.945, lon: 35.235 }
    ];
    var sheltersData = [
        { name: "Emergency Shelter", lat: 31.958, lon: 35.228 },
        { name: "Community Shelter", lat: 31.948, lon: 35.238 }
    ];
    var incidentsData = [
        { name: "Flood Warning - North District", lat: 31.960, lon: 35.230 },
        { name: "Electrical Fire - Market Area", lat: 31.950, lon: 35.240 }
    ];

    if (window.CrisisControlAPI && window.CrisisControlAPI.get) {
        window.CrisisControlAPI.get("map").then(function (res) {
            if (res.data) {
                if (res.data.hospitals && res.data.hospitals.length) hospitalsData = res.data.hospitals;
                if (res.data.shelters && res.data.shelters.length) sheltersData = res.data.shelters;
                if (res.data.incidents && res.data.incidents.length) incidentsData = res.data.incidents;
                loadMarkers("all");
            }
        }).catch(function () {});
    }

    /* ===============================
       Add Marker
    ================================ */

    function addMarker(item, type) {
        const marker = L.marker([item.lat, item.lon], { icon: icons[type] })
            .bindPopup(`<strong>${item.name}</strong><br>${type}`);
        markers.addLayer(marker);
    }

    /* ===============================
       Load Markers
    ================================ */

    function loadMarkers(type = "all") {

        markers.clearLayers();

        if (type === "all" || type === "hospital")
            hospitalsData.forEach(h => addMarker(h, "hospital"));

        if (type === "all" || type === "shelter")
            sheltersData.forEach(s => addMarker(s, "shelter"));

        if (type === "all" || type === "incident")
            incidentsData.forEach(i => addMarker(i, "incident"));

        updateDashboard();
    }

    /* ===============================
       Dashboard Logic
    ================================ */

    function animateNumber(element, value) {
        if (!element) return;

        let start = 0;
        const duration = 600;
        const increment = value / (duration / 16);

        function update() {
            start += increment;
            if (start < value) {
                element.innerText = Math.floor(start);
                requestAnimationFrame(update);
            } else {
                element.innerText = value;
            }
        }
        update();
    }

    function updateDashboard() {

        const incidentEl = document.getElementById("incidentCount");
        const hospitalEl = document.getElementById("hospitalCount");
        const shelterEl = document.getElementById("shelterCount");
        const teamEl = document.getElementById("teamCount");

        const incidentCount = incidentsData.length;
        const hospitalCount = hospitalsData.length;
        const shelterCount = sheltersData.length;

        // فريق لكل حادثين
        const teamCount = Math.ceil(incidentCount / 2);

        animateNumber(incidentEl, incidentCount);
        animateNumber(hospitalEl, hospitalCount);
        animateNumber(shelterEl, shelterCount);
        animateNumber(teamEl, teamCount);
    }

    /* ===============================
       Get Nearest Location
    ================================ */

    function getNearest(center, arr) {
        if (!arr.length) return null;

        let nearest = arr[0];
        let minDist = map.distance(center, L.latLng(arr[0].lat, arr[0].lon));

        arr.forEach(item => {
            const dist = map.distance(center, L.latLng(item.lat, item.lon));
            if (dist < minDist) {
                minDist = dist;
                nearest = item;
            }
        });

        return nearest;
    }

    /* ===============================
       Filters
    ================================ */

    const buttons = document.querySelectorAll(".map-filters button");

    buttons.forEach(button => {
        button.addEventListener("click", function () {

            buttons.forEach(btn => btn.classList.remove("active"));
            this.classList.add("active");

            const type = this.dataset.type;
            loadMarkers(type);
        });
    });

    /* ===============================
       Auto Incident Simulation
    ================================ */

    setInterval(() => {

        const newIncident = {
            name: ["Road Block","Gas Leak","Heavy Rain","Fire Alert"][Math.floor(Math.random() * 4)],
            lat: 31.945 + Math.random() * 0.02,
            lon: 35.225 + Math.random() * 0.02
        };

        incidentsData.push(newIncident);

        const activeFilter =
            document.querySelector(".map-filters button.active")?.dataset.type || "all";

        if (activeFilter === "all" || activeFilter === "incident") {
            addMarker(newIncident, "incident");
        }

        updateDashboard();

    }, 10000);

    /* ===============================
       Update on Map Move
    ================================ */

    map.on("moveend", () => {
        updateDashboard();
    });

    loadMarkers("all");




    

});

