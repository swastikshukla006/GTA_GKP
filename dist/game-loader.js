(() => {
const indicator=document.getElementById('mapLoadStatus');
async function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.body.append(s)})}
async function boot(){try{await window.GKPMap.initialize();const btn=document.getElementById('mapLoadBtn');if(btn){if(window.GU_GEO)btn.textContent='REFRESH REAL MAP';btn.addEventListener('click',async()=>{btn.disabled=true;indicator.textContent='Downloading OpenStreetMap geometry (up to a few minutes)…';try{const g=await window.GKPMap.fetchMap();indicator.textContent=window.GKPMap.stats(g)+' Reloading…';location.reload()}catch(e){indicator.textContent='Map download did not complete. Use Settings → Real map data to import an Overpass JSON file.';btn.disabled=false}})}if(indicator)indicator.textContent=window.GU_GEO?'Mapped city • OpenStreetMap contributors':'Stylized city • import map in Settings';await script('models.js');await script('lighting.js');await script('game.js');await script('phone.js')}catch(e){if(indicator)indicator.textContent='Game could not initialize. Reload the page.';console.error(e)}}
boot();
})();
