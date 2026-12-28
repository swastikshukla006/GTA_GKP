(() => {'use strict';let installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
window.addEventListener('appinstalled',()=>{installPrompt=null});
if('serviceWorker' in navigator&&window.isSecureContext)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
window.GKPPWA={async install(message){if(matchMedia('(display-mode: standalone)').matches){message.textContent='Already installed.';return}if(installPrompt){await installPrompt.prompt();const choice=await installPrompt.userChoice;message.textContent=choice.outcome==='accepted'?'Install accepted.':'Installation cancelled.';installPrompt=null;return}message.textContent='In Chrome or Edge, open the browser menu → Install app / Add to Home screen. In Safari on iPhone, use Share → Add to Home Screen. If unavailable, use the offline ZIP.';}};
})();
