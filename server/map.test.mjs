import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const window={};vm.runInNewContext(await readFile(new URL('../dist/map-import.js',import.meta.url),'utf8'),{window,Number,Math,Date,Array,String,JSON,Error});
test('OSM import preserves roads, footprints, rail and crossing while distinguishing estimated heights',()=>{
 const points=[{lat:26.7496,lon:83.3976},{lat:26.7497,lon:83.3976},{lat:26.7497,lon:83.3977},{lat:26.7496,lon:83.3976}];
 const elements=[...Array.from({length:100},()=>({type:'way',tags:{highway:'primary',name:'Test road'},geometry:points.slice(0,2)})),...Array.from({length:100},(_,i)=>({type:'way',tags:{building:'yes',...(i===0?{height:'12'}:{})},geometry:points})),{type:'way',tags:{railway:'rail'},geometry:points.slice(0,2)},{type:'node',tags:{railway:'level_crossing'},lat:26.7496,lon:83.3976}];
 const d=window.GKPMap.convert({elements});assert.equal(d.roads.length,100);assert.equal(d.buildings.length,100);assert.equal(d.rails.length,1);assert.equal(d.crossings.length,1);assert.equal(d.meta.heights,1);assert.equal(d.meta.estimate,99);assert.equal(d.buildings[0][0],12)
});
test('map import rejects empty or unrelated data',()=>assert.throws(()=>window.GKPMap.convert({elements:[]})));
