/* =====================================================
   🏠 SHELTERS PAGE – PROFESSIONAL & SAFE VERSION
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    /* ===============================
       Page Guard (IMPORTANT)
    ================================ */
    const mapContainer = document.getElementById("shelterMap");
    if (!mapContainer) return; // 🔥 يمنع أي خطأ بصفحات ثانية

    /* ===============================
       Prevent Map Re-Initialization
    ================================ */
    if (mapContainer._leaflet_id) {
        return;
    }

    /* ===============================
       MAP INIT
    ================================ */
    const map = L.map("shelterMap").setView([31.95, 35.23], 13);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);

    const markers = L.layerGroup().addTo(map);

    /* ===============================
       DATA (API with fallback)
    ================================ */
    var sheltersFallback = [
        { name: "Central School Shelter", lat: 31.952, lon: 35.231, status: "open", medical: true, distance: 1.2 },
        { name: "Mall Underground Shelter", lat: 31.947, lon: 35.227, status: "full", medical: false, distance: 0.8 },
        { name: "City Stadium Shelter", lat: 31.956, lon: 35.235, status: "open", medical: true, distance: 2.0 },
        { name: "Community Center Shelter", lat: 31.949, lon: 35.238, status: "open", medical: false, distance: 1.5 }
    ];
    var shelters = sheltersFallback.slice();

    /* ===============================
       DOM ELEMENTS
    ================================ */
    const grid = document.getElementById("sheltersGrid");
    const alertBox = document.getElementById("alertBox");

    /* ===============================
       RENDER SHELTERS
    ================================ */
    function renderShelters(filter = "all") {

        grid.innerHTML = "";
        markers.clearLayers();

        const filtered = shelters.filter(shelter => {
            if (filter === "open") return shelter.status === "open";
            if (filter === "full") return shelter.status === "full";
            if (filter === "medical") return shelter.medical;
            return true;
        });

        filtered.forEach(shelter => {

            /* MAP MARKER */
            L.marker([shelter.lat, shelter.lon])
                .bindPopup(`
                    <strong>${shelter.name}</strong><br>
                    Status: ${shelter.status.toUpperCase()}<br>
                    Medical: ${shelter.medical ? "Yes" : "No"}
                `)
                .addTo(markers);

            /* CARD */
            grid.innerHTML += `
                <div class="shelter-card ${shelter.status}">
                    <h3>${shelter.name}</h3>

                    <div class="status ${shelter.status}">
                        ${shelter.status.toUpperCase()}
                    </div>

                    <p>🏥 Medical Support: <strong>${shelter.medical ? "Available" : "Not Available"}</strong></p>
                    <p>📏 Distance: <strong>${shelter.distance} km</strong></p>

                    <button class="navigate-btn"
                        data-lat="${shelter.lat}"
                        data-lon="${shelter.lon}">
                        📍 Navigate
                    </button>
                </div>
            `;
        });

        /* ALERT MESSAGE */
        alertBox.textContent = filtered.some(s => s.status === "open")
            ? "🛡️ Safe shelters available near you"
            : "⚠️ No open shelters nearby";
    }

    /* ===============================
       NAVIGATION HANDLER
    ================================ */
    grid.addEventListener("click", e => {
        if (!e.target.classList.contains("navigate-btn")) return;

        const lat = e.target.dataset.lat;
        const lon = e.target.dataset.lon;

        map.flyTo([lat, lon], 15, { duration: 1.2 });
    });

    /* ===============================
       FILTER BUTTONS
    ================================ */
    document.querySelectorAll(".shelter-filters button").forEach(btn => {
        btn.addEventListener("click", () => {

            document
                .querySelectorAll(".shelter-filters button")
                .forEach(b => b.classList.remove("active"));

            btn.classList.add("active");
            renderShelters(btn.dataset.filter);
        });
    });

    /* ===============================
       NEAREST SHELTER
    ================================ */
    document.getElementById("nearestShelter")?.addEventListener("click", () => {
        const nearest = shelters.reduce((a, b) =>
            a.distance < b.distance ? a : b
        );
        map.flyTo([nearest.lat, nearest.lon], 15);
    });

    /* ===============================
       DOWNLOAD (SIMULATION)
    ================================ */
    document.getElementById("downloadShelters")?.addEventListener("click", () => {
        alert("📄 Shelter list downloaded (simulation)");
    });

    /* ===============================
       LIVE STATUS UPDATE (SIMULATION)
    ================================ */
    setInterval(() => {
        const random = shelters[Math.floor(Math.random() * shelters.length)];
        random.status = Math.random() > 0.5 ? "open" : "full";

        const activeFilter =
            document.querySelector(".shelter-filters .active")?.dataset.filter || "all";

        renderShelters(activeFilter);
    }, 12000);

    /* ===============================
       LOAD FROM API
    ================================ */
    if (window.CrisisControlAPI && window.CrisisControlAPI.get) {
        window.CrisisControlAPI.get("shelters").then(function (res) {
            if (res.data && Array.isArray(res.data) && res.data.length) {
                shelters = res.data;
                renderShelters(document.querySelector(".shelter-filters .active") ? document.querySelector(".shelter-filters .active").dataset.filter : "all");
            }
        }).catch(function () {});
    }

    /* ===============================
       INITIAL LOAD
    ================================ */
    renderShelters("all");

});