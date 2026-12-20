import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../src/fixtures.js'
import {grade, rating, rates, threshold, cost} from '../src/market.js'
import {prepare, search, arrange, rank} from '../src/search.js'
import {estimate, request} from '../src/pricing.js'

const inventory = prepare(sample().cars)
const first = inventory[0]
const segment = () => sample().cars.slice(0,5)

test('a listing cannot set its own benchmark or borrow a flagged price', () => {
  assert.equal(first.median, 44000)
  assert.deepEqual(first.peers.map(cost), [42500, 43100, 44000, 45100, 45950])
  assert.equal(first.diff, 4200)
  assert.equal(inventory[6].price, 36100)
  assert.equal(rates[inventory[6].rate], 'Check history')
  assert.equal(inventory[6].median, null)
})

test('the fee scenario can change the outcome without rewriting the ask', () => {
  assert.equal(threshold(first), 40480)
  assert.equal(rates[rating(first, 680)], 'STEAL')
  assert.equal(rates[rating(first, 681)], 'Good deal')
  assert.equal(rates[rating(first, 1000)], 'Good deal')
  assert.equal(rates[rating(first, 3000)], 'Fair price')
  assert.equal(first.price, 39800)
  assert.equal(first.rate, 0)
})

test('the discount must clear the percentage and dollar gates, with delivery included', () => {
  const used = {...first, condition:'Used', median:30000, price:27000}
  assert.equal(rating(used), 0)
  assert.equal(rating({...used, shipping:1}), 1)
  assert.equal(threshold(used, 150), 26850)
  const newCar = {...first, msrp:39800}
  assert.equal(threshold(newCar), 39799)
  assert.equal(rating(newCar), 1)
  assert.equal(threshold({...newCar, msrp:null}), null)
  assert.equal(rating({...newCar, msrp:null}), 1)
})

test('the midpoint of four eligible peers is the average of the middle pair', () => {
  const [offer] = grade(segment())
  assert.equal(offer.median, (43100 + 44000) / 2)
})

test('fewer than four peers, one seller or a pickup-only offer suppress the badge', () => {
  const rows = segment()
  assert.equal(grade(rows.slice(0,4))[0].rate, 5)
  assert.equal(grade(rows.map(c=>({...c, seller:'Only'})))[0].rate, 5)
  rows[1].pickupOnly = true
  assert.equal(grade(rows)[0].rate, 5)
  assert.equal(grade(rows)[1].rate, 5)
})

test('a duplicate ID or invalid price fails before rating', () => {
  const rows = segment()
  assert.throws(() => grade([...rows, rows[0]]), /one offer/)
  assert.throws(() => grade([{...rows[0], price:0}]), /positive/)
})

test('certification programs and the 15,000-mile boundary are independent gates', () => {
  const rows = segment().map(c=>({...c, condition:'CPO', certification:'Factory', miles:10000}))
  rows[1].miles = 25000
  assert.notEqual(grade(rows)[0].rate, 5)
  rows[1].miles++
  assert.equal(grade(rows)[0].rate, 5)
  rows[1].miles = 10000
  for (const program of ['Independent', null]) {
    rows[1].certification = program
    assert.equal(grade(rows)[0].rate, 5)
  }
})

test('an equipment filter narrows the shortlist without moving the median', () => {
  const filters = {power:['Plug-in hybrid'], audio:['JBL']}
  const hits = search(inventory, filters)
  assert.ok(hits.length > 1)
  const verified = search(inventory, {...filters, proof:true})
  assert.ok(verified.length < hits.length)
  assert.deepEqual(verified.map(c=>c.vin), ['DEMO-001','DEMO-004'])
  const [one] = search(inventory, {...filters, proof:true, max:40000})
  assert.equal(one.median, 44000)
  assert.equal(one.peers.length, 5)
})

test('recommended rotates between models while a price sort remains strict', () => {
  const ranked = search(inventory).map(c=>({...c, rank:rank(c)}))
  assert.equal(ranked.length, 39)
  assert.equal(search(inventory,{online:true}).length, 40)
  const recommended = arrange(ranked, 'Recommended')
  assert.deepEqual(recommended.slice(0,3).map(x=>x.model), ['RAV4','NX','RX'])
  assert.equal(recommended[0].vin, 'DEMO-001')
  const cheapest = arrange(search(ranked,{models:['RAV4']}), 'Lowest price')[0]
  assert.equal(cheapest.vin, 'DEMO-007')
  assert.equal(cheapest.rate, 6)
})

test('the calculator handles missing terms, zero interest and a fully covered loan', () => {
  assert.equal(estimate(first,{}).monthly, null)
  const terms = {fees:200, tax:5, shipping:10, down:6000, apr:0, term:60}
  const x = estimate(first, terms)
  assert.equal(x.total, 42000)
  assert.equal(x.principal, 36000)
  assert.equal(x.monthly, 600)
  assert.equal(x.interest, 0)
  assert.equal(estimate(first,{...terms,down:45000}).monthly, 0)
  const financed = estimate(first,{...terms,apr:6})
  assert.equal(financed.monthly.toFixed(2),'695.98')
})

test('the quote draft uses a lower alternate ask and requests documentation', () => {
  const car = {...first, sticker:false, links:[{price:39000, label:'Marketplace'}]}
  const draft = request(car,estimate(car,{}))
  assert.match(draft,/Could you do \$39,000/)
  assert.match(draft,/window sticker or build sheet/)
})
