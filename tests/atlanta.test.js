import {proof} from './history-fixture.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {combine,decodeInventory} from '../src/atlanta/inventory.js'
import {watchEligible} from '../src/atlanta/presets.js'
import {cityRange,grade} from '../src/atlanta/market.js'
import {marketRZ,exactRZ,normalize,qualifies} from '../src/live-feed.js'
import rz from '../data/rz.json' with {type:'json'}
const json = name=>JSON.parse(readFileSync('data/'+name+'.json'))
const feeds=['rx','used','new','other','rz','rz-market','shortlist'].map(feed=>({feed,data:json(feed)}))
const d=await decodeInventory(new Response(readFileSync('data/atlanta.json.gz')))
const rows=combine(d,feeds).cars
test('local VINs, real sources and geographic scope survive the inventory merge',()=>{
 assert.equal(new Set(rows.map(x=>x.vin)).size,rows.length)
 assert.ok(rows.length>=250)
 assert.ok(rows.every(x=>/^[A-HJ-NPR-Z0-9]{17}$/.test(x.vin)&&x.distance<=150&&x.price>0&&x.links.length&&x.links.every(l=>l.url.startsWith('https://'))))
 assert.ok(rows.every(x=>x.model==='RZ'?marketRZ(x):x.model==='RAV4'?x.year>=2026:['RX','NX'].includes(x.model)&&(x.year>=2024||x.year===2023&&/\b350h\b/i.test(x.trim))))
 assert.ok(rows.every(x=>x.images.every(y=>y.startsWith('https://')&&!/placeholder|stock_photo/i.test(y))))
 assert.ok(grade(rows).filter(x=>x.stale||x.priceStatus==='conditional').every(x=>x.rate>=5))
})
test('350e matches need explicit wheels. Other RZ grades and audio claims are rejected',()=>{
 const c={vin:'JTJBDADB1TA001295',year:2026,model:'RZ',trim:'350e',fuel:'Electric',drive:'FWD',wheelSize:18,wheelEvidence:'235/60R18',price:42600,condition:'CPO',url:'https://example.com',checkedAt:'2026-12-21T12:00:00Z',sourceAgeDays:0}
 for(const patch of [{wheelSize:20},{wheelEvidence:''},{wheelEvidence:'premium'},{audio:'Mark Levinson'},{year:2025},{trim:'450e'},{drive:'AWD'}]) assert.equal(normalize({...c,...patch},'rz'),null)
 assert.ok(exactRZ({...c,trim:'350e Premium'}))
 assert.equal(qualifies({...c,availability:'Advertised in stock',priceStatus:'verified',trackerStatus:'qualified',historyStatus:'clean',historyEvidence:proof(c.vin,c.checkedAt)},Date.parse(c.checkedAt)),true)
 assert.ok(rz.listings.every(exactRZ))
 for(const r of rows.filter(x=>watchEligible(x,{exactRZ:true})))assert.ok(exactRZ(r)&&r.range===301&&r.wheelSize===18)
})
test('fallback and current files use the same public schema',async()=>{
 const decoded=await decodeInventory(new Response(JSON.stringify(d)))
 assert.equal(decoded.updated,d.updated)
 await assert.rejects(()=>decodeInventory(new Response('{}')))
 assert.equal(combine(d,[]).cars.length,d.cars.length)
})
test('RZ market keeps older and newer EV grades separate from the 18-inch watch',()=>{
 const car={vin:'JTJAAAAB7PA015927',year:2023,model:'RZ',trim:'450e Luxury',drive:'AWD',fuel:'Electric',condition:'Used',price:31000,seller:'Example',url:'https://example.com/listing',lat:34.04,lng:-84.32,checkedAt:new Date().toISOString(),sourceAgeDays:0,photos:[],wheelSize:20,wheelEvidence:'20-inch wheels',audio:'Mark Levinson',audioEvidence:'VIN equipment list'}
 const snap=c=>[{feed:'rz-market',data:{listings:[c]}}]
 const market=(patch={})=>combine({cars:[]},snap({...car,...patch})).cars
 const [first]=market()
 assert.equal(first.audio,'Mark Levinson')
 assert.equal(cityRange(first),'118 mi')
 assert.ok(!watchEligible(first,{exactRZ:true}))
 assert.equal(cityRange(market({wheelSize:null,wheelEvidence:null})[0]),null)
 assert.equal(cityRange(market({year:2024,trim:'300e Premium',drive:'FWD'})[0]),'134 mi')
 for(const patch of [{lat:39},{year:2022},{trim:'300e'},{fuel:'Gas'},{pickupOnly:true},{availability:'Sold'}])assert.equal(market(patch).length,0)
 const region={...car,price:30000,observedAt:car.checkedAt,images:[],links:[{url:car.url,price:30000}],wheelSize:null,wheelEvidence:null,audio:null}
 const mixed=combine({cars:[region]},snap(car)).cars
 assert.equal(mixed.length,1)
 assert.equal(mixed[0].wheelSize,20)
 assert.equal(mixed[0].audio,'Mark Levinson')
 assert.equal(combine({cars:[{...region,lat:39,distance:1}]},[]).cars.length,0)
})
