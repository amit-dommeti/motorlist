import { estimates } from './luxury-data.js'

const id = name => document.getElementById(name)
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0
})
const money = value => dollars.format(value)
const basisButtons = document.querySelectorAll('[data-basis]')
const selected = new Set()
const sortBy = {
  high: (a, b) => b.share - a.share,
  low: (a, b) => a.share - b.share,
  dollars: (a, b) => b.luxury - a.luxury,
  price: (a, b) => a.price - b.price,
  model: (a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model) || b.year - a.year
}
let basis = 'original'
let comparing = false

function updateActions() {
  const size = selected.size
  id('tip').hidden = size > 0
  id('clear').hidden = id('only').hidden = !size
  id('only').textContent = comparing ? 'Back to results' : 'Show selected (' + size + ')'
  id('query').disabled = comparing
  id('make').disabled = comparing || id('make').options.length <= 2
}

function row(car) {
  const item = id('entry').content.firstElementChild.cloneNode(true)
  const find = selector => item.querySelector(selector)
  find('.model').textContent = [car.year, car.make, car.model].join(' ')
  find('.trim').textContent = car.trim
  find('.price b').textContent = money(car.price)
  find('.share strong').textContent = Math.round(car.share * 100) + '%'
  find('.share small').textContent = money(car.luxury)
  for (const key of ['vehicle', 'comfort', 'badge']) {
    const amount = key === 'badge' ? car.brand : car[key]
    find('.bar .' + key).style.width = (amount / car.price * 100) + '%'
    const label = find('.values .' + key + ' b')
    label.textContent = amount ? money(amount) : '—'
    if (!amount) label.title = 'Mainstream benchmark. No separate brand amount assigned.'
  }
  const check = find('input')
  check.checked = selected.has(car)
  check.setAttribute('aria-label', ['Compare', car.year, car.make, car.model, car.trim].join(' '))
  check.addEventListener('change', () => {
    if (check.checked) selected.add(car)
    else selected.delete(car)
    if (comparing) {
      const index = Array.from(id('chart').children).indexOf(item)
      if (!selected.size) comparing = false
      render()
      const remaining = id('chart').querySelectorAll('input')
      const focus = comparing ? remaining[Math.min(index, remaining.length - 1)] : id('query')
      focus.focus({preventScroll:true})
    } else updateActions()
  })
  return item
}

function normalize(text) {
  return text.toLowerCase().replaceAll(/[- ]/g, '')
}

function searchable(car) {
  const label = [car.year, car.make, car.model, car.trim].join(' ')
  const plug = /450h\+|Plug-in|XC90 T8/.test(label)
  const type = plug ? 'plug-in hybrid phev' : /RZ /.test(label) ? 'electric' :
    /\dh\b|Crown Signia|Venza|Hybrid/.test(label) ? 'hybrid' : 'gas'
  return normalize(label + ' ' + type)
}

function render() {
  const all = estimates[basis]
  const words = id('query').value.trim().toLowerCase().split(/\s+/)
  const make = id('make').value
  const cars = comparing ? [...selected] : all.filter(car => {
    if (make && make !== car.make) return false
    const label = searchable(car)
    return words.every(word => label.includes(normalize(word)))
  })
  cars.sort(sortBy[id('sort').value])
  id('chart').replaceChildren(...cars.map(row))
  id('count').textContent = cars.length + ' of ' + all.length + ' configurations'
  id('empty').hidden = !!cars.length
  updateActions()
}

function resetFilters() {
  id('make').value = id('query').value = ''
  render()
}

function setBasis(group) {
  basis = group
  selected.clear()
  comparing = false
  for (const button of basisButtons) button.setAttribute('aria-pressed', button.dataset.basis === group)
  const makes = [...new Set(estimates[basis].map(car => car.make))].sort()
  id('make').replaceChildren(new Option('All makes', ''), ...makes.map(make => new Option(make, make)))
  id('make').hidden = makes.length === 1
  id('basisNote').textContent = group === 'used'
    ? 'Kelley Blue Book national used prices for Lexus trims. Options and mileage vary.'
    : 'U.S. sticker prices with the options shown, before delivery, fees and tax.'
  resetFilters()
}

for (const button of basisButtons) {
  button.addEventListener('click', () => {
    if (button.dataset.basis !== basis) setBasis(button.dataset.basis)
  })
}
id('explain').addEventListener('click', () => {
  id('method').hidden = !id('method').hidden
  id('explain').setAttribute('aria-expanded', !id('method').hidden)
})
id('query').addEventListener('input', render)
id('make').addEventListener('change', render)
id('sort').addEventListener('change', render)
id('reset').addEventListener('click', () => {
  resetFilters()
  id('query').focus()
})
id('only').addEventListener('click', () => {
  comparing = !comparing
  render()
  if (comparing) {
    const chart = id('chart')
    chart.scrollIntoView({block:'start'})
    chart.querySelector('input').focus({preventScroll:true})
  } else {
    id('only').focus()
  }
})
id('clear').addEventListener('click', () => {
  selected.clear()
  comparing = false
  render()
  id('query').focus({preventScroll:true})
})
setBasis(basis)
