import test from 'node:test'
import assert from 'node:assert/strict'
import {shortlist,watchEligible,watchList,ravPlug} from '../src/atlanta/presets.js'
import {combine} from '../src/atlanta/inventory.js'
test('six distinct exact searches, one-time migration and private target import',()=>{
 const old={id:'rz',target:20000}
 const rows=watchList([old],false,'#targets=11111-22222-33333-44444-55555-66666')
 assert.equal(new Set(rows.map(w=>w.id)).size,7)
 assert.deepEqual(rows.map(w=>w.target),[11111,22222,33333,44444,55555,66666,20000])
 assert.equal(watchList(rows,false).length,7)
 assert.deepEqual(watchList(rows.slice(1),true,'#targets=12345-12345-12345-12345-12345-12345'),rows.slice(1))
 assert.deepEqual(watchList([],false,'#targets=10000-999'),shortlist)
 assert.deepEqual(shortlist.map(w=>w.filters.years),[[2024,2025],[2023],[2023],[2026],[2024],[]])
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

import {nxLuxury,installNxLuxury,hasOption,needsNxOptions} from '../src/atlanta/presets.js'
test('the two-year NX search preserves the original watches, edits, targets and deletions',()=>{
 const before=watchList([],false,'#targets=41000-42000-43000-44000-45000-46000')
 const rows=installNxLuxury(before,false)
 assert.deepEqual(rows.slice(1),before)
 assert.equal(rows[0],nxLuxury)
 assert.deepEqual(rows[0].filters.years,[2023,2024])
 assert.equal(rows[0].filters.trim,'350h Luxury')
 assert.equal(+rows[0].filters.odometer,34999)
 assert.equal(+rows[0].filters.radius,150)
 assert.equal(rows[0].filters.power[0],'Hybrid')
 assert.equal(rows[0].target,undefined)
 const edited=[{...rows[0],label:'Custom',target:40000},...before]
 assert.equal(installNxLuxury(edited,false),edited)
 assert.equal(installNxLuxury(before,true),before)
})
test('the NX needs four distinct options and ignores generic sensors or moonroof',()=>{
 const c={audio:'Mark Levinson',features:['Panorama Glass Moonroof','Panoramic View Monitor','Advanced Park with Remote Park']}
 const passes=x=>!needsNxOptions(x)&&watchEligible(x,nxLuxury.filters)
 assert.ok(passes(c))
 assert.ok(passes({...c,features:['Panoramic Slide Moonroof/Sunroof','360° camera','Advanced Park']}))
 assert.ok(!passes({...c,audio:null}))
 for(const features of [['Panoramic View Monitor','Advanced Park','Power moonroof'],['Panoramic roof','Backup Camera','Advanced Park'],['Panorama Glass Roof','360 camera','Intuitive Parking Assist'],['Panoramic roof','360 camera','Advanced Park unconfirmed']]){
  assert.ok(!passes({...c,features}))
  assert.ok(watchEligible({...c,features},{current:true,needsOptions:true}))
 }
 assert.ok(!watchEligible(c,{needsOptions:true}))
 assert.ok(!hasOption({features:['Panoramic View Monitor']},'Panoramic roof'))
 assert.ok(!passes({...c,availability:'Off market'}))
 assert.ok(!passes({...c,stale:true}))
})

test('RAV4 plug-in XSE admits later years without changing saved limits or other watches',()=>{
 const {filters}=ravPlug
 assert.deepEqual(filters.models,['RAV4'])
 assert.deepEqual(filters.power,['Plug-in hybrid'])
 assert.deepEqual(filters.drive,['AWD'])
 assert.deepEqual(filters.audio,['JBL'])
 assert.equal(filters.trim,'XSE')
 assert.equal(filters.radius,'150')
 const old={id:'rav-plug',label:'2026 RAV4 XSE plug-in · JBL',filters:{...filters,years:[2026]}}
 const custom={...old,label:'Weekend',target:35000,filters:{...old.filters,radius:'95'}}
 assert.deepEqual(watchList([old],true),[ravPlug])
 const saved=watchList([custom,shortlist[3]],true)
 assert.deepEqual(saved,[{...custom,filters:{...custom.filters,years:[]}},shortlist[3]])
 assert.deepEqual(watchList(saved,true),saved)
 assert.equal(watchList([old],false).filter(w=>w.id===old.id).length,1)
 assert.deepEqual(watchList([],true),[])
})
test('regional RAV4 inventory starts at the redesign and has no fixed upper bound',()=>{
 const car={model:'RAV4',trim:'XSE',fuel:'Plug-in hybrid',links:[],url:'https://example.org',lat:33.9,lng:-84.4,price:1}
 const cars=[2025,2026,2027,2028,null].map((year,vin)=>({...car,vin,year}))
 assert.deepEqual(combine({cars},[]).cars.map(c=>c.year),[2026,2027,2028])
})
