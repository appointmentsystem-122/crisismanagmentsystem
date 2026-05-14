
function shareLocation() {
    const result = document.getElementById("locationResult");

    if (!navigator.geolocation) {
        result.innerHTML = "Geolocation is not supported by your browser.";
        return;
    }

    result.innerHTML = "Getting your location...";

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;

            const locationText = `Latitude: ${latitude}, Longitude: ${longitude}`;

          
            navigator.clipboard.writeText(locationText);

            result.innerHTML = "✅ Location copied to clipboard!";
        },
        () => {
            result.innerHTML = "❌ Unable to retrieve your location.";
        }
    );
}



function toggleHelpOptions() {
    const box = document.getElementById("helpOptions");
    box.style.display = box.style.display === "block" ? "none" : "block";
}

function suggestService(type) {
    const result = document.getElementById("suggestionResult");

    if (type === "medical") {
        result.innerHTML = "🚑 Call Ambulance: 101";
    } 
    else if (type === "fire") {
        result.innerHTML = "🔥 Call Fire Department: 102";
    } 
    else if (type === "crime") {
        result.innerHTML = "🚓 Call Police: 100";
    }
}
