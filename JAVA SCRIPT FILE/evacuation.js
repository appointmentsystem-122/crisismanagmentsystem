/* ===============================
   DATA
================================ */

const plans = {
    fire:{
        time:180,
        steps:[
            "Stay low and avoid smoke",
            "Turn off gas if safe",
            "Exit using emergency stairs",
            "Move to open area"
        ]
    },
    flood:{
        time:300,
        steps:[
            "Move to higher ground",
            "Avoid bridges",
            "Carry emergency kit",
            "Follow evacuation signs"
        ]
    },
    earthquake:{
        time:120,
        steps:[
            "Drop, Cover, Hold",
            "Exit after shaking",
            "Avoid buildings",
            "Go to assembly point"
        ]
    },
    hurricane:{
        time:240,
        steps:[
            "Secure windows",
            "Disconnect utilities",
            "Evacuate coastal areas",
            "Follow official route"
        ]
    }
};

/* ===============================
   ELEMENTS
================================ */

const stepsContainer = document.getElementById("stepsContainer");
const timerEl = document.getElementById("riskTimer");
const buttons = document.querySelectorAll(".disaster-type button");
const routeBtn = document.getElementById("findRoute");
const downloadBtn = document.getElementById("downloadChecklist");

/* ===============================
   MAP
================================ */

const map = L.map("map").setView([31.9522,35.2332],12);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);
const markers = L.layerGroup().addTo(map);

/* ===============================
   FUNCTIONS
================================ */

let timerInterval;

function loadPlan(type){
    clearInterval(timerInterval);
    stepsContainer.innerHTML="";
    plans[type].steps.forEach((s,i)=>{
        const div=document.createElement("div");
        div.className="step-card";
        div.innerHTML=`<strong>Step ${i+1}</strong><p>${s}</p>`;
        stepsContainer.appendChild(div);
    });
    startTimer(plans[type].time);
}

function startTimer(seconds){
    let time=seconds;
    timerEl.textContent=time+" sec";
    timerInterval=setInterval(()=>{
        time--;
        timerEl.textContent=time+" sec";
        if(time<=0) clearInterval(timerInterval);
    },1000);
}

function toast(msg){
    const t=document.createElement("div");
    t.className="toast";
    t.textContent=msg;
    document.body.appendChild(t);
    setTimeout(()=>t.remove(),3000);
}

/* ===============================
   EVENTS
================================ */

buttons.forEach(btn=>{
    btn.onclick=()=>{
        buttons.forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");
        loadPlan(btn.dataset.type);
        toast("Plan updated");
    };
});

routeBtn.onclick=()=>{
    markers.clearLayers();
    const route=[
        [31.9522,35.2332],
        [31.955,35.236],
        [31.96,35.24]
    ];
    L.polyline(route,{color:"green",weight:6}).addTo(markers);
    map.fitBounds(route);
    toast("Evacuation route calculated");
};

downloadBtn.onclick=()=>{
    const active=document.querySelector(".disaster-type .active").dataset.type;
    let text=`Evacuation Plan - ${active}\n\n`;
    plans[active].steps.forEach((s,i)=>text+=`${i+1}. ${s}\n`);
    const blob=new Blob([text]);
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="evacuation.txt";
    a.click();
};

/* Init */
loadPlan("fire");