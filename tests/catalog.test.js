import {proof} from './history-fixture.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog, reconcile, trackerSearches} from '../src/catalog.js'
import {search, arrange, rank} from '../src/search.js'

const now = Date.parse('2026-12-21T14:00:00Z')
const checkedAt = new Date(now).toISOString()
const car = {
  vin:'JTJCJMGA8R2019393', seller:'Example', city:'Atlanta', state:'GA', model:'RX',
  trim:'450h+ Luxury', year:2024, price:57500, condition:'CPO', certification:'L/Certified',
  fuel:'Plug-in hybrid', drive:'AWD', miles:20000, checkedAt, sourceAgeDays:0,
  priceStatus:'verified', trackerStatus:'qualified', historyStatus:'clean',historyEvidence:proof('JTJCJMGA8R2019393',checkedAt),
  availability:'Advertised in stock', audio:'Mark Levinson', audioEvidence:'Build sheet',
  url:'https://example.org/vehicle', photos:['https://example.org/stock-photo.jpg','https://example.org/actual.jpg'],
}
const snap = (listings, feed='rx', updatedAt=checkedAt) => ({feed,data:{listings, updatedAt}})
const build = listings => catalog([snap(listings)],now).inventory

test('live rows reuse inventory filters, evidence and tracker searches without demo data', () => {
  const [c] = build([car])
  assert.equal(c.live,true)
  assert.equal(c.qualified,true)
  assert.deepEqual(c.photos,['https://example.org/actual.jpg'])
  assert.equal(c.links[0].url,car.url)
  assert.equal(c.rate,5)
  assert.equal(c.opportunities[0].label,'Factory CPO')
  assert.equal(search([c],{opportunities:['cpo'],tracker:'matches',photo:true, q:'Levinson'}).length,1)
  assert.equal(search([c],trackerSearches.find(w=>w.id==='rx').filters).length,1)
  assert.equal(arrange([{...c,rank:rank(c)}],'Recommended')[0].vin,c.vin)
})

test('out-of-area listings remain visible to the tracker, compare and saved views', () => {
  const rows = build([{...car, state:'TX',city:'Houston'}])
  assert.equal(search(rows).length,0)
  assert.equal(search(rows,{online:true}).length,1)
  assert.equal(search(rows,{},[car.vin])[0].vin, car.vin)
  assert.equal(search(rows,trackerSearches[2].filters)[0].distance,null)
})

test('a new broad price keeps tracker membership but does not inherit qualification', () => {
  const update = {...car, price:60000, trackerStatus:null, checkedAt:new Date(now+1000).toISOString()}
  const result = catalog([snap([car]),snap([update],'other')],now)
  assert.equal(result.inventory.length,1)
  const [c] = result.inventory
  assert.equal(c.price,60000)
  assert.equal(c.qualified,false)
  assert.equal(search([c],trackerSearches[2].filters).length,1)
})

test('refresh preserves previous data on partial failures but honors empty newer feeds', () => {
  const before = [snap([car]),snap([],'other')]
  assert.deepEqual(reconcile(before, [snap([],'rx','2026-12-19')]),before)
  assert.equal(reconcile(before,[snap([],'rx','2026-12-22')])[0].data.listings.length,0)
})

test('unverified offers and aging sources never set a live price grade', () => {
  const market = Array.from({length:4}, (_,i)=>{
    const vin=car.vin.slice(0,15)+'2'+i
    return {...car,vin,historyEvidence:proof(vin,checkedAt),price:65000,seller:'Seller '+i}
  })
  assert.equal(build([car,...market])[0].rate,0)
  for (const patch of [{sourceAgeDays:8},{distance:210},{historyStatus:null},{priceStatus:'conditional'},{audio:null}]) {
    assert.equal(build([car,...market.map(c=>({...c,...patch}))])[0].rate,5)
  }
})

test('observations support the original price history chart and only show a real drop', () => {
  const [c] = build([{...car, priceHistory:[{date:'2026-12-18',price:60000}]}])
  assert.equal(c.priceChange,-2500)
  assert.equal(c.priceHistory.at(-1)[1],car.price)
  assert.equal(search([c],{opportunities:['drop']}).length,1)
})
