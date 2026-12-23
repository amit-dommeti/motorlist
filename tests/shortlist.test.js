import test from 'node:test'
import assert from 'node:assert/strict'
import {shortlist,watchEligible,watchList} from '../src/atlanta/presets.js'
import {combine} from '../src/atlanta/inventory.js'
test('six distinct exact searches, one-time migration and private target import',()=>{
 const old={id:'rz',target:20000}
 const rows=watchList([old],false,'#targets=11111-22222-33333-44444-55555-66666')
 assert.equal(new Set(rows.map(w=>w.id)).size,7)
 assert.deepEqual(rows.map(w=>w.target),[11111,22222,33333,44444,55555,66666,20000])
 assert.equal(watchList(rows,false).length,7)
 assert.deepEqual(watchList(rows.slice(1),true,'#targets=12345-12345-12345-12345-12345-12345'),rows.slice(1))
 assert.deepEqual(watchList([],false,'#targets=10000-999'),shortlist)
 assert.deepEqual(shortlist[0].filters.years,[2024,2025])
 assert.deepEqual(shortlist.map(w=>w.filters.years[0]),[2024,2023,2023,2026,2024,2026])
 assert.ok(shortlist.every(w=>w.filters.safe&&w.filters.audio.length===1&&w.filters.trim))
})
test('separate uncertain audio and reject stale, sold and conditional offers',()=>{
 for(const c of [{stale:true},{availability:'Reserved'},{availability:'Sold'},{priceStatus:'conditional'}])assert.equal(watchEligible(c,{current:true}),false)
 assert.equal(watchEligible({audio:'JBL'},{needsAudio:true}),false)
 assert.equal(watchEligible({},{needsAudio:true}),true)
})
test('only Limited hybrid gets inferred JBL, 2023 scope stays narrow',()=>{
 const c={model:'RAV4',year:2026,trim:'Limited',fuel:'Hybrid',links:[],url:'https://example.org',lat:33,lng:-84,price:1}
 const cars=[{},{trim:'XSE',fuel:'Plug-in hybrid'},{model:'NX',year:2023,trim:'350h Luxury'},{model:'NX',year:2023,trim:'350 Luxury'}].map((d,vin)=>({...c,...d,vin}))
 assert.deepEqual(combine({cars},[]).cars.map(x=>x.audio),['JBL',undefined,undefined])
})
