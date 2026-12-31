// Original small multilingual corpus. Rebuild with node scripts/train-intents.mjs.
import {writeFileSync} from 'node:fs';
const corpus={
 greet:'good morning|good evening|kaise ho|kaisan ba|kya haal hai|सुप्रभात|कैसे हैं|hello there',
 friend:'be my buddy|become pals|dosti karoge|dosti kar lo|दोस्ती करोगे|add me as friend',
 job:'earn money|find paid tasks|any vacancies|hiring today|paise kamane hain|rozgar chahiye|रोजगार चाहिए|पैसे कैसे कमाएं',
 directions:'show me the way|help navigate|take me there|guide me|raasta batao|राह बताओ|दिशा बताइए',
 education:'homework help|teacher|studying|tuition|padhai|vidyalaya|अध्यापक|शिक्षा',
 bargain:'discount please|make it cheaper|reduce cost|lower cost|sasta do|sasta karo|सस्ता करो|छूट मिलेगी',
 hobby:'play sports|badminton|favourite sport|play a match|timepass|match kheloge|बैडमिंटन|मैच',
 meet:'lets gather|see you later|catch up today|milte hain|miloge|साथ चलें|मुलाकात',
 food:'hungry|food stalls|something to eat|snacks|fulki|golgappa|bhook lagi hai|khana chahiye|भूख लगी|खाना चाहिए',
 zoo:'wildlife trail|animal park|see animals|zoo visit|chidiya ghar|चिड़ियाघर|जानवर देखना',
 boating:'boat ride|paddle boat|boating|nauka vihar|lake ride|नौका विहार|नाव चलाना',
 bank:'cash withdrawal|deposit credits|game pin|atm|bank balance|virtual payment|बैंक|पैसे निकालना',
 unknown:'the|a|i want|what|please|help|me|you|are|my|aaj|hai|kya|mujhe|please tell me|how do i|can i|बताओ|है|क्या'
};
function tokens(s){return s.toLowerCase().normalize('NFC').match(/[\p{L}\p{M}]+/gu)||[]}
const labels=Object.keys(corpus),rows=labels.flatMap((l,i)=>corpus[l].split('|').map(s=>[tokens(s),i]));
const vocab=[...new Set(rows.flatMap(r=>r[0]))],D=64;
let seed=219;const vector=()=>Array.from({length:D},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)*.2);
const W=vocab.map(vector),O=labels.map(vector);
function inference(wordIds,w,o){
 const h=Array.from({length:64},(_,i)=>Math.tanh(wordIds.reduce((s,id)=>s+w[id][i],0)/Math.sqrt(wordIds.length)));
 const a=o.map(v=>Math.exp(v.reduce((s,x,i)=>s+x*h[i],0))),sum=a.reduce((s,v)=>s+v,0);
 return [h,a.map(x=>x/sum)]
}
for(let epoch=0;epoch<95;epoch++)for(const [words,label] of rows){
 const ids=words.map(w=>vocab.indexOf(w)),[h,p]=inference(ids,W,O);
 for(let i=0;i<D;i++){
 let back=0;for(let j=0;j<labels.length;j++){const g=.1*((j===label?1:0)-p[j]);back+=g*O[j][i];O[j][i]+=g*h[i]}
 for(const id of ids)W[id][i]+=back*(1-h[i]*h[i])/Math.sqrt(ids.length)
 }
}
const scale=Math.max(...W.flat().map(Math.abs),...O.flat().map(Math.abs))/127;
const quant=m=>m.map(r=>r.map(v=>Math.round(v/scale)));
function predict(s){
 const words=tokens(s),ids=words.map(w=>vocab.indexOf(w)).filter(i=>i>=0);
 if(!ids.length||ids.length*4<words.length)return 'unknown';
 const [,p]=inference(ids,W,O),best=Math.max(...p);
 return best>.64?labels[p.indexOf(best)]:'unknown'
}
writeFileSync('dist/intent.js','(()=>{const labels='+JSON.stringify(labels)+',vocab='+JSON.stringify(vocab)+',scale='+scale+',unpack=m=>m.map(row=>row.map(v=>v*scale)),W=unpack('+JSON.stringify(quant(W))+'),O=unpack('+JSON.stringify(quant(O))+');\n'+tokens+'\n'+inference+'\n'+predict+'\nwindow.GKPIntent=predict})();\n');
console.log(vocab.length,labels.length,64*(vocab.length+labels.length))
