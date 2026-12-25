import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { estimates } from '../static/luxury-data.js'

test('luxury chart covers both price bases with distinct, balanced configurations', () => {
  assert.equal(estimates.original.length, 41)
  assert.equal(estimates.used.length, 15)
  for (const rows of Object.values(estimates)) {
    const keys = new Set()
    for (const row of rows) {
      const { year, make, model, trim, price, vehicle, comfort, brand, luxury, share } = row
      const key = [year, make, model, trim].join(' ')
      assert.ok(!keys.has(key), key)
      keys.add(key)
      assert.ok(price > 0 && vehicle > 0 && comfort >= 0 && brand >= 0, key)
      assert.equal(vehicle + comfort + brand, price, key)
      assert.equal(luxury, comfort + brand, key)
      assert.equal(share, luxury / price, key)
    }
  }
})

test('a used estimate and an original equipped price keep their own luxury shares', () => {
  const rx = estimates.original.find(r => r.year === 2025 && r.model === 'RX 350h')
  const nx = estimates.used.find(r => r.year === 2024 && r.model === 'NX 450h+')
  const rav = estimates.original.find(r => r.price === 50065)
  assert.deepEqual([rx.luxury, nx.luxury, rav.luxury], [17990, 4100, 4120])
  assert.deepEqual([rx, nx, rav].map(r => Math.round(r.share * 100)), [28, 9, 8])
  assert.equal(rav.brand, 0)
})

test('the Atlanta and pricing pages link to the static chart under the Pages subpath', () => {
  for (const path of ['src/atlanta/page.jsx','value.html']) {
    assert.match(readFileSync(path,'utf8'), /\.\/luxury\.html/)
  }
  const html = readFileSync('static/luxury.html','utf8')
  assert.match(html, /href="\.\/value\.html"/)
  assert.match(html, /src="\.\/luxury\.js"/)
  assert.match(html, /href="\.\/luxury\.css"/)
})
