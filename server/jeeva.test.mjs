import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../dist/jeeva.js';
const J=globalThis.GKPJeeva;
const places=Object.fromEntries(['moh','kauwa','civil','golghar','station','padley','asuran','railcol','madhuban'].map((id,i)=>[id,{id,name:id.toUpperCase(),x:i*35,z:0}]));
const advance=(sim,minutes,weather='clear')=>{while(minutes>0){const n=Math.min(minutes,10);sim.tick(n,weather);minutes-=n;}};
test('192 stable fictional citizen records, different schedules, no per-citizen AI models',()=>{
 const a=J.roster(places),b=J.roster(places);assert.equal(a.size,192);assert.deepEqual([...a],[...b]);assert.equal(new Set([...a.values()].map(v=>v.id)).size,192);
 const person=[...a.values()].find(c=>c.role==='student');assert.equal(J.routine(person,120).activity,'sleeping');assert.equal(J.routine(person,600).activity,'studying');assert.equal(J.routine(person,1160,'rain').activity,'resting indoors');assert.ok(person.age>=10);
});
test('24-minute day clock persists, emits typed events and pauses',()=>{
 const sim=J.create({places});const seen=[];const off=sim.subscribe('city.hour',e=>seen.push(e));
 assert.equal(sim.minute(),480);sim.tick(10,'clear',true);assert.equal(sim.minute(),480);advance(sim,1440,'rain');assert.equal(sim.minute(),480);assert.equal(sim.day(),2);assert.equal(seen.length,24);assert.equal(sim.dashboard().weather,'rain');off();advance(sim,60);assert.equal(seen.length,24);
 const restored=J.create({places,saved:sim.snapshot()});assert.equal(restored.minute(),540);assert.equal(restored.day(),2);
});
test('transaction validation, old wallet migration and award idempotency across reload',()=>{
 const s=J.create({places,legacyCash:230});assert.equal(s.balance(),230);assert.equal(s.transaction(-231,'too expensive'),false);assert.equal(s.transaction(-1.2,'bad'),false);assert.ok(s.transaction(-20,'tea'));assert.ok(s.transaction(90,'delivery','delivery:1'));assert.equal(s.transaction(90,'duplicate','delivery:1'),false);assert.equal(s.balance(),300);
 const t=J.create({places,saved:s.snapshot(),legacyCash:999});assert.equal(t.balance(),300);assert.equal(t.transaction(90,'duplicate','delivery:1'),false);assert.equal(t.dashboard().ledger.entries.length,2);
});
test('Hindi/Hinglish intent routing, relationship cooldown and meaningful meetup',()=>{
 const s=J.create({places});const id=s.chooseCitizen(places.moh);assert.ok(id);assert.equal(s.talk(id,'Namaste',true).ok,false);assert.equal(s.meet(id).relationship.meetings,1);
 assert.equal(J.classify('रास्ता बताओ'),'directions');assert.equal(J.classify('ka haal ba'),'greet');assert.equal(J.classify('kaam chahiye'),'job');assert.equal(J.classify('blah'),'unknown');
 assert.equal(s.talk(id,'Namaste').relationship.trust,6);assert.equal(s.talk(id,'Namaste').relationship.trust,6);advance(s,5);assert.equal(s.talk(id,'cricket').relationship.trust,12);assert.equal(s.talk(id,'dost').relationship.friend,true);
 assert.equal(s.talk(id,'meet',true).ok,true);assert.equal(s.invitation().status,'offered');assert.ok(s.inviteAction('accept'));assert.equal(s.inviteAction('accept'),false);assert.equal(s.finishMeet({x:999,z:999}),false);assert.equal(s.finishMeet(places.madhuban),true);assert.equal(s.finishMeet(places.madhuban),false);
 const t=J.create({places,saved:s.snapshot()});assert.equal(t.invitation().status,'done');assert.equal(t.citizen(id).relationship.friend,true);assert.ok(t.dashboard().journal.some(e=>e.label.startsWith('Met ')));assert.ok(t.dashboard().messages.length>1);
});
test('invalid saves are sanitized, character identity requires fictional age 10–100',()=>{
 const s=J.create({places,saved:{version:1,minute:-10,profile:{name:'\u0000',age:3,home:'unknown'},ledger:{balance:-300,entries:[{delta:1e12}]},relations:{bogus:{friend:true}}},legacyCash:20});
 assert.equal(s.minute(),480);assert.equal(s.balance(),20);assert.equal(s.dashboard().profile.age,18);assert.equal(s.dashboard().contacts.length,0);assert.equal(s.profile({name:'Fiction',age:9,home:'moh'}),false);assert.ok(s.profile({name:'Fiction',age:10,home:'kauwa'}));assert.equal(s.dashboard().profile.home,'kauwa');
});
test('invitation expires only in game time',()=>{
 const s=J.create({places});const id=s.chooseCitizen(places.moh);s.meet(id);s.talk(id,'hello');advance(s,5);s.talk(id,'hobby');s.talk(id,'friend');assert.ok(s.offer(id));s.tick(100000,'rain',true);assert.equal(s.invitation().status,'offered');advance(s,241);assert.equal(s.invitation().status,'expired');assert.equal(s.inviteAction('accept'),false);
});

test('explicit story restart clears wallet and prior mission-award lock without deleting the profile',()=>{const s=J.create({places,legacyCash:100});assert.ok(s.transaction(250,'Mission','mission:0'));assert.equal(s.transaction(250,'Duplicate','mission:0'),false);assert.ok(s.profile({name:'Test resident',age:18,home:'moh'}));s.resetStoryLedger();assert.equal(s.balance(),0);assert.equal(s.dashboard().profile.name,'Test resident');assert.equal(s.dashboard().ledger.entries.length,0);assert.ok(s.transaction(250,'New journey','mission:0'));assert.equal(s.balance(),250);});
