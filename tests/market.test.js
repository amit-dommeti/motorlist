import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../src/fixtures.js'
import {grade, rating, rates, threshold, cost} from '../src/market.js'
import {prepare, search, arrange, rank} from '../src/search.js'
import {feeRequest, listingUrl, offerWithFees, readFees} from '../src/fees.js'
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

test('a fee link round-trips the full price example while preserving filter state', () => {
  const base = 'https://example.org/motorlist/?fuel=phev&audio=jbl&proof=sticker'
  const linked = new URL(listingUrl(base, first.vin, 1000), base)
  assert.equal(linked.href, base + '&fees=1000#DEMO-001')
  assert.equal(readFees(linked, first.vin), 1000)
  assert.equal(readFees(linked, 'DEMO-002'), 0)
  assert.equal(new URL(listingUrl(linked, first.vin), linked).href, base + '#DEMO-001')
  assert.equal(new URL(listingUrl(linked, 'DEMO-002'), linked).href, base + '#DEMO-002')
  assert.equal(new URL(listingUrl(linked, ''), linked).href, base)
})

test('malformed fees never enter the calculator or trigger a counteroffer', () => {
  for (const raw of ['-1', '6001', 'NaN', '1e3', '0x10', 'abc', '', '1.5']) {
    const url = 'https://example.org/motorlist/?fees=' + raw + '#DEMO-001'
    assert.equal(readFees(url, first.vin), 0)
  }
  assert.equal(readFees('https://example.org/motorlist/?fees=6000#DEMO-001', first.vin), 6000)
})

test('the proposed reduction returns the offer exactly to the STEAL ceiling', () => {
  const quote = offerWithFees(first, 1000)
  assert.deepEqual(quote, {
    original:39800, total:40800, fees:1000, ceiling:40480,
    margin:-320, cut:320, counter:39480, rate:1
  })
  assert.equal(rating({...first, price:quote.counter}, quote.fees), 0)
  assert.equal(rating({...first, price:quote.counter + 1}, quote.fees), 1)
  assert.match(feeRequest(first, quote), /by \$320 to \$39,480/)
  assert.match(feeRequest(first, quote), /\$40,480, including \$1,000 in dealer fees/)
  assert.equal(feeRequest(first, offerWithFees(first, 680)), '')
  assert.equal(offerWithFees(first, 681).cut, 1)
  assert.equal(offerWithFees(first, 0).margin, 680)
})

test('delivery is counted exactly once in both the draft and the ceiling', () => {
  const car = {...first, shipping:350}
  const quote = offerWithFees(car, 1000)
  assert.equal(quote.cut, 670)
  assert.equal(quote.counter + car.shipping + quote.fees, quote.ceiling)
  assert.match(feeRequest(car, quote), /\$1,000 in dealer fees and \$350 for delivery/)
  assert.equal(estimate(car, {price:quote.counter, fees:quote.fees}).total, quote.ceiling)
})

test('insufficient evidence never produces a numeric counteroffer', () => {
  for (const car of [{...first, msrp:null}, {...first, median:null}, inventory[6], inventory[39]]) {
    const quote = offerWithFees(car, 1000)
    assert.equal(quote.ceiling, null)
    assert.equal(quote.counter, null)
    assert.equal(feeRequest(car, quote), '')
  }
})
