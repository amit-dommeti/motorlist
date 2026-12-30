import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {combine} from '../src/atlanta/inventory.js'
import {grade,rates,stealCeiling} from '../src/atlanta/market.js'
import {verifiedHistory,historyURL} from '../src/history.js'
import {feeds,mergeSnapshots,qualifies,priceRating} from '../src/live-feed.js'
import {rating} from '../src/market.js'
import {proof} from './history-fixture.js'
import flags from '../data/history-flags.json' with {type:'json'}

const now=Date.parse('2026-12-30T10:00:00Z')
const checkedAt=new Date(now).toISOString()
function car(i,changes={}) {
  const vin='JTJCJMGA8R201939'+i
  return {vin,year:2026,condition:'Used',model:'RX',trim:'350 Premium',drive:'AWD',fuel:'Gas',seller:'Shop '+i,
    lat:33.82,lng:-84.37,city:'Atlanta',state:'GA',distance:1,url:'https://example.org/'+vin,links:[],
    msrp:50000,price:i?45000:40000,priceStatus:'verified',availability:'Advertised in stock',
    checkedAt,observedAt:checkedAt,sourceAgeDays:0,miles:18000,certification:'Manufacturer',
    historyStatus:'clean',historyEvidence:proof(vin,checkedAt),...changes}
}
const group=changes=>[0,1,2,3,4,5].map(i=>car(i,changes))
const snap=(row,feed='other')=>({feed,data:{listings:[row],updatedAt:row.checkedAt}})
const check=(patch,changes={})=>{
  const rows=group(changes)
  Object.assign(rows[0],patch)
  return grade(rows,now)[0]
}

for (const model of ['RAV4','NX','RX','RZ']) for (const condition of ['Used','CPO','New']) {
  test(model+' '+condition+' requires positive history verification before STEAL',()=>{
    const options={model,condition,wheelSize:18}
    const verified=check({},options)
    assert.equal(rates[verified.rate],'STEAL')
    assert.equal(stealCeiling(verified,0,now),41400)
    const unknown=check({historyEvidence:undefined,title:'Clean',accidents:0,accidentReported:false},options)
    assert.equal(rates[unknown.rate],'History pending')
    assert.equal(stealCeiling(unknown,0,now),null)
    assert.equal(check({risk:'Title issue'},options).rate,6)
  })
}
test('partial, stale, mismatched or untrusted reports never grant STEAL',()=>{
  const c=car(0)
  for(const patch of [{vin:car(1).vin},{cleanTitle:null},{noDamage:undefined},{noAccidents:'true'},
    {url:'http://www.autocheck.com/report'}, {url:'https://cars.com.example.org/detail'},
    {url:car(1).historyEvidence.url},{provider:'seller'}, {checkedAt:'unknown'},
    {checkedAt:new Date(now+1).toISOString()}, {checkedAt:new Date(now-7*864e5-1).toISOString()}]){
    const historyEvidence={...c.historyEvidence,...patch}
    assert.equal(check({historyEvidence}).rate,7,JSON.stringify(patch))
  }
  assert.equal(check({historyStatus:'unknown'}).rate,7)
  assert.equal(check({msrp:40000},{condition:'New'}).rate,1)
  assert.equal(check({priceStatus:'conditional'}).rate,5)
  assert.equal(check({stale:true}).rate,5)
})
test('adverse evidence beats clean claims and is excluded from benchmarks',()=>{
  for(const patch of [{title:'Rebuilt'},{title:'Issue reported'},{historyStatus:'flagged'},{accidents:1},
    {accidentReported:true},{damageReported:true},{frameDamage:true},{branded:true},{odometerDiscrepancy:true},{lemon:true},{totalLoss:true},
    {historyFlags:['Salvage']},{opportunities:[{id:'buyback',detail:'Repurchase'}]},
    {opportunities:[{id:'damage',detail:'Dealer disclosure'}]},{recalls:'Open recalls reported'},
    {historyEvidence:{...car(0).historyEvidence,noDamage:false}}]){
    const rows=group()
    Object.assign(rows[0],patch)
    const [flag,peer]=grade(rows,now)
    assert.equal(flag.rate,6,JSON.stringify(patch))
    assert(!peer.peers.includes(flag))
    assert.equal(flag.median,null)
  }
})
test('same VIN in different sources retains warnings regardless of price order',()=>{
  for(const newer of [1,-1]){
    const warning=car(0,{checkedAt:new Date(now+newer).toISOString(),historyStatus:'flagged',risk:true})
    const feeds=[snap(car(0),'rx'),snap(warning)]
    assert(mergeSnapshots(feeds)[0].risk)
    assert(combine({cars:[car(0)]},feeds).cars[0].risk)
    assert(combine({cars:[warning]},[snap(car(0))]).cars[0].risk)
  }
  const unknown=car(0,{historyEvidence:null,historyStatus:'unknown'})
  assert(verifiedHistory(combine({cars:[unknown]},[snap(car(0))]).cars[0],now))
})
test('alternate ratings, tracker and calculator also reject unsupported clean claims',()=>{
  const invalid=car(0,{historyEvidence:null,priceStatus:'verified',audio:'JBL',audioEvidence:'sticker',trackerStatus:'qualified'})
  assert(!qualifies(invalid,now))
  assert.notEqual(priceRating(invalid,group(),now).label,'STEAL')
  assert.notEqual(rating({...invalid,median:45000},0,now),0)
  assert.equal(priceRating(car(0),group(),now).label,'STEAL')
})
test('all known VIN warnings survive a contradictory report, and sold offers stay out',()=>{
  for(const [vin,flag] of Object.entries(flags)){
    const c=car(0,{vin,historyEvidence:proof(vin,checkedAt)})
    assert.equal(check(c).rate,6)
    assert.equal(historyURL(c),flag.url)
    if(flag.soldSeller){
      const sold={...c,seller:flag.soldSeller}
      assert.equal(combine({cars:[sold]},[snap(sold)]).cars.length,0)
      assert.equal(combine({cars:[c]},[]).cars.length,1)
    }
  }
})
test('every published steal is backed by a current report for that VIN',()=>{
  const d=JSON.parse(gunzipSync(readFileSync('data/atlanta.json.gz')))
  const inputs=feeds.map(feed=>({feed,data:JSON.parse(readFileSync('data/'+feed+'.json'))}))
  for(const c of grade(combine(d,inputs).cars)){
    if(c.rate!==0)continue
    assert(verifiedHistory(c),c.vin)
    assert.equal(c.historyEvidence.vin,c.vin)
    assert(c.diff>=3000 && c.pct>=.08 && !c.risk && !c.stale)
    assert(c.peers.every(p=>!p.risk))
  }
})
