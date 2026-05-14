
const assistantBtn = document.getElementById("assistantBtn");
const assistantBox = document.getElementById("assistantBox");
const closeAssistant = document.getElementById("closeAssistant");
const messages = document.getElementById("assistantMessages");

assistantBtn.onclick = () => {
    assistantBox.style.display = "flex";
};

closeAssistant.onclick = () => {
    assistantBox.style.display = "none";
};

function addBotMessage(text) {
    const msg = document.createElement("div");
    msg.className = "bot-msg";
    msg.innerHTML = text;
    messages.appendChild(msg);
    messages.scrollTop = messages.scrollHeight;
}

function handleEmergency(type) {

    if (type === "fire") {
        addBotMessage("🔥 Call Fire Dept: <b>102</b><br>Evacuate immediately and avoid smoke.");
    }

    if (type === "medical") {
        addBotMessage("🚑 Call Ambulance: <b>101</b><br>Stay calm and provide first aid if possible.");
    }

    if (type === "flood") {
        addBotMessage("🌊 Move to higher ground.<br>Follow evacuation plans.");
    }

    if (type === "explosion") {
        addBotMessage("💥 Stay away from the area.<br>Call Police: <b>100</b>");
    }
}

function shareLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(position => {
            addBotMessage("📍 Your Location:<br>Lat: " 
                + position.coords.latitude.toFixed(4) +
                "<br>Lng: " 
                + position.coords.longitude.toFixed(4));
        });
    } else {
        addBotMessage("Location not supported on your device.");
    }
}

let viewers = 1284;
const viewerElement = document.getElementById("viewerCount");

setInterval(() => {
    let change = Math.floor(Math.random() * 5); // رقم صغير عشوائي
    let increase = Math.random() > 0.5;

    if (increase) {
        viewers += change;
    } else {
        viewers -= change;
    }

    if (viewers < 1200) viewers = 1200; // حد أدنى
    if (viewers > 1500) viewers = 1500; // حد أعلى

    viewerElement.textContent = viewers;
}, 3000);

function selectEmergency(type) {
    const box = document.getElementById("emergencyResult");

    if (type === "fire") {
        box.innerHTML = `
        🔥 <b>Fire Emergency</b><br><br>
        • Call Fire Dept: <b>102</b><br>
        • Stay low to avoid smoke<br>
        • Evacuate immediately
        `;
        document.body.style.background = "#fff5f5";
    }

    if (type === "medical") {
        box.innerHTML = `
        🚑 <b>Medical Emergency</b><br><br>
        • Call Ambulance: <b>101</b><br>
        • Check breathing<br>
        • Provide first aid
        `;
        document.body.style.background = "#f0f8ff";
    }

    if (type === "flood") {
        box.innerHTML = `
        🌊 <b>Flood Emergency</b><br><br>
        • Move to higher ground<br>
        • Avoid الكهرباء<br>
        • Follow evacuation plan
        `;
        document.body.style.background = "#eef7ff";
    }

    if (type === "explosion") {
        box.innerHTML = `
        💥 <b>Explosion</b><br><br>
        • Stay away immediately<br>
        • Call Police: <b>100</b><br>
        • Avoid debris
        `;
        document.body.style.background = "#fff3e6";
    }
}

const images = document.querySelectorAll(".three-images img");
const viewer = document.getElementById("imageViewer");
const viewerImg = document.getElementById("viewerImg");
const closeBtn = document.getElementById("closeViewer");

images.forEach(img => {
    img.addEventListener("click", () => {
        viewer.style.display = "flex";
        viewerImg.src = img.src;
    });
});

closeBtn.onclick = () => {
    viewer.style.display = "none";
};

viewer.onclick = (e) => {
    if (e.target === viewer) {
        viewer.style.display = "none";
    }
};