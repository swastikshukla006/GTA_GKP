import {access} from 'node:fs/promises';
for(const p of ['index.html','play.html','404.html','game.js','map-import.js','game-loader.js','phone.js','avatar.js','geo-data.js','portal.js','portal.css','settings.js','settings.css','zip.js','pwa.js','sw.js','manifest.webmanifest','assets/icon-192.png','assets/icon-512.png'])await access('dist/'+p);
console.log('Game and PWA ready in dist/ (private avatar optional)');
