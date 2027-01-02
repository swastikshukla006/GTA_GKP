/* JEEVA foundation: deterministic, local, no network/ML dependencies.
   Full neural Micro, physical distant simulation and institutions are future milestones. */
(() => {
'use strict';
const DAY=1440,MAX_DAY=36500,VERSION=1,MAX_BALANCE=100000000;
const ZONES=['moh','kauwa','civil','golghar','station','padley','asuran','railcol'];
const names=['Aman','Riya','Kabir','Ananya','Vivek','Ishita','Rohan','Sana','Arjun','Nisha','Dev','Meera','Aditya','Neha','Kunal','Pooja','Siddharth','Aditi','Farhan','Kavya','Ravi','Suman','Pranav','Ritu'];
const surnames=['Verma','Singh','Mishra','Gupta','Khan','Yadav','Rai','Srivastava','Maurya','Pandey','Ansari','Kumar'];
const careers=['student','shop assistant','mechanic','delivery worker','office worker','vendor','railway employee','teacher'];
const hobbies=['cricket','reading','music','food','cycling','photography'];
const eventTypes=new Set(['citizen.alert','shop.sale','civic.update','travel.update','city.hour','city.day','weather.changed','citizen.met','social.message','social.friend','social.invite','social.meet','story.transaction','profile.updated','life.activity','bank.transaction','phone.call','phone.report']);
const integer=(v,min,max,fallback=min)=>Number.isSafeInteger(v)&&v>=min&&v<=max?v:fallback;
const str=(v,max=80)=>typeof v==='string'?v.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,max):'';
const copy=v=>JSON.parse(JSON.stringify(v));
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const limit=(a,n)=>a.length>n?a.slice(-n):a;
function roster(places,seed='gkp-v11'){
 const zones=ZONES.filter(id=>places[id]),res=new Map();if(!zones.length)return res;
 for(let zi=0;zi<zones.length;zi++)for(let n=0;n<24;n++){
  const id='cit:'+zones[zi]+':'+n,h=hash(seed+id),role=careers[h%careers.length],age=role==='student'?10+(h>>>8)%15:20+(h>>>10)%44;
  const work=zones[(zi+(h>>>12)%Math.min(zones.length,4))%zones.length],interest=hobbies[(h>>>19)%hobbies.length];
  res.set(id,{id,name:names[(n+zi*7)%names.length]+' '+surnames[(Math.floor(n/2)+zi)%surnames.length],age,home:zones[zi],work,role,interest,familyId:'family:'+zones[zi]+':'+Math.floor(n/3),personality:['friendly','quiet','outgoing','practical'][h%4],shift:((h>>>5)%3)*30,startingBalance:200+h%3400});
 }
 return res;
}
function routine(c,absolute,weather='clear',places={}){
 const t=absolute%DAY,day=Math.floor(absolute/DAY),off=day%7===6,start=c.role==='student'?8*60:9*60+c.shift,end=c.role==='student'?14*60:17*60+c.shift;
 if(t<6*60||t>=22*60)return{activity:'sleeping',place:c.home};
 if(t<start-35)return{activity:'morning routine',place:c.home};
 if(t<start&&!off)return{activity:'commuting',place:c.work};
 if(t<end&&!off)return{activity:c.role==='student'?'studying':'working',place:c.work};
 if(t<end+45&&!off)return{activity:'returning home',place:c.home};
 if(weather==='rain')return{activity:'resting indoors',place:c.home};
 const options=c.interest==='cricket'?['modi','madhuban']:c.interest==='food'?['golghar','civil']:c.interest==='photography'?['nauka','madhuban']:['madhuban','balvihar'];
 const dest=options.filter(id=>places[id]).sort((a,b)=>{const h=places[c.home];return h?Math.hypot(places[a].x-h.x,places[a].z-h.z)-Math.hypot(places[b].x-h.x,places[b].z-h.z):0})[0];
 return{activity:'free time · '+c.interest,place:dest||c.home};
}
function classify(input){
 const t=str(input,200).toLowerCase();
 if(/नमस्ते|प्रणाम|का हाल|ka haal|namaste|namaskar|\b(hi|hello|hey|hii|helo)\b/.test(t))return'greet';
 if(/दोस्त|मित्र|friend|dost|yaar/.test(t))return'friend';
 if(/काम|नौकरी|job|kaam|salary|नोकरी|work|employment/.test(t))return'job';
 if(/कहाँ|किधर|रास्ता|where|rasta|route|kidhar|station|direction|kaise ja/.test(t))return'directions';
 if(/पढ़|स्कूल|परीक्षा|school|study|exam|class|college/.test(t))return'education';
 if(/भाव|कम|price|kitne|bargain|rate|paisa/.test(t))return'bargain';
 if(/क्रिकेट|cricket|hobby|interest|खेल|khel/.test(t))return'hobby';
 if(/मिल|meet|hangout|चाय|chai/.test(t))return'meet';
 return typeof window!=='undefined'&&window.GKPIntent?window.GKPIntent(t):'unknown';
}
function create({places={},saved=null,legacyCash=0,seed='gkp-v11',onEvent=()=>{}}={}){
 const citizens=roster(places,seed),validId=id=>citizens.has(id),validPlace=id=>!!places[id],fallbackHome=ZONES.find(validPlace)||'moh';
 const src=saved?.version===VERSION?saved:{},p=src.profile||{},l=src.ledger||{};
 let state={version:VERSION,minute:Number.isFinite(src.minute)&&src.minute>=0&&src.minute<MAX_DAY*DAY?src.minute:480,weather:['clear','cloudy','rain'].includes(src.weather)?src.weather:'clear',profile:{name:str(p.name,32)||'City resident',age:integer(p.age,10,100,18),home:validPlace(p.home)?p.home:fallbackHome},relations:{},messages:[],events:[],journal:[],invite:null,ledger:{balance:integer(l.balance,0,MAX_BALANCE,integer(Math.floor(legacyCash),0,MAX_BALANCE,0)),sequence:integer(l.sequence,0,1e9),entries:[],awards:[]}};
 const life=src.life||{};state.life={hunger:integer(life.hunger,0,100,82),energy:integer(life.energy,0,100,90),thirst:integer(life.thirst,0,100,80),wellbeing:integer(life.wellbeing,0,100,75),count:integer(life.count,0,1e9),bank:integer(life.bank,0,MAX_BALANCE,0),pin:typeof life.pin==='string'&&/^\d{1,10}$/.test(life.pin)?life.pin:null,failed:integer(life.failed,0,3),lockedUntil:integer(life.lockedUntil,0,MAX_DAY*DAY),nextCall:integer(life.nextCall,0,MAX_DAY*DAY,Math.floor(state.minute)+10),calls:[],reports:[]};
 const callDefs=[['mp','City MP office · fictional Ravi Kishan storyline','नमस्ते! शहर के पार्कों और बाजारों में स्थानीय गतिविधियाँ देखिए।','civic'],['police','City police · fictional','सड़क सुरक्षा का ध्यान रखिए। For non-emergency game reports use CityNet.','civic'],['employer','Local delivery company','नई डिलीवरी उपलब्ध हैं। Rider Hub पर काम देखिए।','work'],['unknown','Unknown caller · simulated scam','This is a fictional scam scenario. Never share your PIN or OTP. Refuse or report the caller.','scam']];
 for(const c of Array.isArray(life.calls)?life.calls.slice(-20):[]){if(c&&callDefs.some(d=>d[0]===c.kind)&&['ringing','answered','declined','reported','missed'].includes(c.status)&&Number.isSafeInteger(c.at))state.life.calls.push({id:str(c.id,80),kind:c.kind,status:c.status,at:c.at})}
 for(const r of Array.isArray(life.reports)?life.reports.slice(-20):[])if(r&&['scam','traffic','service','bug'].includes(r.kind)&&str(r.note,180))state.life.reports.push({kind:r.kind,note:str(r.note,180),at:integer(r.at,0,MAX_DAY*DAY)});
 let clock=state.minute,lastHour=Math.floor(clock/60),lastDay=Math.floor(clock/DAY),seq=integer(src.seq,0,1e12);
 for(const [id,r] of Object.entries(src.relations||{})){if(!validId(id)||!r||typeof r!=='object')continue;state.relations[id]={meetings:integer(r.meetings,0,100000),trust:integer(r.trust,0,100),last:integer(r.last,0,MAX_DAY*DAY),lastTrust:integer(r.lastTrust,-1,MAX_DAY*DAY,-1),warnedAt:integer(r.warnedAt,-100,MAX_DAY*DAY,-100),friend:!!r.friend}}
 for(const m of Array.isArray(src.messages)?src.messages.slice(-120):[])if(m&&validId(m.npc)&&['player','npc'].includes(m.from)&&str(m.text,250))state.messages.push({npc:m.npc,from:m.from,text:str(m.text,250),at:integer(m.at,0,MAX_DAY*DAY)});
 for(const e of Array.isArray(src.events)?src.events.slice(-80):[])if(e&&eventTypes.has(e.type)&&typeof e.label==='string')state.events.push({id:str(e.id,80),entity:str(e.entity),correlation:str(e.correlation),type:e.type,label:str(e.label,120),at:integer(e.at,0,MAX_DAY*DAY)});
 for(const e of Array.isArray(src.journal)?src.journal.slice(-70):[])if(e&&str(e.label,120))state.journal.push({label:str(e.label,120),at:integer(e.at,0,MAX_DAY*DAY)});
 for(const e of Array.isArray(l.entries)?l.entries.slice(-100):[])if(e&&str(e.id,100)&&Number.isSafeInteger(e.delta)&&Math.abs(e.delta)<=100000&&Number.isSafeInteger(e.balance)&&e.balance>=0&&e.balance<=MAX_BALANCE)state.ledger.entries.push({id:str(e.id,100),delta:e.delta,balance:e.balance,label:str(e.label,80),at:integer(e.at,0,MAX_DAY*DAY)});
 state.ledger.awards=Array.isArray(l.awards)?[...new Set(l.awards.filter(s=>typeof s==='string'&&s.length<=100))].slice(-500):[];
 const invitation=src.invite;if(invitation&&validId(invitation.npc)&&validPlace(invitation.place)&&['offered','accepted','done','declined','expired'].includes(invitation.status)&&Number.isSafeInteger(invitation.expires)&&invitation.expires>=0&&invitation.expires<=MAX_DAY*DAY&&typeof invitation.id==='string')state.invite={id:str(invitation.id,80),npc:invitation.npc,place:invitation.place,status:invitation.status,expires:invitation.expires};
 const subscribers=new Map();
 function pulse(type,label,details={},journal=false){if(!eventTypes.has(type))return;const event={type,label:str(label,120),at:Math.floor(clock),schema:2,entity:'city',correlation:'tick:'+Math.floor(clock),id:'e:'+Math.floor(clock)+':'+(++seq),...details};state.events=limit([...state.events,event],80);if(journal)state.journal=limit([...state.journal,{label:event.label,at:event.at}],70);for(const fn of subscribers.get(type)||[])try{fn(copy(event))}catch{}try{onEvent(copy(event))}catch{}}
 function subscribe(type,handler){if(!eventTypes.has(type)||typeof handler!=='function')return()=>{};if(!subscribers.has(type))subscribers.set(type,new Set());subscribers.get(type).add(handler);return()=>subscribers.get(type)?.delete(handler)}
 function relation(id){return state.relations[id]||{meetings:0,trust:0,last:0,lastTrust:-1,friend:false}}
 function message(id,from,text){state.messages=limit([...state.messages,{npc:id,from,text:str(text,250),at:Math.floor(clock)}],120)}
 function offer(id){if(!validId(id)||!relation(id).friend||state.invite&&['offered','accepted'].includes(state.invite.status))return false;const c=citizens.get(id),place=validPlace('madhuban')?'madhuban':c.home;state.invite={id:'meet:'+id+':'+Math.floor(clock/DAY)+':'+Math.floor(clock/60),npc:id,place,status:'offered',expires:Math.floor(clock)+240};message(id,'npc','चलो मिलते हैं! Meet me at '+places[place].name+' before the next four game hours.');pulse('social.invite',c.name+' invited you to meet at '+places[place].name,{npc:id,place});return true}
 function tick(seconds,weather,paused=false){if(paused||!Number.isFinite(seconds)||seconds<=0)return state.minute%DAY;clock=Math.min(MAX_DAY*DAY-1,clock+Math.min(seconds,10));state.minute=clock;
  if(['clear','cloudy','rain'].includes(weather)&&weather!==state.weather){state.weather=weather;pulse('weather.changed','Weather changed to '+weather,{weather})}
  if(state.invite&&['offered','accepted'].includes(state.invite.status)&&clock>=state.invite.expires)state.invite.status='expired';
  const day=Math.floor(clock/DAY),hour=Math.floor(clock/60);
  if(day!==lastDay){lastDay=day;pulse('city.day','Day '+(day+1),{day})}
  if(hour!==lastHour){lastHour=hour;for(const k of ['hunger','thirst','energy'])state.life[k]=Math.max(0,state.life[k]-(k==='energy'?2:4));pulse('city.hour','City schedules updated',{hour:hour%24});
   if(hour%24===16&&(!state.invite||!['offered','accepted'].includes(state.invite.status))){const friend=Object.keys(state.relations).find(id=>relation(id).friend);if(friend)offer(friend)}
  }
  for(const c of state.life.calls)if(c.status==='ringing'&&clock-c.at>=15)c.status='missed';
  if(clock>=state.life.nextCall){const d=callDefs[Math.floor(clock/80)%callDefs.length];const c={id:'call:'+Math.floor(clock),kind:d[0],status:'ringing',at:Math.floor(clock)};state.life.calls=limit([...state.life.calls,c],20);state.life.nextCall=Math.floor(clock)+80; pulse('phone.call','Incoming call: '+d[1],{kind:d[0]})}
  return clock%DAY;
 }
 function meet(id){if(!validId(id))return null;const c=citizens.get(id),r=relation(id);if(!r.meetings||clock-r.last>=10){r.meetings++;r.last=Math.floor(clock);state.relations[id]=r;pulse('citizen.met','Met '+c.name,{npc:id},r.meetings===1)}return {...c,...routine(c,clock,state.weather,places),relationship:copy(r)}}
 function talk(id,input,remote=false){if(!validId(id)||!relation(id).meetings)return{ok:false,text:'Meet this resident in the city first.'};const c=citizens.get(id),r=relation(id),intent=classify(input),s=routine(c,clock,state.weather,places);let text;
  if(intent==='greet')text='नमस्ते! '+(s.activity==='sleeping'?'Taking a rest.':'कैसे हो? I am '+s.activity+' today.');
  else if(intent==='friend'){if(r.trust>=12){if(!r.friend){r.friend=true;pulse('social.friend','Became friends with '+c.name,{npc:id},true)}text='बिल्कुल दोस्त! अब फोन पर बात कर सकते हैं।';}else text='पहले थोड़ी पहचान हो जाए। Talk to me again sometime.';}
  else if(intent==='food')text='भूख लगी है? Press V near a food cart or use FoodExpress.';
  else if(intent==='zoo')text='At the zoo, press X to visit the wildlife trail between 9 and 5. Admission is ₹30.';
  else if(intent==='boating')text='नौका विहार में सुबह सात से शाम सात तक नाव मिलती है। Boating pauses in rain.';
  else if(intent==='bank')text='Open GKP Pay for game credits. Keep your PIN private.';
  else if(intent==='job')text='I am a '+c.role+'. Try the existing Rider Hub or a nearby street vendor for delivery work.';
  else if(intent==='directions')text='My usual area is '+places[c.home].name+'. Open Navigator for a mapped route.';
  else if(intent==='education')text=c.role==='student'?'पढ़ाई चल रही है! School gameplay is not open yet.':'Education activities will be available in a later release.';
  else if(intent==='bargain')text='भैया, खरीदारी के समय दुकान पर भाव पूछिए। Use the vendor’s actual bargaining menu.';
  else if(intent==='hobby')text='मुझे '+c.interest+' पसंद है। What do you enjoy?';
  else if(intent==='meet')text=r.friend?(offer(id)?'ठीक है! I sent an invitation to GKP Connect.':'Check your existing invitation in GKP Connect.'):'Let us become friends first.';
  else text='समझ नहीं आया। Try greeting, asking about work, directions, friendship or hobbies.';
  if(intent!=='unknown'&&(!remote||r.friend)&&Math.floor(clock)-r.lastTrust>=5){r.trust=Math.min(100,r.trust+6);r.lastTrust=Math.floor(clock)}state.relations[id]=r;
  message(id,'player',input);message(id,'npc',text);pulse('social.message','Talked with '+c.name,{npc:id,intent});return{ok:true,text,intent,relationship:copy(r)};
 }
 function inviteAction(action){const v=state.invite;if(!v||v.status!=='offered'||clock>=v.expires||!['accept','decline'].includes(action))return false;v.status=action==='accept'?'accepted':'declined';return true}
 function finishMeet(position){const v=state.invite;if(!v||v.status!=='accepted'||clock>=v.expires||!position||!Number.isFinite(position.x)||!Number.isFinite(position.z))return false;const p=places[v.place];if(!p||Math.hypot(p.x-position.x,p.z-position.z)>13)return false;v.status='done';const r=relation(v.npc);r.trust=Math.min(100,r.trust+12);state.relations[v.npc]=r;message(v.npc,'npc','बहुत बढ़िया! Thanks for coming to meet me.');pulse('social.meet','Met '+citizens.get(v.npc).name+' at '+p.name,{npc:v.npc,place:v.place},true);return true}
 // Monetary mutations pass through one synchronous commit. Compatibility fields use whole rupees.
 const notes=[500,200,100,50,20,10,5,2,1];
 function split(paise){let n=paise/100;return notes.map(value=>{const count=Math.floor(n/value);n-=count*value;return count})}
 function total(wallet){return wallet.reduce((n,count,i)=>n+count*notes[i]*100,0)}
 const prior=src.commerce||{};
 state.commerce={
  wallet:Array.isArray(prior.wallet)&&prior.wallet.length===notes.length&&prior.wallet.every(n=>Number.isSafeInteger(n)&&n>=0)&&total(prior.wallet)===state.ledger.balance*100?prior.wallet.slice():split(state.ledger.balance*100),
  atm:integer(prior.atm,0,MAX_BALANCE,25000),revision:integer(prior.revision,0,1e12),
  wardrobe:[0,...[1,2,3,4,5].filter(i=>prior.wardrobe?.includes?.(i))],shirt:0,stock:{},receipts:[],visits:{}
 };
 const book=state.commerce;
 if(book.wardrobe.includes(prior.shirt))book.shirt=prior.shirt;
 const safeKey=k=>typeof k==='string'&&/^s[0-9]+$/.test(k);
 for(const k of Object.keys(prior.stock||{}).slice(-400))if(safeKey(k))book.stock[k]=integer(prior.stock[k],0,12);
 for(const k of Object.keys(prior.visits||{}).slice(-400))if(safeKey(k))book.visits[k]=integer(prior.visits[k],0,100000);
 if(Array.isArray(prior.receipts))book.receipts=prior.receipts.filter(r=>r&&typeof r.id==='string'&&Number.isSafeInteger(r.amount)).slice(-40).map(copy);
 const nextId=()=>'local:'+ (book.revision+1);
 const wallet=()=>({notes:notes.slice(),...copy(book),bank:state.life.bank});
 function settle(id,delta,bankDelta,label,entity,apply=()=>{},awardId=null,atmDelta=0){
  const ledger=state.ledger,balance=total(book.wallet)+delta,bank=state.life.bank*100+bankDelta;
  if(id!==nextId()||![delta,bankDelta].every(n=>Number.isSafeInteger(n)&&n%100===0&&Math.abs(n)<=10000000)||
     !delta&&!bankDelta||balance<0||bank<0||Math.max(balance,bank)>MAX_BALANCE*100||book.atm+atmDelta<0||book.atm+atmDelta>MAX_BALANCE)return null;
  if(awardId!==null&&(!str(awardId,100)||ledger.awards.includes(awardId)))return null;
  const after=book.wallet.slice();let change=0;
  if(delta<0){
   let due=-delta;
   for(let i=0;i<notes.length;i++){const used=Math.min(after[i],Math.floor(due/(notes[i]*100)));after[i]-=used;due-=used*notes[i]*100}
   if(due){const i=after.findLastIndex((count,i)=>count&&notes[i]*100>due);if(i<0)return null;after[i]--;change=notes[i]*100-due}
  }
  split(Math.max(delta,0)+change).forEach((n,i)=>after[i]+=n);
  if(total(after)!==balance)return null;
  const receipt={id,entity,amount:Math.max(Math.abs(delta),Math.abs(bankDelta)),change,delta,bankDelta,at:Math.floor(clock),label:str(label,80)};
  book.wallet=after;book.revision++;book.atm+=atmDelta;state.life.bank=bank/100;ledger.balance=balance/100;
  if(awardId)ledger.awards=limit([...ledger.awards,awardId],500);
  ledger.sequence++;ledger.entries=limit([...ledger.entries,{id:awardId||id,delta:delta/100,balance:ledger.balance,label:receipt.label,at:receipt.at}],100);
  book.receipts=limit([...book.receipts,receipt],40);
  apply();
  pulse('story.transaction',receipt.label,{correlation:id,entity,delta:delta/100,balance:ledger.balance,bank:state.life.bank},false);
  return copy(receipt)
 }
 function transaction(delta,label,awardId=null){return Number.isSafeInteger(delta)&&!!settle(nextId(),delta*100,0,label,'story',undefined,awardId)}
 function resetStoryLedger(){state.booking=null;state.ledger={balance:500,sequence:0,entries:[],awards:[]};state.life.bank=0;Object.assign(book,{revision:book.revision+1,wallet:split(50000),stock:{},wardrobe:[0],shirt:0,visits:{},receipts:[],atm:25000});pending=null;return true}
 let pending=null;
 function offerItem(seller,item,price,kind='goods',shirt=0){
  if(!str(seller)||!str(item)||!Number.isSafeInteger(price)||price<1||price>5000||!['food','drink','goods','shirt','ticket'].includes(kind))return null;
  if(kind==='shirt'&&(![1,2,3,4,5].includes(shirt)||book.wardrobe.includes(shirt)))return null;
  const entity='s'+hash(seller),key='s'+hash(seller+'|'+item+'|'+Math.floor(clock/DAY)),visits=book.visits[entity]||0;
  const remaining=book.stock[key]??12;
  if(!remaining)return null;
  const floor=Math.ceil(price*(kind==='ticket'?1:Math.min(1,.79+hash(seller)%16/100+(remaining<=3?.09:0)-(visits>=3?.05:0))));
  pending={entity,key,item,kind,shirt,price,ask:price,floor,remaining,visits,round:0,expires:clock+2,id:nextId(),token:'offer:'+ ++seq};
  return copy(pending)
 }
 function bargain(token,n){
  const q=pending;
  if(!q||q.token!==token||q.expires<=clock||q.kind==='ticket'||q.round>=2||!Number.isSafeInteger(n)||n<1||n>=q.ask)return null;
  q.round++;
  if(n<q.floor*.65)q.reply='refused';
  else if(n<q.floor){q.ask=Math.ceil((q.ask+q.floor)/2);q.reply='counter'}
  else{q.ask=n;q.round=2;q.reply='accepted'}
  return copy(q)
 }
 function cancel(token){if(pending?.token===token)pending=null}
 function checkout(token){
  const q=pending;if(!q||token!==q.token||q.expires<=clock||q.id!==nextId())return null;
  const receipt=settle(q.id,-100*q.ask,0,q.item,q.entity,()=>{
   pending=null;book.stock[q.key]=q.remaining-1;book.visits[q.entity]=q.visits+1;
   if(q.kind==='shirt'){book.wardrobe.push(q.shirt);book.shirt=q.shirt}
   for(const table of [book.stock,book.visits])if(Object.keys(table).length>400)delete table[Object.keys(table)[0]];
   if(['drink','food'].includes(q.kind))perform(q.kind,q.item)
  });
  if(receipt)pulse('shop.sale',q.item,{entity:q.entity,correlation:q.id,remaining:q.remaining-1},true);
  return receipt
 }
 function wear(i){if(!book.wardrobe.includes(i))return false;book.shirt=i;pulse('profile.updated','Changed shirt',{shirt:i});return true}

 function profile(form){const name=str(form?.name,32),age=Number(form?.age),home=form?.home;if(!name||!Number.isSafeInteger(age)||age<10||age>100||!validPlace(home))return false;state.profile={name,age,home};pulse('profile.updated','Updated fictional character profile',{},true);return true}
 function chooseCitizen(position,excluded=[]){if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z))return null;const skip=new Set(excluded);let best=null,bestScore=Infinity;for(const c of citizens.values()){if(skip.has(c.id))continue;const r=routine(c,clock,state.weather,places);if(r.activity==='sleeping'||r.activity==='resting indoors')continue;const p=places[r.place];if(!p)continue;const d=Math.hypot(p.x-position.x,p.z-position.z);const score=d+hash(c.id+':'+Math.floor(clock/60))%20;if(score<bestScore){bestScore=score;best=c}}return best?.id||null}
 function citizen(id){const c=citizens.get(id);return c?{...c,...routine(c,clock,state.weather,places),relationship:copy(relation(id))}:null}
 const actions={pray:[0,0,0,12],sit:[0,9,0,4],cricket:[-7,-8,-8,15],food:[24,0,5,5],drink:[3,0,28,4],rest:[8,35,4,8],boat:[-2,-4,-2,15],zoo:[-4,-4,-5,12],help:[0,0,0,6],visit:[0,0,0,3],repair:[0,0,0,3]};
 function perform(action,label=action,price=0){const a=actions[action];if(!a||!Number.isSafeInteger(price)||price<0||price>5000)return false;if(price&&!transaction(-price,'Activity: '+str(label,50)))return false;for(const [i,k] of ['hunger','energy','thirst','wellbeing'].entries())state.life[k]=Math.max(0,Math.min(100,state.life[k]+a[i]));state.life.count++;pulse('life.activity',str(label,80),{},true);return true}
 function businessOpen(start,end,weatherSensitive=false){const h=(clock%DAY)/60;return (start<=end?h>=start&&h<end:h>=start||h<end)&&(!weatherSensitive||state.weather!=='rain')}
 function pinHash(p){return String(hash(seed+':local-game-pin:'+p))}
 function bank(action,amount,pin,oldPin='',id=nextId()){const l=state.life;if(clock<l.lockedUntil)return{ok:false,text:'Game PIN temporarily locked. Try again after 10 game minutes.'};if(!/^\d{4}$/.test(String(pin)))return{ok:false,text:'Use a fictional 4-digit GAME PIN, never a real PIN.'};if(action==='set'){if(l.pin&&l.pin!==pinHash(oldPin))return{ok:false,text:'Incorrect old game PIN.'};l.pin=pinHash(pin);l.failed=0;return{ok:true,text:'Local game PIN saved.'}}
 if(!l.pin)return{ok:false,text:'Set a fictional game PIN first.'};if(l.pin!==pinHash(pin)){if(++l.failed>=3){l.lockedUntil=Math.floor(clock)+10;l.failed=0}return{ok:false,text:'Incorrect game PIN.'}}l.failed=0;
 if(!Number.isSafeInteger(amount)||amount<1||amount>100000)return{ok:false,text:'Enter valid whole game credits.'};
 if(!['withdraw','deposit','pay'].includes(action))return{ok:false,text:'Unknown transaction.'};
 const cash=action==='deposit'?-amount:action==='withdraw'?amount:0;
 const r=settle(id,cash*100,(action==='deposit'?amount:-amount)*100,'Bank '+action+' ₹'+amount,'atm',undefined,null,-cash);
 if(!r)return{ok:false,text:'Check funds, ATM reserves or expired request.'};
 pulse('bank.transaction',r.label,{correlation:r.id,entity:'atm'},true);return{ok:true,text:'Virtual transaction complete.',receipt:r}}
 function callAction(id,action){const c=state.life.calls.find(v=>v.id===id);if(!c||c.status!=='ringing'||!['answered','declined','reported'].includes(action))return false;c.status=action;if(action==='reported')report('scam','Reported simulated suspicious caller');return true}
 function report(kind,note){if(!['scam','traffic','service','bug'].includes(kind)||!str(note,180))return false;state.life.reports=limit([...state.life.reports,{kind,note:str(note,180),at:Math.floor(clock)}],20);pulse('phone.report','Local '+kind+' report recorded',{},true);return true}
 function lifeDashboard(){const {pin,...l}=state.life;return {...copy(l),hasPin:!!pin,calls:l.calls.map(c=>{const d=callDefs.find(d=>d[0]===c.kind);return {...c,name:d[1],text:d[2],category:d[3]}})}}
 function snapshot(){return copy({...state,seq})}
 function dashboard(){const summary={};for(const c of citizens.values()){const a=routine(c,clock,state.weather,places).activity;summary[a]=(summary[a]||0)+1}return{day:Math.floor(clock/DAY)+1,minute:Math.floor(clock%DAY),weather:state.weather,population:citizens.size,activities:summary,profile:copy(state.profile),contacts:Object.keys(state.relations).map(citizen),invite:copy(state.invite),messages:copy(state.messages),journal:copy(state.journal),events:copy(state.events),ledger:copy(state.ledger),life:lifeDashboard()}}
 // One local dispatch at a time. Persistent route points, no graph or renderer references.
 const running=['assigned','approach','attending'];
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x,p.z)<8500;
 const oldCase=src.incident;
 state.incident=oldCase&&Array.isArray(oldCase.route)&&oldCase.route.length>=2&&oldCase.route.length<=500&&oldCase.route.every(point)&&point(oldCase)&&point(oldCase.scene)&&Number.isInteger(oldCase.index)&&oldCase.index>=1&&oldCase.index<=oldCase.route.length?copy(oldCase):null;
 function caseStep(status){
  const c=state.incident;c.status=status;c.updated=clock;c.wait=0;
  pulse('civic.update',c.unit+' · '+status,{entity:c.unit,correlation:c.id,status},true)
 }
 function dispatch(kind,unit,route,scene,witness='player'){
  if(running.includes(state.incident?.status)||!['traffic','lost','safety'].includes(kind)||!point(scene)||!str(unit)||!Array.isArray(route)||route.length<2||route.length>500||!route.every(point))return false;
  const path=route.map(({x,z})=>({x,z}));
  state.incident={id:'report:'+ ++seq,kind,unit,witness,scene:{x:scene.x,z:scene.z},created:clock,route:path,index:1,...path[0],yaw:0};
  caseStep('assigned');return true
 }
 function recall(){
  if(state.incident?.status!=='assigned'||state.incident.witness!=='player')return false;
  caseStep('cancelled');return true
 }
 function respond(dt,hold=false){
  const c=state.incident;if(!running.includes(c?.status)||!(dt>0&&dt<=.25))return;
  if(c.status==='assigned'&&hold)return;
  if(c.status==='attending'){c.wait+=dt;if(c.wait>=5)caseStep('resolved');return}
  const foot=c.status==='approach',goal=foot?c.scene:c.route[c.index],dx=goal.x-c.x,dz=goal.z-c.z;
  const d=Math.hypot(dx,dz),step=(foot?1.65:state.weather==='rain'?6:9)*dt;
  const turn=Math.atan2(dx,dz)-c.yaw;c.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*9));
  if(foot&&d<1.8){caseStep('attending');return}
  const k=Math.min(1,step/Math.max(d,.0001));c.x+=dx*k;c.z+=dz*k;
  if(!foot&&d<=step&&++c.index===c.route.length){c.park={x:c.x,z:c.z,yaw:c.yaw};caseStep('approach')}
 }
 function incident(){if(!state.incident)return null;const {route,...c}=state.incident;return copy(c)}
 // One current booking per local story. The renderer owns only room coordinates
 // and the elapsed animation clock. Never deduct or refund money from a view.
 const destinations={station:'cantt',cantt:'station',airport:'away',away:'airport'};
 const allowed={ticket:['checked','hall'],checked:['cabin','hall'],cabin:['moving'],moving:['arrived'],arrived:['exit'],exit:['complete','checked']};
 const validTrip=t=>t&&typeof t.id==='string'&&/^journey:local:[0-9]+$/.test(t.id)&&Object.hasOwn(destinations,t.from)&&Object.hasOwn(allowed,t.stage);
 const reservation=(id,from,stage)=>({id,from,stage,seat:'4A',fare:from==='airport'||from==='away'?180:25});
 state.booking=validTrip(src.booking)?reservation(src.booking.id,src.booking.from,src.booking.stage):null;
 const booking=()=>state.booking?copy(state.booking):null;
 function restoreTravel(pass){
  // Pre-upgrade v5 saves carried their stage in the room alone.
  if(!pass||pass.stage==='hall')return !state.booking;
  const t=reservation(pass.tripId,pass.from,pass.stage);
  if(!validTrip(t))return false;
  if(!state.booking&&src.booking===undefined)state.booking=t;
  return state.booking?.id===t.id&&state.booking.stage===t.stage&&state.booking.from===t.from
 }
 function travel(id,from,stage){
  const prev=state.booking,refund=stage==='hall',fresh=stage==='ticket';
  const next=reservation(id,from,stage);
  if(fresh){
   if(prev||!validTrip(next)||id!=='journey:'+nextId()||from==='away')return false
  }else{
   if(!prev||prev.id!==id||!allowed[prev.stage].includes(stage)||prev.from!==from)return false;
   if(refund&&from==='away'||prev.stage==='exit'&&((from==='away')!==(stage==='checked')))return false;
   if(stage==='exit')next.from=destinations[from]
  }
  const commit=()=>{state.booking=refund||stage==='complete'?null:next};
  if(fresh||refund){
   const delta=next.fare*(refund?100:-100);
   if(!settle(nextId(),delta,0,refund?'Ticket refund':from==='airport'?'Return airfare':'Rail ticket',id,commit,refund?'refund:'+id:null))return false
  }else commit();
  pulse('travel.update',next.from+' · '+stage,{entity:next.from,correlation:id,stage,seat:next.seat},true);
  return true
 }
 // The same projected stopping corridor is used by drivers in rain and daylight.
 // Reject agents on a different deck or behind the rear axle.
 function hazard(v,o,width,halfLength,wet){
  const x=o.x-v.x,z=o.z-v.z;
  if(Math.abs(x)>35||Math.abs(z)>35||Math.abs((v.deck||0)-(o.deck||0))>1.7)return false;
  const dx=Math.sin(v.yaw),dz=Math.cos(v.yaw),ahead=x*dx+z*dz;
  const stop=halfLength+.8+v.speed*.48+v.speed*v.speed/(wet?8:13);
  return ahead>0&&ahead<stop&&Math.abs(x*dz-z*dx)<width*.5+.34
 }
 function reaction(id){
  if(!validId(id))return;
  const r=relation(id);
  if(clock-(r.warnedAt??-100)<12)return;
  r.warnedAt=Math.floor(clock);state.relations[id]=r;
  pulse('citizen.alert',citizens.get(id).name+' paused for traffic',{entity:id,npc:id,weather:state.weather})
 }
 return{hazard,reaction,booking,restoreTravel,dispatch,recall,respond,incident,travel,nextId,wallet,offerItem,bargain,checkout,cancel,wear,shirt:()=>book.shirt,perform,businessOpen,bank,callAction,report,lifeDashboard,tick,subscribe,meet,talk,offer,inviteAction,finishMeet,profile,chooseCitizen,citizen,snapshot,dashboard,transaction,resetStoryLedger,balance:()=>state.ledger.balance,minute:()=>clock%DAY,absoluteMinute:()=>clock,day:()=>Math.floor(clock/DAY)+1,invitation:()=>copy(state.invite)};
}
globalThis.GKPJeeva=Object.freeze({create,roster,routine,classify,DAY,VERSION});if(typeof window!=='undefined')window.GKPJeeva=globalThis.GKPJeeva;
})();
