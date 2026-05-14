const fab = document.querySelector(".emergency-fab");
const fabBtn = document.querySelector(".fab-btn");

if(fabBtn){
fabBtn.onclick = function(){
fab.classList.toggle("active");
}
}