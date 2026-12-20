import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../src/fixtures.js'
import {prepare, proof} from '../src/search.js'
import {cost} from '../src/market.js'
import {findMatches} from '../src/match.js'
import {listingUrl, readFees} from '../src/fees.js'

const cars = prepare(sample().cars)

test('the lowest delivered price can differ from the biggest local discount', () => {
  const before = structuredClone(cars)
  const cheapest = findMatches(cars)
  assert.equal(cheapest.matches.length, 5)
  assert.ok(cheapest.matches.every(proof))
  assert.equal(cheapest.matches[0].vin, 'DEMO-030')
  assert.equal(cheapest.minimum, 35600)
  const best = findMatches(cars, {priority:'discount'})
  assert.equal(best.matches[0].vin, 'DEMO-001')
  assert.equal(best.matches[0].median, 44000)
  assert.equal(best.matches[0].diff, 4200)
  assert.equal(cost(best.matches[0]) - best.minimum, 4200)
  assert.deepEqual(cars, before)
})

test('location breaks ties on price and price breaks ties on distance', () => {
  const matches = findMatches(cars, {priority:'distance'}).matches
  assert.deepEqual(matches.slice(0,3).map(c=>c.vin), ['DEMO-001','DEMO-030','DEMO-008'])
  const equalPrice = matches.map(c=>({...c, price:40000, shipping:0}))
  const reranked = findMatches(equalPrice.reverse()).matches
  assert.deepEqual(reranked.map(c=>c.distance), [5.2, 8.1, 8.1, 25.5, 25.5])
  // When both price and distance tie, stable vehicle IDs decide the order.
  assert.deepEqual(reranked.map(c=>c.vin), ['DEMO-001','DEMO-008','DEMO-030','DEMO-004','DEMO-020'])
})

test('a budget miss keeps the chosen requirements and reports the exact shortfall', () => {
  const options = {fuel:'Plug-in hybrid',budget:'37000'}
  const result = findMatches(cars, options)
  assert.deepEqual(result.matches, [])
  assert.equal(result.gap, 2800)
  assert.equal(result.minimum, 39800)
  const raised = findMatches(cars, {...options, budget:String(result.minimum)})
  assert.deepEqual(raised.matches.map(c=>c.vin), ['DEMO-001'])
  assert.equal(raised.gap, 0)
})

test('even a flexible audio search excludes flags, remote pickup and unlisted options', () => {
  const rows = findMatches(cars, {audio:'listed',budget:90000}).matches
  assert.ok(rows.some(c=>!proof(c)))
  assert.ok(rows.every(c=>c.audio && !c.risk && !c.pickupOnly))
  const all = findMatches(cars,{audio:'any',budget:90000}).matches
  assert.equal(all.length, 38)
  assert.ok(all.some(c=>!c.audio))
  assert.ok(all.every(c=>!c.risk && !c.pickupOnly))
})

test('a delivery fee counts once at the exact budget boundary', () => {
  const car = cars.find(c=>c.vin === 'DEMO-006')
  const under = findMatches([car], {budget:45949,audio:'any'})
  assert.equal(under.gap, 1)
  assert.equal(under.matches.length,0)
  assert.equal(findMatches([car], {budget:45950,audio:'any'}).matches.length,1)
})

test('unrated and overpriced cars cannot claim a discount', () => {
  const result = findMatches([cars[37],cars[29]], {priority:'discount',budget:50000,audio:'any'})
  assert.equal(result.fallback, true)
  assert.equal(result.matches[0].vin, 'DEMO-030')
  assert.equal(result.matches[1].median, null)
})

test('an impossible request and an invalid budget both avoid suggesting a false minimum', () => {
  const result = findMatches([cars[6]])
  assert.equal(result.minimum,null)
  assert.equal(result.gap,null)
  for (const budget of ['', '0', '-2', '20.3', 'NaN', '1e5', '1000000']) {
    assert.equal(findMatches(cars,{budget}).invalid,true)
  }
})

test('listing scenarios preserve the finder link and other search parameters', () => {
  const start = 'https://example.org/motorlist/?match=1&audio=jbl'
  const linked = new URL(listingUrl(start, 'DEMO-001', 1000), start)
  assert.equal(readFees(linked, 'DEMO-001'), 1000)
  assert.equal(new URL(listingUrl(linked, ''),start).href, start)
})
