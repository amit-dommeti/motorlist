import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {combine,decodeInventory} from '../src/atlanta/inventory.js'
import {grade} from '../src/atlanta/market.js'
import {exactRZ,normalize,qualifies} from '../src/live-feed.js'
import rz from '../data/rz.json' with {type:'json'}
const json = name=>JSON.parse(readFileSync('data/'+name+'.json'))
const feeds=['rx','used','new','other','rz','shortlist'].map(feed=>({feed,data:json(feed)}))
const d=await decodeInventory(new Response(readFileSync('data/atlanta.json.gz')))
const rows=combine(d,feeds).cars
test('local VINs, real sources and geographic scope survive the inventory merge',()=>{
 assert.equal(new Set(rows.map(x=>x.vin)).size,rows.length)
 assert.ok(rows.length>=250)
 assert.ok(rows.every(x=>/^[A-HJ-NPR-Z0-9]{17}$/.test(x.vin)&&x.distance<=150&&x.price>0&&x.links.length&&x.links.every(l=>l.url.startsWith('https://'))))
 assert.ok(rows.every(x=>x.model==='RZ'?exactRZ(x):x.model==='RAV4'?x.year===2026:['RX','NX'].includes(x.model)&&(x.year>=2024||x.year===2023&&/\b350h\b/i.test(x.trim))))
 assert.ok(rows.every(x=>x.images.every(y=>y.startsWith('https://')&&!/placeholder|stock_photo/i.test(y))))
 assert.ok(grade(rows).filter(x=>x.stale||x.priceStatus==='conditional').every(x=>x.rate>=5))
})
test('350e matches need explicit wheels. Other RZ grades and audio claims are rejected',()=>{
 const c={vin:'JTJBDADB1TA001295',year:2026,model:'RZ',trim:'350e',fuel:'Electric',drive:'FWD',wheelSize:18,wheelEvidence:'235/60R18',price:42600,condition:'CPO',url:'https://example.com',checkedAt:'2026-12-21T12:00:00Z',sourceAgeDays:0}
 for(const patch of [{wheelSize:20},{wheelEvidence:''},{wheelEvidence:'premium'},{audio:'Mark Levinson'},{year:2025},{trim:'450e'},{drive:'AWD'}]) assert.equal(normalize({...c,...patch},'rz'),null)
 assert.ok(exactRZ({...c,trim:'350e Premium'}))
 assert.equal(qualifies({...c,availability:'Advertised in stock',priceStatus:'verified',trackerStatus:'qualified',historyStatus:'clean'},Date.parse(c.checkedAt)),true)
 assert.ok(rz.listings.every(exactRZ))
 for(const r of rows.filter(x=>x.model==='RZ'))assert.ok(!r.audio&&r.range===301&&r.wheelSize===18)
})
test('fallback and current files use the same public schema',async()=>{
 const decoded=await decodeInventory(new Response(JSON.stringify(d)))
 assert.equal(decoded.updated,d.updated)
 await assert.rejects(()=>decodeInventory(new Response('{}')))
 assert.equal(combine(d,[]).cars.length,d.cars.length)
})
