let disasterNews = [];
let currentIndex = 0;
let rotateInterval = null;


document.addEventListener("click", () => {
    const sound = document.getElementById("alertSound");
    if (sound) {
        sound.play().then(() => {
            sound.pause();
            sound.currentTime = 0;
        }).catch(() => {});
    }
}, { once: true });
document.addEventListener("DOMContentLoaded", () => {
    fetchPalestineNews();
    setInterval(fetchPalestineNews, 600000); 
});

async function fetchPalestineNews() {
    try {

        const rssUrl =
"https://news.google.com/rss/search?q=(earthquake+OR+flood+OR+fire+OR+explosion+OR+disaster)+AND+(Palestine+OR+Gaza+OR+West+Bank)&hl=en-US&gl=US&ceid=US:en";        const apiUrl =
        "https://api.rss2json.com/v1/api.json?rss_url=" +
        encodeURIComponent(rssUrl);

     
        const response = await fetch(apiUrl);
        const data = await response.json();

        if (!data.items || data.items.length === 0) {
            showError("⚠️ No disaster news available");
            return;
        }

        const keywords = [
            "explosion", "fire", "earthquake", "flood",
            "attack", "killed", "injured", "disaster", "emergency"
        ];

        disasterNews = data.items.filter(item => {
            const title = item.title.toLowerCase();
            return keywords.some(word => title.includes(word));
        });

        if (disasterNews.length === 0) {
            showError("⚠️ No disaster news available");
            return;
        }

        currentIndex = 0;
        updatePulseCard(disasterNews[currentIndex]);


        const alerts = disasterNews.map(item => "🚨 " + item.title);
        updateTicker(alerts);

        startRotation(); 

    } catch (error) {
        showError("❌ Failed to load disaster news");
    }
}

function startRotation() {

    if (rotateInterval) {
        clearInterval(rotateInterval);
    }

    rotateInterval = setInterval(() => {

        currentIndex++;
        if (currentIndex >= disasterNews.length) {
            currentIndex = 0;
        }

        updatePulseCard(disasterNews[currentIndex]);

    
        playAlertSound();

    }, 20000); // كل 20 ثانية
}


function playAlertSound() {
    const sound = document.getElementById("alertSound");

    if (!sound) {
        console.log("Audio element not found");
        return;
    }
   sound.volume = 0.1; 
    sound.pause();          
    sound.currentTime = 0;  

    const playPromise = sound.play();

    if (playPromise !== undefined) {
        playPromise
            .then(() => {
                console.log("Sound played");
            })
            .catch(err => {
                console.log("Playback blocked:", err);
            });
    }
}

function updateTicker(alerts) {
    const track = document.getElementById("tickerTrack");
    track.innerHTML = "";


    const duplicatedAlerts = [...alerts, ...alerts];

    duplicatedAlerts.forEach(text => {
        const item = document.createElement("div");
        item.className = "ticker-item";
        item.textContent = text;
        track.appendChild(item);
    });
}

function updatePulseCard(item) {
    const card = document.getElementById("pulseCard"); 
    const titleEl = document.getElementById("pulseTitle");
    const timeEl = document.getElementById("pulseTime");

    titleEl.textContent = item.title;

    const publishedDate = new Date(item.pubDate);
    const now = new Date();
    const minutesAgo = Math.floor((now - publishedDate) / 60000);

    if (minutesAgo < 60) {
        timeEl.textContent = `🕒 منذ ${minutesAgo} دقيقة`;
    } else {
        timeEl.textContent = `🕒 منذ ${Math.floor(minutesAgo / 60)} ساعة`;
    }

    
    card.classList.remove("pulse-animate");
    void card.offsetWidth; 
    card.classList.add("pulse-animate");
}

function showError(message) {
    const track = document.getElementById("tickerTrack");
    track.innerHTML = message;

    document.getElementById("pulseTitle").textContent = message;
    document.getElementById("pulseTime").textContent = "";
}






// ================= REPORT MODAL =================

const openBtn = document.getElementById("openReportBtn");
const modal = document.getElementById("reportModal");
const closeBtn = document.getElementById("closeReportModal");
const form = document.getElementById("reportForm");

function showReportMessage(message, type) {
    const prefix = type === "success" ? "✅ " : "❌ ";
    // Keep the existing UI simple, but never claim success unless the server confirms persistence.
    alert(prefix + message);
}

if (openBtn && modal) {
    openBtn.addEventListener("click", () => {
        modal.style.display = "flex";
    });
}

if (closeBtn && modal) {
    closeBtn.addEventListener("click", () => {
        modal.style.display = "none";
    });
}

if (modal) {
    window.addEventListener("click", (e) => {
        if (e.target === modal) {
            modal.style.display = "none";
        }
    });
}

// ================= FORM SUBMIT =================

if (form) {
    form.addEventListener("submit", function (e) {
        e.preventDefault();

        const titleEl = document.getElementById("reportTitle");
        const typeEl = document.getElementById("reportType");
        const descriptionEl = document.getElementById("reportDescription");
        const locationEl = document.getElementById("reportLocation");

        const title = titleEl ? titleEl.value.trim() : "";
        const type = typeEl ? typeEl.value : "other";
        const description = descriptionEl ? descriptionEl.value.trim() : "";
        const location = locationEl ? locationEl.value.trim() : "";

        if (!title) {
            showReportMessage("Report title is required.", "error");
            return;
        }

        const payload = {
            title: title,
            type: type,
            description: description,
            location: location
        };

        if (!window.CrisisControlAPI || !window.CrisisControlAPI.post) {
            showReportMessage("The API is not available. Please start Apache/MySQL and reload the page.", "error");
            return;
        }

        window.CrisisControlAPI.post("reports", payload)
            .then(function () {
                showReportMessage("Report submitted successfully and saved to the database.", "success");
                form.reset();
                if (modal) modal.style.display = "none";
            })
            .catch(function (err) {
                var msg = err && err.message ? err.message : "Report could not be submitted to the server.";
                showReportMessage(msg, "error");
            });
    });
}


document.addEventListener("DOMContentLoaded", function () {

    const cards = document.querySelectorAll(".testimonial-card");

    const sounds = [
        document.getElementById("ahmadSound"),
        document.getElementById("ahmadleena"),
        document.getElementById("omarSound"),
             document.getElementById("yaraSound")
        
    ];

    cards.forEach((card, index) => {

        card.addEventListener("click", function () {

            cards.forEach(c => c.classList.remove("active"));

          
            sounds.forEach(sound => {
                sound.pause();
                sound.currentTime = 0;
            });

      
            card.classList.add("active");

           
            if (sounds[index]) {
                sounds[index].play();

               
                sounds[index].onended = function () {
                    card.classList.remove("active");
                };
            }

        });

    });

});