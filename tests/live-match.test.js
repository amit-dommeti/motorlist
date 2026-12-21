import {test} from 'node:test'
import assert from 'node:assert/strict'
import {findMatches} from '../src/match.js'
import {estimate, request} from '../src/pricing.js'
import {sample} from '../src/fixtures.js'
import {prepare} from '../src/search.js'

const offer = {
  live: true, vin: 'LOCAL', model: 'RX', year: 2025, price: 52000, seller: 'Example',
  distance: 15, sourceDays: 2, priceStatus: 'advertised', url: 'https://example.org/vehicle'
}

test('live matching starts with recent offers and honors a new budget without changing demo defaults', () => {
  const inventory = [offer, {...offer, priceStatus: 'conditional'}, {...offer, sourceDays: 8}, {...offer, risk: 'Buyback'}]
  assert.deepEqual(findMatches(inventory).matches, [offer])
  assert.equal(findMatches(inventory, {budget: '51000'}).gap, 1000)
  assert.equal(findMatches(inventory, {budget: '0'}).invalid, true)
  assert.equal(findMatches(inventory, {audio: 'verified'}).matches.length, 0)
  assert.equal(findMatches(prepare(sample().cars)).matches[0].price, 35600)
})

test('an unknown distance cannot count as local or take priority over a known distance', () => {
  const remote = {...offer, vin: 'REMOTE', distance: null, price: 41000}
  assert.deepEqual(findMatches([offer, remote]).matches, [offer])
  assert.deepEqual(findMatches([offer, remote], {radius: 10}).matches, [])
  assert.deepEqual(findMatches([offer, remote], {includeRemote: true, priority: 'distance'}).matches, [offer, remote])
})

test('a live quote identifies the exact dealer page and avoids adding mandatory dealer fees twice', () => {
  const draft = request(offer, estimate(offer, {}))
  assert.ok(draft.includes(offer.url))
  assert.match(draft, /\$52,000 including all required dealer charges/)
  assert.doesNotMatch(draft, /undefined|null/)
})
