/* Original Gorakhpur street simulation. Geographic anchors are mapped, all vendors,
   schedules, prices, names, utility positions and interactions are fictional gameplay. */
(() => {
'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function hash(x,z,s=0){let v=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)^Math.imul(s+29,83492791);v=Math.imul(v^(v>>>16),0x45d9f3b);return((v^(v>>>16))>>>0)/4294967296}
const C=[
 ['chai','Chai & kulhad','चाय की टपरी','आइए भैया, गरम गरम चाय पी लीजिए!','आवा भइया, गरम चाय बा!',5,23,'chai',[['Kulhad chai',10],['Ginger chai',15],['Rusk biscuit',6]],'food'],
 ['golgappa','Golgappa & batasha','गोलगप्पा बताशा','भैया, खट्टा मीठा पानी तैयार है!','आवा, बताशा खाईं!',14,22,'cart',[['6 golgappe',20],['Sweet batasha',15]],'food'],
 ['samosa','Samosa & kachori','समोसा कचौड़ी','गरम समोसे और कचौड़ी ले लो!','गरम समोसा बा, भइया!',7,20,'cart',[['Samosa',12],['Kachori sabzi',20]],'food'],
 ['jalebi','Jalebi','गरमा गरम जलेबी','ताज़ी गरम जलेबी!','जलेबी ले लीं!',7,21,'cart',[['Jalebi plate',25],['Dahi jalebi',35]],'food'],
 ['momo','Momos & chowmein','मोमोज चाउमीन','स्टीम मोमोज तैयार हैं!','गरम मोमो खाईं!',13,23,'cart',[['Veg momos',40],['Chowmein',45]],'food'],
 ['litti','Litti chokha','लिट्टी चोखा','लिट्टी चोखा खाकर जाइए!', 'लिट्टी चोखा खाईं, भइया!',10,22,'cart',[['Litti chokha',35],['Extra chokha',10]],'food'],
 ['juice','Sugarcane juice','गन्ने का रस','ठंडा गन्ने का रस पी लीजिए!','ताजा रस पी लीं!',9,20,'cart',[['Sugarcane juice',25],['Lemon juice',20]],'food'],
 ['produce','Fruit & sabzi','फल सब्जी','ताज़ी सब्जियाँ और फल ले लो!','ताजा सब्जी ले लीं!',6,21,'market',[['Banana bunch',30],['Vegetable basket',45],['Guava',15]],'produce'],
 ['kulfi','Ice cream & kulfi','कुल्फी आइसक्रीम','मलाई कुल्फी, ठंडी कुल्फी!', 'कुल्फी ले लीं!',12,23,'cart',[['Malai kulfi',20],['Ice cream',25]],'food'],
 ['paan','Paan counter','पान की दुकान','मीठा पान तैयार है!', 'मीठा पान ले लीं!',9,23,'kirana',[['Sweet paan (tobacco-free)',15],['Cardamom',5]],'shop'],
 ['flower','Flower vendor','फूल माला','पूजा के लिए ताज़ी माला ले जाइए!','फूल माला ले लीं!',5,19,'market',[['Marigold garland',30],['Flowers',15]],'produce'],
 ['coconut','Coconut vendor','नारियल पानी','ठंडा नारियल पानी!', 'नारियल पानी पी लीं!',8,19,'market',[['Tender coconut',45],['Coconut',30]],'produce'],
 ['barber','Street barber','नाई की दुकान','बाल कटवाइए भैया!', 'बैठीं भइया, बाल काट देब!',8,20,'market',[['Haircut',50],['Trim',30]],'service'],
 ['cobbler','Cobbler','मोची','जूते ठीक करा लीजिए!', 'जूता ठीक करा लीं!',8,19,'market',[['Shoe stitching',25],['Polish',15]],'service'],
 ['balloon','Balloon seller','गुब्बारे वाले','रंग बिरंगे गुब्बारे!', 'गुब्बारा ले लीं!',15,21,'market',[['Balloon',10],['Balloon bunch',25]],'produce'],
 ['iron','Clothes ironing','इस्त्री की दुकान','कपड़े प्रेस करवा लीजिए!', 'कपड़ा प्रेस करा लीं!',7,20,'market',[['Shirt ironing',12],['Trouser ironing',15]],'service'],
 ['cycle','Bicycle repair','साइकिल मरम्मत','साइकिल ठीक करवा लीजिए!', 'साइकिल बनवा लीं!',8,20,'market',[['Air pressure',10],['Cycle tune-up',35]],'repair'],
 ['puncture','Puncture repair','पंचर की दुकान','हवा और पंचर की मरम्मत!', 'गाड़ी का हवा चेक करा लीं!',7,22,'market',[['Tyre air',10],['Puncture / repair',45]],'repair'],
 ['rickshaw','Rickshaw stand','रिक्शा स्टैंड','कहाँ चलेंगे भैया?', 'कहाँ जइबऽ भइया?',5,24,'erickshaw',[],'ride']
].map(([id,name,hi,call,bho,start,end,asset,items,kind])=>({id,name,hi,call,bho,start,end,asset,items,kind}));
const catalog=Object.fromEntries(C.map(v=>[v.id,v]));
const districts={
 moh:['chai','golgappa','samosa','produce','juice','puncture','rickshaw','paan','momo'],
 kauwa:['chai','produce','cobbler','cycle','iron','barber','flower','paan'],
 civil:['chai','momo','juice','kulfi','barber','flower','produce','rickshaw'],
 padley:['chai','litti','samosa','golgappa','puncture','juice','paan','rickshaw'],
 golghar:['golgappa','jalebi','momo','kulfi','paan','produce','flower','chai','balloon'],
 station:['chai','samosa','litti','rickshaw','puncture','cobbler','paan','jalebi'],
 lakeside:['balloon','kulfi','juice','coconut','golgappa','chai'],
 residential:['chai','produce','iron','cobbler','cycle','flower','barber','paan'],
 market:C.map(x=>x.id),
 open:['chai','puncture','produce','cycle','rickshaw']
};
function district(id,zone){if(/^(civil|civilLines|civil_lines|civillines)$/i.test(id))return'civil';if(id==='padleganj'||id==='padley')return'padley';if(['nauka','tara','ramgarh','zoo'].includes(id)||zone==='park'||zone==='shore')return'lakeside';if(districts[id])return id;return zone==='market'?'market':zone==='residential'?'residential':'open'}
function isOpen(v,minutes,rain=0){const c=catalog[v.type]||v,h=((minutes%1440)+1440)%1440/60;if(h<c.start||h>=c.end)return false;return !(rain>.8&&['balloon','kulfi','cobbler','barber'].includes(c.id))}
function crowd(minutes,rain=0){const h=(minutes%1440)/60;return(h<5?.12:h<8?.58:h<12?.92:h<15?.68:h<20?1:h<23?.62:.22)*(rain>.8?.55:1)}
function quote(price,attempt,seed){if(!Number.isFinite(price)||price<1)return null;return Math.max(1,Math.ceil(price*(attempt&&seed>.26?.82:1)))}
function* planSteps({i,j,chunk=160,roads,clear,biome,nearest,cover,limit=12}){let work=0;
 const x0=i*chunk,z0=j*chunk,candidates=[],seen=new Set();
 // Stable sites sampled along mapped road segments. Keep a generous setback and
 // clear entire vendor footprint, including space for the serving area.
 for(const r of roads){if(++work%24===0)yield;if(r.tunnel||r.bridge||r.len<2.4)continue;const steps=Math.min(9,Math.max(1,Math.floor(r.len/7)));
  for(let k=0;k<steps;k++){if(++work%24===0)yield;const t=(k+.5)*r.len/steps,mx=r.a.x+r.dx*t,mz=r.a.z+r.dz*t;if(mx<x0-5||mx>x0+chunk+5||mz<z0-5||mz>z0+chunk+5)continue;
   if((r.a.edges?.length>=3&&t<3)||(r.b.edges?.length>=3&&r.len-t<3))continue;
   for(const side of [-1,1]){const off=r.width/2+2.75,x=mx-r.dz*off*side,z=mz+r.dx*off*side;
    if(x<x0+4||z<z0+4||x>x0+chunk-4||z>z0+chunk-4||!clear(x,z,1.75))continue;
    const key=Math.round(x/3)+','+Math.round(z/3);if(seen.has(key))continue;seen.add(key);
    const zone=biome(x,z),place=nearest(x,z),area=district(place.id,zone),score=hash(x,z,9)+(zone==='market'?1:zone==='residential'?.6:0)+(r.major?.4:0);
    const yaw=Math.atan2(r.dz*side,-r.dx*side); // +Z faces the road.
    candidates.push({x,z,yaw,zone,area,place:place.id,location:place.name,score,road:r,side,h:hash(x,z,17)})
   }
  }
 }
 candidates.sort((a,b)=>b.score-a.score);const vendors=[],props=[],patches=[];
 const near=(x,z,r)=>vendors.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+r)||props.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+r);
 const wanted=Math.min(limit,candidates.filter(x=>x.zone==='market').length>5?14:candidates.filter(x=>x.zone==='residential').length>5?10:5);
 for(const c of candidates){if(vendors.length>=wanted)break;if(near(c.x,c.z,4.2))continue;
  const choices=districts[c.area]||districts.open,type=choices[(Math.floor(c.h*choices.length)+vendors.length)%choices.length];const {road,side,h,...site}=c;
  vendors.push({...site,id:'v:'+Math.round(c.x*100)+':'+Math.round(c.z*100),type,radius:1.75,seed:h});
 }
 yield;const junctions=new Set();for(const r of roads){if(++work%48===0)yield;if(!r.major||r.tunnel||r.bridge)continue;for(const n of [r.a,r.b]){if((n.edges?.length||0)<3||junctions.has(n.key)||n.x<x0+3||n.z<z0+3||n.x>x0+chunk-3||n.z>z0+chunk-3)continue;junctions.add(n.key);if(hash(n.x,n.z,91)>.40||props.filter(p=>p.kind==='signal').length>=4)continue;for(const side of [-1,1]){const d=r.width/2+1.25,x=n.x-r.dz*d*side+r.dx*.85,z=n.z+r.dx*d*side+r.dz*.85;if(clear(x,z,.42)&&!near(x,z,1.5)){props.push({x,z,yaw:Math.atan2(-r.dx,-r.dz),kind:'signal',radius:.36,seed:hash(n.x,n.z,91),nodeX:n.x,nodeZ:n.z,location:nearest(n.x,n.z).name});break}}}}
 const infrastructure=['trashbin','handpump','cooler','bicycle','charpai','brickpile','drain','barrier','cone','shrine','stools','cctv','directions','transformer','poster','busShelter','laundry','snacks','leafPile','waterTank','dish','bucket','lpg','garbage'];
 for(const c of candidates){if(props.length>=Math.min(26,wanted*2+6))break;if(near(c.x,c.z,1.75))continue;
  const kind=infrastructure[Math.floor(hash(c.x,c.z,23)*infrastructure.length)],{road,side,h,...site}=c;
  props.push({...site,kind,radius:1.05,seed:h});
 }
 // Road surface-only details, flush manhole decals / repaired asphalt / small speed humps.
 for(const c of candidates){if(patches.length>=5||hash(c.x,c.z,33)>.30)continue;const r=c.road,t=clamp((c.x-r.a.x)*r.dx+(c.z-r.a.z)*r.dz,.6,r.len-.6),x=r.a.x+r.dx*t,z=r.a.z+r.dz*t;
  if(patches.some(p=>Math.hypot(p.x-x,p.z-z)<8))continue;
  patches.push({x,z,yaw:Math.atan2(r.dx,r.dz),kind:r.major?'manhole':hash(x,z,43)>.65?'hump':'patch',width:r.width*.72,radius:.45});
 }
 return {vendors,props,patches}
}
function makePlan(args){const g=planSteps(args);let r;do{r=g.next()}while(!r.done);return r.value}
function newJob(site,destination){if(!site||!destination||site.place===destination.id)return null;return {from:site.id,to:destination.id,fromName:site.location,destination:destination.name,reward:Math.round(clamp(25+Math.hypot(site.x-destination.x,site.z-destination.z)*.22,45,150)),kind:'shop-delivery'}}
function validJob(job,places){return job&&typeof job.from==='string'&&job.kind==='shop-delivery'&&places[job.to]&&Number.isInteger(job.reward)&&job.reward>=45&&job.reward<=150}
function buy(wallet,price){return Number.isFinite(wallet)&&Number.isInteger(price)&&price>=0&&wallet>=price?wallet-price:null}
function fare(distance){return Math.round(clamp(15+distance*.13,15,110))}
function signal(minutes,id=0){return Math.floor((minutes*60+id*7)/24)%3!==0?'green':'red'}
window.GKPStreet={catalog,types:C,hash,district,isOpen,crowd,quote,makePlan,planSteps,newJob,validJob,buy,fare,signal};
})();
