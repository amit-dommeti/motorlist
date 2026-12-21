import {opportunities, opportunityRisk} from './opportunities.js'
import {name, grade} from './market.js'

const defaults = {
  models: [],
  status: [],
  years: [],
  power: [],
  audio: [],
  rating: [],
  drive: [],
  features: [],
  paint: [],
  sources: [],
  opportunities: [],
  q: '',
  radius: '150',
  odometer: '',
  max: '',
  min: '',
  trim: '',
  seller: '',
  online: false,
  safe: false,
  arrivals: false,
  drops: false,
  proof: false
};

const colors = {
  'White': /white|pearl|iridium white|blizzard|ultra white|ice cap|emin[ae]nt|wind chill/i,
  'Black': /black|caviar|obsidian|midnight/i,
  'Silver': /silver|iridium|sonic chrome/i,
  'Gray': /gr[ea]y|graphite|cloud|cement|meteor|pavement|seamless|smoked|charcoal/i,
  'Blue': /blue|ultrasonic|cavalry|nightfall|navy/i,
  'Green': /green|earth|olive|forest|khaki/i,
  'Red': /red|matador|ruby|crimson|copper/i
};
const known = xs => [...new Set(xs.filter(Boolean))].sort();
const cats = [
  ['360° camera', /360|panoramic view|surround view/i],
  ['Ventilated seats', /ventilat|cooled seats|a\/c seat/i],
  ['Panoramic roof', /panoramic (glass|roof|sun|moon)/i],
  ['Head-up display', /head[ -]?up/i],
  ['Blind spot monitor', /blind.spot/i],
  ['Adaptive cruise', /adaptive cruise|automated cruise|radar cruise/i],
  ['Heated seats', /heated (front )?seats|front seat heaters/i],
  ['Advanced Park', /advanced park/i],
  ['Lane assistance', /lane (keep|assist|departure|trac)/i]
];
const opt = (c, x) => c.features?.some(f => cats.find(([n]) => n === x)?.[1].test(f));
export const proof = c => c.sticker === true && Boolean(c.audio);

function prepare(cars, asOf = null) {
  for (let c of cars) {
    c.opportunities = opportunities(c, asOf)
    c.risk = c.risk || opportunityRisk(c)
    c.body = [name(c), c.vin, c.seller, c.city, c.state, c.stock, c.interior, c.color, c.fuel, c.audio, c.condition, c.drive, ...c.links.map(x => x.label), ...(c.features || []), ...c.opportunities.map(x=>x.label)].join(' ').toLowerCase();
    c.paint = Object.entries(colors).find(([k, re]) => re.test(c.color || ''))?.[0] || 'Other';
    c.sources = known(c.links.map(l => l.label));
  }
  return grade(cars);
}

// Ranking is a browsing preference. It never feeds back into deal ratings.
function rank(c) {
  const deal = [18, 12, 6][c.rate] ?? 0
  const relativePrice = Math.max(-8, Math.min(8, c.pct * 60))
  return deal + relativePrice - c.distance * .31
    + (c.fuel === 'Plug-in hybrid' ? 21 : 0)
    + (c.audio ? 15 : 0)
    - (c.risk ? 200 : 0)
}

const compare = {
  'Recommended': (a, b) => b.rank - a.rank,
  'Best deals': (a, b) => a.rate - b.rate || b.pct - a.pct,
  'Lowest price': (a, b) => a.price - b.price,
  'Highest price': (a, b) => b.price - a.price,
  'Nearest first': (a, b) => a.distance - b.distance,
  'Lowest mileage': (a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity),
  'Newest year': (a, b) => b.year - a.year,
  'Largest price drop': (a, b) => (a.priceChange || 0) - (b.priceChange || 0)
}

const sorts = Object.keys(compare)

function arrange(list, sort) {
  const method = compare[sort] || compare.Recommended
  const items = list.slice().sort((a, b) => method(a, b) || a.distance - b.distance || a.price - b.price)
  if (sort !== 'Recommended') return items
  // Round-robin the three model groups so a larger supply doesn't dominate the first row.
  const pools = ['RAV4', 'NX', 'RX'].map(k => items.filter(c => c.model === k))
  const result = []
  for (let i = 0; pools.some(p => p[i]); i++) {
    for (const p of pools) if (p[i]) result.push(p[i])
  }
  return result
}

function search(data, filters = {}, saved = null) {
  const f = {...defaults, ...filters}
  const has = (arr, value) => !arr.length || arr.includes(value)
  const words = f.q.toLowerCase().trim().split(/\s+/)
  return data.filter(c =>
    (!saved || saved.includes(c.vin))
    && (!c.pickupOnly || f.online || saved)
    && (!f.drops || c.dropped)
    && (!f.arrivals || c.added)
    && (!f.proof || proof(c))
    && c.distance <= Number(f.radius)
    && has(f.models, c.model) && has(f.years, c.year)
    && has(f.status, c.condition) && has(f.drive, c.drive)
    && has(f.rating, c.rate) && has(f.power, c.fuel)
    && has(f.audio, c.audio) && has(f.paint, c.paint)
    && (!f.min || c.price >= +f.min) && (!f.max || c.price <= +f.max)
    && (!f.odometer || (c.miles != null && c.miles <= +f.odometer))
    && (!f.trim || c.trim === f.trim)
    && (!f.seller || c.seller === f.seller)
    && (!f.sources.length || f.sources.some(s => c.sources.includes(s)))
    && (!f.opportunities.length || f.opportunities.some(id=>c.opportunities?.some(x=>x.id===id)))
    && (!f.safe || !c.risk)
    && f.features.every(x => opt(c, x))
    && words.every(x => c.body.includes(x))
  )
}

export {defaults, sorts, colors, known, cats, opt, prepare, rank, arrange, search}
