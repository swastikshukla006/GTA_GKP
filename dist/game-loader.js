(() => {
const indicator=document.getElementById('mapLoadStatus');
async function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.body.append(s)})}
async function boot(){try{await window.GKPMap.initialize();if(indicator)indicator.textContent=window.GU_GEO?'Mapped city • OpenStreetMap contributors':'Stylized city • import map in Settings';await script('game.js');await script('phone.js')}catch(e){if(indicator)indicator.textContent='Game could not initialize. Reload the page.';console.error(e)}}
boot();
})();
