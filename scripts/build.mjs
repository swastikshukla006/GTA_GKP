import {access} from 'node:fs/promises';
for(const p of ['index.html','game.js','phone.js','avatar.js','geo-data.js'])await access('dist/'+p);
console.log('Static game ready in dist/');
