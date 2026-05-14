let shelters = [];

const modal = document.getElementById("shelterModal");
const closeModal = document.getElementById("closeModal");

const modalName = document.getElementById("modalName");
const modalLocation = document.getElementById("modalLocation");
const modalCapacity = document.getElementById("modalCapacity");
const modalStatus = document.getElementById("modalStatus");
const modalNavigate = document.getElementById("modalNavigate");

let userLocation = null;

// ================== ELEMENTS ==================
const container = document.getElementById("sheltersContainer");
const searchInput = document.getElementById("searchShelter");
const filterSelect = document.getElementById("filterCapacity");

// ================== INIT ==================
document.addEventListener("DOMContentLoaded", () => {
    getUserLocation();
    loadShelters();
    initEvents();
});

function apiGet(path) {
    if (window.CrisisControlAPI && typeof window.CrisisControlAPI.get === "function") {
        return window.CrisisControlAPI.get(path);
    }
    return Promise.reject(new Error("API not available"));
}

function loadShelters() {
    apiGet("shelters")
        .then((res) => {
            const data = Array.isArray(res && res.data) ? res.data : [];
            shelters = data.map((row) => {
                const max = Number(row.capacity || 0);
                const occ = Number(row.current_occupancy || 0);
                return {
                    id: row.id,
                    name: row.name || row.name_en || "Shelter",
                    location: row.city || "N/A",
                    capacity: Math.max(0, max - occ),
                    max: max,
                    lat: Number(row.lat || 0),
                    lon: Number(row.lon || row.lng || 0),
                    status: row.status || "available"
                };
            });
            applyFilters();
        })
        .catch((err) => {
            console.error("Shelters API failed:", err);
            shelters = [];
            renderShelters(shelters);
        });
}

// ================== GEOLOCATION ==================
function getUserLocation() {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            userLocation = {
                lat: pos.coords.latitude,
                lon: pos.coords.longitude
            };
            renderShelters(shelters);
        },
        () => {
            console.warn("Location access denied");
        }
    );
}

// ================== DISTANCE ==================
function getDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

// ================== STATUS ==================
function getStatus(s) {
    if (s.status && s.status !== "unknown") return String(s.status);
    const percent = s.max > 0 ? ((s.capacity / s.max) * 100) : 0;
    if (percent <= 0) return "full";
    if (percent < 30) return "low";
    return "available";
}

// ================== RENDER ==================
const template = document.getElementById("shelterTemplate");

function renderShelters(data) {
    if (!container) return;

    container.innerHTML = "";

    if (data.length === 0) {
        container.innerHTML = `
            <div class="empty-state-box">
                <h3>🚫 No shelters found</h3>
            </div>
        `;
        return;
    }

    data.forEach(s => {
        const clone = template.content.cloneNode(true);

        const percent = (s.capacity / s.max) * 100;
        const status = getStatus(s);

        // الاسم
        clone.querySelector(".name").textContent = s.name;

        // الموقع
        clone.querySelector(".shelter-meta").textContent = "📍 " + s.location;

        // السعة
        clone.querySelector(".capacity").textContent = `${s.capacity} / ${s.max}`;

        // الحالة
        const statusEl = clone.querySelector(".shelter-status");
        statusEl.textContent = status;
        statusEl.classList.add(status);

        // البروجريس
        clone.querySelector(".progress").style.width = percent + "%";

        // المسافة
        let distanceText = "Unknown";
        if (userLocation && s.lat && s.lon) {
            const d = getDistance(userLocation.lat, userLocation.lon, s.lat, s.lon);
            distanceText = d.toFixed(1) + " km";
        }
        clone.querySelector(".distance").textContent = "📏 " + distanceText;

        // الأزرار
        clone.querySelector(".view-btn").onclick = () => viewShelter(s.name);
        clone.querySelector(".nav-btn").onclick = () => navigateShelter(s.location);

        container.appendChild(clone);
    });
}

// ================== FILTER ==================
function applyFilters() {
    let value = searchInput.value.toLowerCase();
    let cap = filterSelect.value;

    let filtered = shelters.filter(s => {
        let matchSearch =
            s.name.toLowerCase().includes(value) ||
            s.location.toLowerCase().includes(value);

        let matchCap = true;

        if (cap === "small") matchCap = s.max < 50;
        if (cap === "medium") matchCap = s.max >= 50 && s.max <= 100;
        if (cap === "large") matchCap = s.max > 100;

        return matchSearch && matchCap;
    });

    renderShelters(filtered);
}

// ================== EVENTS ==================
function initEvents() {
    if (searchInput) {
        searchInput.addEventListener("input", applyFilters);
    }

    if (filterSelect) {
        filterSelect.addEventListener("change", applyFilters);
    }
}

// ================== ACTIONS ==================
function viewShelter(name) {
    const s = shelters.find(sh => sh.name === name);
    if (!s) return;

    const status = getStatus(s);

    modalName.textContent = s.name;
    modalLocation.textContent = "📍 " + s.location;
    modalCapacity.textContent = `Capacity: ${s.capacity} / ${s.max}`;
    modalStatus.textContent = "Status: " + status;

    modalNavigate.onclick = () => navigateShelter(s.location);

    modal.classList.add("show");
}
// زر الإغلاق
document.addEventListener("DOMContentLoaded", () => {
    const modal = document.getElementById("shelterModal");
    const closeModal = document.getElementById("closeModal");
    if (closeModal && modal) {
        closeModal.onclick = () => modal.classList.remove("show");
    }
});

window.addEventListener("click", (e) => {
    if (e.target === modal) {
        modal.classList.remove("show");
    }
});

function navigateShelter(location) {
    const url = `https://www.google.com/maps/search/?api=1&query=${location}`;
    window.open(url, "_blank");
}

// ================== DOWNLOAD ==================
function downloadShelters() {
    let content = "Available Shelters\n\n";

    shelters.forEach((s, i) => {
        content += `${i + 1}. ${s.name}\n`;
        content += `Location: ${s.location}\n`;
        content += `Capacity: ${s.capacity}/${s.max}\n\n`;
    });

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "shelters.txt";
    a.click();

    
    URL.revokeObjectURL(url);
}





