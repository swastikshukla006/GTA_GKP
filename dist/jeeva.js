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
const eventTypes=new Set(['city.hour','city.day','weather.changed','citizen.met','social.message','social.friend','social.invite','social.meet','story.transaction','profile.updated']);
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
function routine(c,absolute,weather='clear'){
 const t=absolute%DAY,day=Math.floor(absolute/DAY),off=day%7===6,start=c.role==='student'?8*60:9*60+c.shift,end=c.role==='student'?14*60:17*60+c.shift;
 if(t<6*60||t>=22*60)return{activity:'sleeping',place:c.home};
 if(t<start-35)return{activity:'morning routine',place:c.home};
 if(t<start&&!off)return{activity:'commuting',place:c.work};
 if(t<end&&!off)return{activity:c.role==='student'?'studying':'working',place:c.work};
 if(t<end+45&&!off)return{activity:'returning home',place:c.home};
 if(weather==='rain')return{activity:'resting indoors',place:c.home};
 return{activity:'free time · '+c.interest,place:c.home};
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
 return'unknown';
}
function create({places={},saved=null,legacyCash=0,seed='gkp-v11',onEvent=()=>{}}={}){
 const citizens=roster(places,seed),validId=id=>citizens.has(id),validPlace=id=>!!places[id],fallbackHome=ZONES.find(validPlace)||'moh';
 const src=saved?.version===VERSION?saved:{},p=src.profile||{},l=src.ledger||{};
 let state={version:VERSION,minute:Number.isFinite(src.minute)&&src.minute>=0&&src.minute<MAX_DAY*DAY?src.minute:480,weather:['clear','cloudy','rain'].includes(src.weather)?src.weather:'clear',profile:{name:str(p.name,32)||'City resident',age:integer(p.age,10,100,18),home:validPlace(p.home)?p.home:fallbackHome},relations:{},messages:[],events:[],journal:[],invite:null,ledger:{balance:integer(l.balance,0,MAX_BALANCE,integer(Math.floor(legacyCash),0,MAX_BALANCE,0)),sequence:integer(l.sequence,0,1e9),entries:[],awards:[]}};
 let clock=state.minute,lastHour=Math.floor(clock/60),lastDay=Math.floor(clock/DAY),seq=0;
 for(const [id,r] of Object.entries(src.relations||{})){if(!validId(id)||!r||typeof r!=='object')continue;state.relations[id]={meetings:integer(r.meetings,0,100000),trust:integer(r.trust,0,100),last:integer(r.last,0,MAX_DAY*DAY),lastTrust:integer(r.lastTrust,-1,MAX_DAY*DAY,-1),friend:!!r.friend}}
 for(const m of Array.isArray(src.messages)?src.messages.slice(-120):[])if(m&&validId(m.npc)&&['player','npc'].includes(m.from)&&str(m.text,250))state.messages.push({npc:m.npc,from:m.from,text:str(m.text,250),at:integer(m.at,0,MAX_DAY*DAY)});
 for(const e of Array.isArray(src.events)?src.events.slice(-80):[])if(e&&eventTypes.has(e.type)&&typeof e.label==='string')state.events.push({type:e.type,label:str(e.label,120),at:integer(e.at,0,MAX_DAY*DAY)});
 for(const e of Array.isArray(src.journal)?src.journal.slice(-70):[])if(e&&str(e.label,120))state.journal.push({label:str(e.label,120),at:integer(e.at,0,MAX_DAY*DAY)});
 for(const e of Array.isArray(l.entries)?l.entries.slice(-100):[])if(e&&str(e.id,100)&&Number.isSafeInteger(e.delta)&&Math.abs(e.delta)<=100000&&Number.isSafeInteger(e.balance)&&e.balance>=0&&e.balance<=MAX_BALANCE)state.ledger.entries.push({id:str(e.id,100),delta:e.delta,balance:e.balance,label:str(e.label,80),at:integer(e.at,0,MAX_DAY*DAY)});
 state.ledger.awards=Array.isArray(l.awards)?[...new Set(l.awards.filter(s=>typeof s==='string'&&s.length<=100))].slice(-500):[];
 const invitation=src.invite;if(invitation&&validId(invitation.npc)&&validPlace(invitation.place)&&['offered','accepted','done','declined','expired'].includes(invitation.status)&&Number.isSafeInteger(invitation.expires)&&invitation.expires>=0&&invitation.expires<=MAX_DAY*DAY&&typeof invitation.id==='string')state.invite={id:str(invitation.id,80),npc:invitation.npc,place:invitation.place,status:invitation.status,expires:invitation.expires};
 const subscribers=new Map();
 function pulse(type,label,details={},journal=false){if(!eventTypes.has(type))return;const event={type,label:str(label,120),at:Math.floor(clock),id:'e:'+Math.floor(clock)+':'+(++seq),...details};state.events=limit([...state.events,{type,label:event.label,at:event.at}],80);if(journal)state.journal=limit([...state.journal,{label:event.label,at:event.at}],70);for(const fn of subscribers.get(type)||[])try{fn(copy(event))}catch{}try{onEvent(copy(event))}catch{}}
 function subscribe(type,handler){if(!eventTypes.has(type)||typeof handler!=='function')return()=>{};if(!subscribers.has(type))subscribers.set(type,new Set());subscribers.get(type).add(handler);return()=>subscribers.get(type)?.delete(handler)}
 function relation(id){return state.relations[id]||{meetings:0,trust:0,last:0,lastTrust:-1,friend:false}}
 function message(id,from,text){state.messages=limit([...state.messages,{npc:id,from,text:str(text,250),at:Math.floor(clock)}],120)}
 function offer(id){if(!validId(id)||!relation(id).friend||state.invite&&['offered','accepted'].includes(state.invite.status))return false;const c=citizens.get(id),place=validPlace('madhuban')?'madhuban':c.home;state.invite={id:'meet:'+id+':'+Math.floor(clock/DAY)+':'+Math.floor(clock/60),npc:id,place,status:'offered',expires:Math.floor(clock)+240};message(id,'npc','चलो मिलते हैं! Meet me at '+places[place].name+' before the next four game hours.');pulse('social.invite',c.name+' invited you to meet at '+places[place].name,{npc:id,place});return true}
 function tick(seconds,weather,paused=false){if(paused||!Number.isFinite(seconds)||seconds<=0)return state.minute%DAY;clock=Math.min(MAX_DAY*DAY-1,clock+Math.min(seconds,10));state.minute=clock;
  if(['clear','cloudy','rain'].includes(weather)&&weather!==state.weather){state.weather=weather;pulse('weather.changed','Weather changed to '+weather,{weather})}
  if(state.invite&&['offered','accepted'].includes(state.invite.status)&&clock>=state.invite.expires)state.invite.status='expired';
  const day=Math.floor(clock/DAY),hour=Math.floor(clock/60);
  if(day!==lastDay){lastDay=day;pulse('city.day','Day '+(day+1),{day})}
  if(hour!==lastHour){lastHour=hour;pulse('city.hour','City schedules updated',{hour:hour%24});
   if(hour%24===16&&(!state.invite||!['offered','accepted'].includes(state.invite.status))){const friend=Object.keys(state.relations).find(id=>relation(id).friend);if(friend)offer(friend)}
  }
  return clock%DAY;
 }
 function meet(id){if(!validId(id))return null;const c=citizens.get(id),r=relation(id);if(!r.meetings||clock-r.last>=10){r.meetings++;r.last=Math.floor(clock);state.relations[id]=r;pulse('citizen.met','Met '+c.name,{npc:id},r.meetings===1)}return {...c,...routine(c,clock,state.weather),relationship:copy(r)}}
 function talk(id,input,remote=false){if(!validId(id)||!relation(id).meetings)return{ok:false,text:'Meet this resident in the city first.'};const c=citizens.get(id),r=relation(id),intent=classify(input),s=routine(c,clock,state.weather);let text;
  if(intent==='greet')text='नमस्ते! '+(s.activity==='sleeping'?'Taking a rest.':'कैसे हो? I am '+s.activity+' today.');
  else if(intent==='friend'){if(r.trust>=12){if(!r.friend){r.friend=true;pulse('social.friend','Became friends with '+c.name,{npc:id},true)}text='बिल्कुल दोस्त! अब फोन पर बात कर सकते हैं।';}else text='पहले थोड़ी पहचान हो जाए। Talk to me again sometime.';}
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
 function transaction(delta,label,awardId=null){const l=state.ledger;if(!Number.isSafeInteger(delta)||delta===0||Math.abs(delta)>100000||l.balance+delta<0||l.balance+delta>MAX_BALANCE)return false;if(awardId!==null&&(!str(awardId,100)||l.awards.includes(awardId)))return false;
  const id=awardId||'tx:'+((l.sequence+=1));if(awardId)l.awards=limit([...l.awards,awardId],500);l.balance+=delta;l.entries=limit([...l.entries,{id,delta,balance:l.balance,label:str(label,80)||'Story transaction',at:Math.floor(clock)}],100);pulse('story.transaction',str(label,80),{delta,balance:l.balance},false);return true}
 function resetStoryLedger(){state.ledger={balance:0,sequence:0,entries:[],awards:[]};return true}
 function profile(form){const name=str(form?.name,32),age=Number(form?.age),home=form?.home;if(!name||!Number.isSafeInteger(age)||age<10||age>100||!validPlace(home))return false;state.profile={name,age,home};pulse('profile.updated','Updated fictional character profile',{},true);return true}
 function chooseCitizen(position,excluded=[]){if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z))return null;const skip=new Set(excluded);let best=null,bestScore=Infinity;for(const c of citizens.values()){if(skip.has(c.id))continue;const r=routine(c,clock,state.weather);if(r.activity==='sleeping'||r.activity==='resting indoors')continue;const p=places[r.place];if(!p)continue;const d=Math.hypot(p.x-position.x,p.z-position.z);const score=d+hash(c.id+':'+Math.floor(clock/60))%20;if(score<bestScore){bestScore=score;best=c}}return best?.id||null}
 function citizen(id){const c=citizens.get(id);return c?{...c,...routine(c,clock,state.weather),relationship:copy(relation(id))}:null}
 function snapshot(){return copy(state)}
 function dashboard(){const summary={};for(const c of citizens.values()){const a=routine(c,clock,state.weather).activity;summary[a]=(summary[a]||0)+1}return{day:Math.floor(clock/DAY)+1,minute:Math.floor(clock%DAY),weather:state.weather,population:citizens.size,activities:summary,profile:copy(state.profile),contacts:Object.keys(state.relations).map(citizen),invite:copy(state.invite),messages:copy(state.messages),journal:copy(state.journal),events:copy(state.events),ledger:copy(state.ledger)}}
 return{tick,subscribe,meet,talk,offer,inviteAction,finishMeet,profile,chooseCitizen,citizen,snapshot,dashboard,transaction,resetStoryLedger,balance:()=>state.ledger.balance,minute:()=>clock%DAY,absoluteMinute:()=>clock,day:()=>Math.floor(clock/DAY)+1,invitation:()=>copy(state.invite)};
}
globalThis.GKPJeeva=Object.freeze({create,roster,routine,classify,DAY,VERSION});if(typeof window!=='undefined')window.GKPJeeva=globalThis.GKPJeeva;
})();
