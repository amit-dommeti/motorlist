import {age, qualifies, mergeSnapshots, feedLabels} from './live-feed.js'
import {labels} from './opportunities.js'
import {prepare} from './search.js'

// Coordinates rounded to the seller's area, never a visitor's location.
// A feed can also supply a distance from central Atlanta or a public dealer point.
const sellerPoints = {
  'Rick Hendrick Toyota Sandy Springs': [33.93, -84.38],
  'Lexus of Atlanta': [33.91, -84.29],
  'World Toyota': [33.90, -84.29],
}
const cityPoints = {
  'Atlanta': [33.76, -84.39], 'Alpharetta': [34.08, -84.29],
  'Marietta': [33.95, -84.55], 'Duluth': [34.00, -84.14],
  'Roswell': [34.02, -84.36], 'Kennesaw': [34.02, -84.62],
  'Smyrna': [33.88, -84.52], 'Chamblee': [33.89, -84.30],
  'Sandy Springs': [33.92, -84.38], 'Buford': [34.12, -84.00],
  'Decatur': [33.78, -84.30], 'Lithia Springs': [33.79, -84.66],
  'Newnan': [33.38, -84.80], 'Athens': [33.95, -83.38],
  'Macon': [32.84, -83.63], 'Lawrenceville': [33.96, -83.99],
  'Union City': [33.59, -84.55], 'Gainesville': [34.30, -83.82],
  'Cumming': [34.21, -84.14], 'Milton': [34.13, -84.30],
  'Woodstock': [34.10, -84.52], 'McDonough': [33.45, -84.15],
  'Conyers': [33.67, -84.02], 'Columbus': [32.46, -84.99],
  'Morrow': [33.58, -84.34], 'Stone Mountain': [33.81, -84.17],
  'Norcross': [33.94, -84.21], 'Lilburn': [33.89, -84.14],
  'Canton': [34.24, -84.49], 'Cartersville': [34.17, -84.80],
}
function distanceFromAtlanta(c) {
  if (Number.isFinite(c.distance) && c.distance >= 0) return c.distance
  const point = Number.isFinite(c.lat) && Number.isFinite(c.lng)
    ? [c.lat, c.lng]
    : c.state === 'GA' && (sellerPoints[c.seller] || cityPoints[c.city])
  if (!point) return null
  const [lat, lng] = point
  const radians = Math.PI / 180
  const a = Math.sin((lat - 33.75) * radians / 2) ** 2
    + Math.cos(33.75 * radians) * Math.cos(lat * radians)
    * Math.sin((lng + 84.39) * radians / 2) ** 2
  return Math.round(7918 * Math.asin(Math.sqrt(a)))
}

export const trackerSearches = [
  {id:'new', label:'New RAV4 Plug-in · JBL', filters:{feed:'new', online:true, tracker:'leads'}},
  {id:'used', label:'Used RAV4 Plug-in · JBL', filters:{feed:'used', online:true, tracker:'leads'}},
  {id:'rx', label:'RX 450h+ · Mark Levinson', filters:{feed:'rx', online:true, tracker:'leads'}},
]

function liveCar(row, now, observed) {
  const sourceDays = age(row, now)
  const distance = distanceFromAtlanta(row)
  const source = row.seller || new URL(row.url).hostname
  const history = (Array.isArray(row.priceHistory) ? row.priceHistory : [])
    .filter(p => Number.isFinite(p?.price) && p.price > 0 && Date.parse(p.date) <= Date.parse(row.checkedAt))
    .map(p => [p.date, p.price, source]).sort((a,b) => Date.parse(a[0]) - Date.parse(b[0]))
  if (history.at(-1)?.[1] !== row.price) history.push([row.checkedAt, row.price, source])
  const priceChange = history.length > 1 ? row.price - history.at(-2)[1] : 0
  const firstSeen = [row.firstSeen, history[0][0], observed].filter(t => Date.parse(t) <= Date.parse(row.checkedAt))
    .sort((a,b) => Date.parse(a) - Date.parse(b))[0]
  const risk = row.opportunities.some(x => x.id === 'buyback') ? 'Manufacturer buyback'
    : row.risk ? 'History warning' : ''
  const qualified = Boolean(qualifies(row, now))
  const trackerStatus = qualified ? 'qualified' : ['qualified','lead'].includes(row.trackerStatus) ? 'lead' : 'unconfirmed'
  const badgeLabel = sourceDays > 7 ? 'Older source'
    : row.priceStatus === 'conditional' ? 'Conditional price'
    : row.availability === 'In transit' ? 'In transit'
    : qualified ? 'Qualified deal'
    : trackerStatus === 'lead' ? 'Tracker lead'
    : row.priceStatus === 'advertised' ? 'Advertised price' : 'Limited data'
  const opportunities = row.opportunities.filter(x=>x.id !== 'drop')
    .map(x => ({...x, label:labels[x.id], risk:['damage','buyback'].includes(x.id)}))
  if (priceChange < 0) opportunities.push({id:'drop', label:labels.drop, detail:'Previous advertised price $' + history.at(-2)[1].toLocaleString('en-US') + '.'})
  return {
    ...row, live:true, opportunities, risk, source, seller:source,
    links:[{label:'Dealer', url:row.url, price:row.price}], sourceDays, badgeLabel,
    qualified, trackerStatus, distance, distanceText: distance == null ? '' : distance < 2 ? 'Atlanta area' : '≈' + Math.round(distance) + ' mi',
    firstSeen, priceHistory:history, priceChange, changedAt:priceChange ? history.at(-1)[0] : null,
    pickupOnly:false, sticker:row.sticker === true && !!row.audioEvidence,
    feedLabel:feedLabels[row.feed],
  }
}

export function catalog(snapshots, now = Date.now(), observed = {}) {
  const cars = mergeSnapshots(snapshots).map(row => liveCar(row, now, observed[row.vin]))
  const updated = snapshots.map(x=>x.data.updatedAt).sort((a,b)=>Date.parse(b)-Date.parse(a))[0]
  return {inventory:prepare(cars, updated, now), updated}
}

// Never let a failed fetch or an older packaged copy roll back a successful scan.
// An intentional newer empty result, on the other hand, really clears that feed.
export function reconcile(previous, next) {
  const saved = new Map(previous.map(x => [x.feed, x]))
  for (const row of next) {
    const prior = saved.get(row.feed)
    if (!prior || Date.parse(row.data.updatedAt) >= Date.parse(prior.data.updatedAt)) saved.set(row.feed, row)
  }
  return [...saved.values()]
}
