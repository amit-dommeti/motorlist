import {historyIssue,mergeHistory,verifiedHistory,withdrawn} from './history.js'
import {categories} from './opportunities.js'
export const feeds = ['rx','new','used','other','rz','rz-market','shortlist']
export const feedLabels = {rx:'Lexus RX',new:'New RAV4',used:'Used RAV4',other:'Other SUVs','rz-market':'Lexus RZ',rz:'RZ 350e · 18″',shortlist:'Hybrid shortlist'}
export const validHttps = url => {try {return new URL(url).protocol==='https:'}catch{return false}}
const ids = new Set(categories.map(x=>x[0]))
const DAY=86400000
export function age(c, now=Date.now()) {
 const observed=Date.parse(c.checkedAt)
 return Number.isFinite(observed) ? Math.max(0,Math.floor((now-observed)/DAY)) + (Number.isFinite(c.sourceAgeDays)?Math.max(0,c.sourceAgeDays):8) : Infinity
}
export function exactRZ(c) {
 return c?.model==='RZ' && c.year===2026 && ['350e','350e Premium'].includes(c.trim) &&
  c.drive==='FWD' && c.fuel==='Electric' && c.wheelSize===18 && typeof c.wheelEvidence==='string' &&
  /(?:18[ -]?(?:in|″|")|R18)/i.test(c.wheelEvidence) && !c.audio
}
export function marketRZ(c) {
 if(c?.model!=='RZ'||c.fuel!=='Electric'||!Number.isInteger(c.year)||c.year<2023||c.pickupOnly||typeof c.trim!=='string'||/sold|reserved|unavailable|off market|removed|pending sale|not available|in build/i.test(c.availability||''))return false
 const variant=c.trim.split(' ')[0]
 const available=c.year===2023?['450e']:c.year<2026?['300e','450e']:['350e','450e','550e']
 return available.includes(variant)&&(!c.drive||c.drive===(variant.startsWith('3')?'FWD':'AWD'))
}
// Keep documented factory equipment attached when a different feed sees the same VIN.
// Leave a conflict unresolved until the seller can confirm the wheels.
export function rzEquipment(a,b) {
 if(a.model!=='RZ'||b.model!=='RZ'||a.year!==b.year||a.trim.split(' ')[0]!==b.trim.split(' ')[0])return {}
 const conflict=a.wheelSize&&b.wheelSize&&a.wheelSize!==b.wheelSize
 const proof=conflict?{}:a.wheelSize&&a.wheelEvidence?a:b
 return {wheelSize:proof.wheelSize,wheelEvidence:conflict?'Conflicting wheel sizes. Confirm with seller.':proof.wheelEvidence,
  wheelSource:proof.wheelSource||proof.url,range:proof.range}
}
export function normalize(c,feed) {
 if(!c||withdrawn(c))return null
 if(feed==='rz'&&!exactRZ(c))return null
 if((feed==='rz-market'||c?.model==='RZ')&&!marketRZ(c))return null
 if(!c || !/^[A-HJ-NPR-Z0-9]{17}$/.test(c.vin)||!['RX','NX','RAV4','RZ'].includes(c.model)||!['New','Used','CPO'].includes(c.condition)||!Number.isFinite(c.price)||c.price<=0||!validHttps(c.url)||!Number.isFinite(Date.parse(c.checkedAt))||!Number.isInteger(c.year)) return null
 const opportunities=(Array.isArray(c.opportunities)?c.opportunities:[]).filter(x=>ids.has(x?.id)&&typeof x.detail==='string'&&x.detail.trim()&&!['cpo','aged','drop'].includes(x.id))
 if(c.condition==='CPO'&&['L/Certified','Toyota Gold Certified','Toyota Silver Certified'].includes(c.certification)) opportunities.push({id:'cpo',detail:'Manufacturer certification advertised by seller: '+c.certification})
 const days=(Date.parse(c.checkedAt)-Date.parse(c.stockedAt))/DAY
 if(Number.isFinite(days)&&days>=90&&c.stockEvidence) opportunities.push({id:'aged',detail:Math.floor(days)+' days from documented stock date. '+c.stockEvidence})
 if(Array.isArray(c.priceHistory)&&c.priceHistory.length>1&&Number.isFinite(c.priceHistory[0]?.price)&&c.priceHistory[0].price>c.price) opportunities.push({id:'drop',detail:'Earlier observed price '+c.priceHistory[0].price+'; current advertised price '+c.price})
 const riskReason=historyIssue({...c,opportunities})
 const risk=!!riskReason
 return {...c,feed,opportunities,risk,riskReason,photos:[...new Set((Array.isArray(c.photos)?c.photos:[]).filter(url=>validHttps(url)&&!/(?:stock[_-]?photo|generic-|place[_-]?holder|no[_-]?image|coming[_-]?soon)/i.test(url)))].slice(0,12),features:Array.isArray(c.features)?c.features.filter(x=>typeof x==='string'):[],audio:['JBL','Mark Levinson'].includes(c.audio)&&c.audioEvidence?c.audio:null}
}
export function mergeSnapshots(snapshots) {
 const vehicles=new Map()
 for(const {feed,data} of snapshots) for(const raw of Array.isArray(data?.listings)?data.listings:[]) {
  const row=normalize(raw,feed);if(!row)continue
  const old=vehicles.get(row.vin)
  if (!old) {
   vehicles.set(row.vin, row)
   continue
  }
  const current = Date.parse(row.checkedAt) - Date.parse(old.checkedAt)
  const [latest, other] = current > 0 || current === 0 && row.sourceAgeDays < old.sourceAgeDays ? [row, old] : [old, row]
  // A new broad scan must not erase a matching tracker's membership. A prior
  // qualification never carries over to a different offer or newer price.
  const sameOffer = latest.seller === other.seller && latest.condition === other.condition
  if (sameOffer && latest.feed === 'other' && other.feed !== 'other') {
   latest.feed = other.feed
   latest.trackerStatus = ['lead','qualified'].includes(other.trackerStatus) ? 'lead' : 'unconfirmed'
  }
  if (sameOffer && latest.url === other.url && !latest.photos.length) latest.photos = other.photos
  vehicles.set(row.vin, {...latest,...rzEquipment(latest,other),...mergeHistory(latest,other)})
 }
 return [...vehicles.values()]
}
export function qualifies(c,now=Date.now()) {
 return c.trackerStatus==='qualified'&&c.priceStatus==='verified'&&age(c,now)<=2&&(c.model==='RZ'?exactRZ(c):c.audio&&c.audioEvidence)&&verifiedHistory(c,now)&&c.availability==='Advertised in stock'
}
export function priceRating(c,rows,now=Date.now()) {
 if(historyIssue(c))return {label:'Check history'}
 if(age(c,now)>7)return {label:'Older source'}
 if(c.priceStatus!=='verified')return {label:c.priceStatus==='conditional'?'Price unconfirmed':'Advertised price'}
 const eligible=x=>x.priceStatus==='verified'&&age(x,now)<=2&&verifiedHistory(x,now)&&x.availability==='Advertised in stock'
 if(!eligible(c))return {label:'Limited evidence'}
 const peers=rows.filter(x=>x.vin!==c.vin&&eligible(x)&&x.model===c.model&&x.year===c.year&&x.trim===c.trim&&x.condition===c.condition&&x.certification===c.certification&&x.fuel===c.fuel&&x.drive===c.drive&&x.audio===c.audio&&(c.model!=='RZ'||c.wheelSize&&c.wheelSize===x.wheelSize)&&(c.condition==='New'||Number.isFinite(c.miles)&&Number.isFinite(x.miles)&&Math.abs(c.miles-x.miles)<=15000))
 if(peers.length<4||new Set(peers.map(x=>x.seller)).size<2)return {label:'Limited comparables'}
 const p=peers.map(x=>x.price).sort((a,b)=>a-b),m=(p[Math.floor(p.length/2)]+p[Math.ceil(p.length/2)-1])/2,d=m-c.price
 return {label:d>=3000&&d/m>=.08&&(c.condition!=='New'||c.price<c.msrp)?'STEAL':d/m>=.03?'Good deal':d/m<=-.08?'Bad deal':d/m<=-.03?'High price':'Fair price',median:m,savings:d}
}
export async function loadFeeds(fetcher=fetch) {
 const results=await Promise.allSettled(feeds.map(async feed=>{
  const path='data/'+feed+'.json'
  // Raw GitHub is the refreshable public data endpoint; bundled snapshot is offline fallback.
  for(const url of ['https://raw.githubusercontent.com/amit-dommeti/motorlist/main/'+path+'?v='+Date.now(), './'+path]) {
   try {const r=await fetcher(url,{cache:'no-store',signal:AbortSignal.timeout(8500)});if(!r.ok)continue;const data=await r.json();if(data.schema!==1||!Array.isArray(data.listings)||!Number.isFinite(Date.parse(data.updatedAt)))continue;return {feed,data,fallback:url.startsWith('./')}}catch{}
  }
  throw new Error(feed+' unavailable')
 }))
 const snapshots=results.filter(x=>x.status==='fulfilled').map(x=>x.value)
 return {vehicles:mergeSnapshots(snapshots),snapshots,failed:results.length-snapshots.length}
}
