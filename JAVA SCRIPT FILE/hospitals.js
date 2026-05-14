//hospital – data from API with fallback

const hospitalsFallback = [
    { name: "An-Najah National University Hospital", phone: "+970 9 233 1471", lat: 32.239261, lng: 35.245666, status: "available", city: "Nablus" },
    { name: "Rafidia Hospital", phone: "+970 9 239 0390", lat: 32.2253, lng: 35.2414, status: "busy", city: "Nablus" },
    { name: "National Hospital", phone: "+970 9 238 3599", lat: 32.2274, lng: 35.2621, status: "available", city: "Nablus" },
    { name: "Arab Specialized Hospital", phone: "+970 9 235 3000", lat: 32.2270, lng: 35.2395, status: "available", city: "Nablus" },
    { name: "Arab Evangelical Hospital", phone: "+970 9 238 3818", lat: 32.2272, lng: 35.2591, status: "busy", city: "Nablus" },
    { name: "Martyrs Medical Complex", phone: "+970 9 232 1589", lat: 32.2272, lng: 35.2231, status: "busy", city: "Nablus" },
    { name: "Nablus Specialty Hospital", phone: "+970 9 234 1501", lat: 32.2285, lng: 35.2443, status: "available", city: "Nablus" },
    { name: "Palestine Medical Complex", phone: "+970 2 298 2222", lat: 31.8994, lng: 35.2081, status: "available", city: "Ramallah" },
    { name: "Istishari Arab Hospital", phone: "+970 2 294 4444", lat: 31.9337, lng: 35.1634, status: "available", city: "Ramallah" },
    { name: "Princess Alia Governmental Hospital", phone: "+970 2 222 8127", lat: 31.5304, lng: 35.0999, status: "busy", city: "Hebron" },
    { name: "Al-Ahli Hospital", phone: "+970 2 222 9247", lat: 31.5565, lng: 35.0830, status: "available", city: "Hebron" },
    { name: "Makassed Hospital", phone: "+972 2 627 0222", lat: 31.7809, lng: 35.2459, status: "available", city: "Jerusalem" },
    { name: "Augusta Victoria Hospital (Al-Muttala)", phone: "+972 2 627 9911", lat: 31.7867, lng: 35.2492, status: "available", city: "Jerusalem" },
    { name: "Beit Jala Governmental Hospital", phone: "+970 2 274 1161", lat: 31.7111, lng: 35.1975, status: "available", city: "Bethlehem" },
    { name: "Thabet Thabet Hospital", phone: "+970 9 267 1021", lat: 32.3162, lng: 35.0288, status: "busy", city: "Tulkarm" },
    { name: "Jenin Governmental Hospital", phone: "+970 4 250 1021", lat: 32.4646, lng: 35.2938, status: "busy", city: "Jenin" }
];

let hospitals = hospitalsFallback.slice();

const citySelect = document.getElementById("citySelect");
const listContainer = document.getElementById("hospitalList");

function setCitiesFromHospitals() {
    var cities = [...new Set(hospitals.map(function (h) { return h.city; }))];
    if (citySelect) {
        citySelect.innerHTML = "";
        var allOpt = document.createElement("option");
        allOpt.value = "all";
        allOpt.textContent = "All Cities";
        citySelect.appendChild(allOpt);
        cities.forEach(function (city) {
            var option = document.createElement("option");
            option.value = city;
            option.textContent = city;
            citySelect.appendChild(option);
        });
    }
}

function renderHospitals(filter = "all") {
    listContainer.innerHTML = "";

    const filtered = filter === "all"
        ? hospitals
        : hospitals.filter(h => h.status === filter);

    filtered.forEach(h => {
        listContainer.innerHTML += `
            <div class="hospital-card">
                <h3>${h.name}</h3>
                <p>📞 ${h.phone}</p>
                <p class="status ${h.status}">
                    ${h.status === "available" ? "🟢 Available" : "🔴 Busy"}
                </p>
                <a href="tel:${h.phone}" class="call-btn">Call Now</a>
            </div>
        `;
    });
}

function addCallButtonBehavior() {
    document.querySelectorAll(".call-btn").forEach(btn => {
        btn.addEventListener("click", e => {
            e.preventDefault();
            const card = btn.closest(".hospital-card");
            const status = card.querySelector(".status").classList.contains("available") ? "available" : "busy";
            const phone = btn.getAttribute("href").replace("tel:", "");

            if(status === "available") {
                window.location.href = `tel:${phone}`;
            } else {
                alert("The hospital is currently busy, please try calling again later.");
            }
        });
    });
}

setCitiesFromHospitals();
renderHospitals();
addCallButtonBehavior();

if (window.CrisisControlAPI && window.CrisisControlAPI.get) {
    window.CrisisControlAPI.get("hospitals").then(function (res) {
        if (res.data && Array.isArray(res.data) && res.data.length) {
            hospitals = res.data;
            setCitiesFromHospitals();
            renderHospitals();
            addCallButtonBehavior();
            if (typeof filterMapMarkers === "function") filterMapMarkers("all");
            if (typeof buildHospitalMarkers === "function") buildHospitalMarkers();
        }
    }).catch(function () {});
}

document.querySelectorAll(".hospital-filters button").forEach(btn => {
    btn.addEventListener("click", () => {
        const filter = btn.dataset.filter;

        renderHospitals(filter);
        addCallButtonBehavior(); 

        document.querySelectorAll(".hospital-filters button")
            .forEach(b => b.classList.remove("active"));
        btn.classList.add("active");

        if (typeof filterMapMarkers === "function") {
            filterMapMarkers(filter);
        }
    });
});

// // ---------------------- خريطة Leaflet ----------------------
if (document.getElementById("hospitalMap")) {

const hospitalMap = L.map('hospitalMap').setView([31.947, 35.227], 8); 

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    })
    .addTo(hospitalMap);


let userMarker = null;



 if (navigator.geolocation) {

        navigator.geolocation.getCurrentPosition(position => {

            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;

            const userIcon = L.icon({
                iconUrl: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png",
                iconSize: [32, 32]
            });

           
userMarker = L.marker([userLat, userLng], { icon: userIcon })
                .bindPopup("📍 Your Location")
                .addTo(hospitalMap)
                .openPopup();
                userMarker.addTo(hospitalMap);


hospitalMap.setView([userLat, userLng], 13);

            hospitals.forEach(h => {
                const distance = hospitalMap.distance(
                    [userLat, userLng],
                    [h.lat, h.lng]
                );

                h.distance = (distance / 1000).toFixed(2);
            });

            renderHospitals();

const group = new L.featureGroup(allMarkers);
group.addLayer(userMarker);
hospitalMap.fitBounds(group.getBounds(), { padding: [50, 50] });


hospitalMap.fitBounds(group.getBounds(), { padding: [50, 50] });




            
        hospitalMap.fitBounds(group.getBounds(), { padding: [50, 50] });

        });
    }




    const markersCluster = L.markerClusterGroup();
    let allMarkers = [];

    function buildHospitalMarkers() {
        markersCluster.clearLayers();
        allMarkers = [];
        hospitals.forEach(function (h) {
            var icon = L.icon({
                iconUrl: h.status === "available"
                    ? "https://maps.google.com/mapfiles/ms/icons/green-dot.png"
                    : "https://maps.google.com/mapfiles/ms/icons/red-dot.png",
                iconSize: [32, 32]
            });
            var marker = L.marker([h.lat, h.lng], { icon: icon })
                .bindPopup("<b>" + h.name + "</b><br>📞 " + h.phone + "<br>Status: " + (h.status === "available" ? "🟢 Available" : "🔴 Busy"));
            marker.hospitalStatus = h.status;
            allMarkers.push(marker);
            markersCluster.addLayer(marker);
        });
        try { hospitalMap.fitBounds(markersCluster.getBounds()); } catch (e) {}
    }

    buildHospitalMarkers();
    window.buildHospitalMarkers = buildHospitalMarkers;
    hospitalMap.addLayer(markersCluster);





    

hospitalMap.fitBounds(markersCluster.getBounds());


    function filterMapMarkers(filter = "all") {

        markersCluster.clearLayers();

        allMarkers.forEach(marker => {
            if (filter === "all" || marker.hospitalStatus === filter) {
                markersCluster.addLayer(marker);
            }
            
        });
    }

  


   function filterByCity() {

    const selectedCity = document.getElementById("citySelect").value;

    markersCluster.clearLayers();
    listContainer.innerHTML = "";

    const filteredHospitals = selectedCity === "all"
        ? hospitals
        : hospitals.filter(h => h.city === selectedCity);

    let newMarkers = [];

    filteredHospitals.forEach(h => {

        listContainer.innerHTML += `
            <div class="hospital-card">
                <h3>${h.name}</h3>
                <p>📞 ${h.phone}</p>
                <p class="status ${h.status}">
                    ${h.status === "available" ? "🟢 Available" : "🔴 Busy"}
                </p>
                <a href="tel:${h.phone}" class="call-btn">Call Now</a>
            </div>
        `;

        const icon = L.icon({
            iconUrl: h.status === "available"
                ? "https://maps.google.com/mapfiles/ms/icons/green-dot.png"
                : "https://maps.google.com/mapfiles/ms/icons/red-dot.png",
            iconSize: [32, 32]
        });

        const marker = L.marker([h.lat, h.lng], { icon })
            .bindPopup(`<b>${h.name}</b><br>📞 ${h.phone}`);

        newMarkers.push(marker);
        markersCluster.addLayer(marker);
    });

    if (newMarkers.length > 0) {

        const group = new L.featureGroup(newMarkers);

        if (userMarker) {
            group.addLayer(userMarker);
        }

        hospitalMap.fitBounds(group.getBounds(), { padding: [70, 70] });
    }

    addCallButtonBehavior();
}


}


var swiper = new Swiper(".socialSwiper", {
    loop: true,
    autoplay: {
        delay: 5000,
        disableOnInteraction: false,
    },
    pagination: {
        el: ".swiper-pagination",
        clickable: true,
    },
    navigation: {
        nextEl: ".swiper-button-next",
        prevEl: ".swiper-button-prev",
    },
});








