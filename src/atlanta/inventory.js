import {historyIssue,mergeHistory,withdrawn} from '../history.js'
import {age,loadFeeds,mergeSnapshots,marketRZ,rzEquipment,validHttps} from '../live-feed.js'
import {point,distance} from './market.js'
import evidence from './evidence.json' with {type:'json'}

const raw='https://raw.githubusercontent.com/amit-dommeti/motorlist/main/data/atlanta.json.gz'
const local='./data/atlanta.json.gz'
const cities={Atlanta:[33.76,-84.39],Roswell:[34.02,-84.36],Duluth:[33.95,-84.14],Marietta:[33.95,-84.55],Smyrna:[33.88,-84.52],Kennesaw:[34.02,-84.62],Buford:[34.12,-84.00],Alpharetta:[34.08,-84.29]}
const dealers={'World Toyota':[33.90,-84.29],'Lexus of Atlanta':[33.91,-84.29],'Rick Hendrick Toyota Sandy Springs':[33.93,-84.38]}
const current=new Map()
let recent
export async function decodeInventory(response) {
 if(!response.ok)throw Error('No market file')
 const bytes=new Uint8Array(await response.arrayBuffer())
 const body=bytes[0]===31&&bytes[1]===139
  ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
  : new TextDecoder().decode(bytes)
 const d=JSON.parse(body)
 if(!Array.isArray(d.cars)||!d.cars.length||!Number.isFinite(Date.parse(d.updated)))throw Error('Invalid market file')
 return d
}
async function market(url) {
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12500)})
 return decodeInventory(r)
}
const localModel=c=>c.model==='RZ'?marketRZ(c):c.model==='RAV4'?Number.isInteger(c.year)&&c.year>=2026:['NX','RX'].includes(c.model)&&(c.year>=2024||c.year===2023&&/\b350h\b/i.test(c.trim))
const photos=(imgs=[])=>imgs.filter(s=>validHttps(s)&&!/(stock[_-]?photo|generic-|place[_-]?holder|no[_-]?image|coming[_-]?soon|stock-photos)/i.test(s))
function tracker(c) {
 if(!localModel(c))return
 let loc=Number.isFinite(c.lat)&&Number.isFinite(c.lng)?[c.lat,c.lng]:c.state==='GA'&&(dealers[c.seller]||cities[c.city])
 if(!loc||distance(point,loc)>150)return
 const source=c.source||'Dealer'
 const h=(c.priceHistory||[]).filter(p=>+p.price>0&&Date.parse(p.date)<=Date.parse(c.checkedAt))
  .map(p=>[p.date,p.price,source]).sort((a,b)=>Date.parse(a[0])-Date.parse(b[0]))
 if(h.at(-1)?.[1]!==c.price)h.push([c.checkedAt,c.price,source])
 const changed=h.filter((p,i)=>!i||p[1]!==h[i-1][1])
 return {...c,source,lat:loc[0],lng:loc[1],geo:c.geo||'area center',
  distance:Math.round(distance(point,loc)*10)/10,images:photos(c.photos),
  risk:c.risk?c.riskReason||'Review history':null,
  certification:c.certification==='L/Certified'?'Manufacturer':c.certification,
  sticker:validHttps(c.windowStickerLink)?c.windowStickerLink:null,
  wheelSource:validHttps(c.wheelSource)?c.wheelSource:null,
  priceHistory:changed,firstSeen:h[0][0],observedAt:c.checkedAt,
  changedAt:changed.length>1?changed.at(-1)[0]:null,priceChange:changed.length>1?c.price-changed.at(-2)[1]:null,
  stale:age(c)>7,links:[{url:c.url,label:source,price:c.price},
   ...(c.links||[]).filter(l=>l.url!==c.url&&validHttps(l.url)&&Number.isFinite(l.price)&&l.price>0&&typeof l.label==='string')]}
}
export function combine(d,feeds) {
 const all=new Map()
 for(const c of d.cars){
  if(withdrawn(c)||!localModel(c)||!validHttps(c.url)||!Number.isFinite(c.lat)||!Number.isFinite(c.lng)||!c.price||!Array.isArray(c.links))continue
  const miles=c.model==='RZ'?distance(point,[c.lat,c.lng]):c.distance
  if(miles>150)continue
  const observedAt=c.observedAt||c.checkedAt||d.updated
  const x={...c,distance:Math.round(miles*10)/10,observedAt,images:photos(c.images),stale:c.stale||Date.now()-Date.parse(observedAt)>7*864e5,
   links:c.links.filter(l=>validHttps(l.url)),opportunities:[]}
  x.risk=historyIssue(c)
  if(x.certification==='Manufacturer'&&x.condition==='CPO')x.opportunities.push({id:'cpo',detail:'Manufacturer certification listed. Check the warranty start and end dates.'})
  if(x.priceChange<0)x.opportunities.push({id:'drop',detail:'Asking price fell since an earlier observation.'})
  if(evidence[c.vin])x.audio=c.model==='RAV4'?'JBL':'Mark Levinson'
  all.set(x.vin,x)
 }
 for(const c of mergeSnapshots(feeds)){
  const x=tracker(c)
  if(!x)continue
  const y=all.get(c.vin)
  if(!y){all.set(c.vin,x);continue}
  const gap=Date.parse(x.observedAt)-Date.parse(y.observedAt)
  // A same-day VIN detail page includes equipment and seller fee disclosures.
  const detailed=x.model==='RZ'&&x.source==='Dealer'&&gap>=-864e5
  const [a,b]=(gap>0||detailed)&&!x.stale?[x,y]:[y,x]
  const same=a.seller===b.seller&&a.condition===b.condition
  const history=mergeHistory(a,b)
  all.set(c.vin,{...a,...rzEquipment(a,b),images:a.images.length?a.images:(same?b.images:[]),audio:a.audio||b.audio,
   audioEvidence:a.audioEvidence||b.audioEvidence,audioSource:a.audio?a.url:b.url,
   notes:a.notes||null,...history,risk:history.riskReason||null,features:[...new Set([...(a.features||[]),...(b.features||[])])],
   opportunities:same?[...new Map([...b.opportunities,...a.opportunities].map(o=>[o.id,o])).values()]:a.opportunities,
   links:[...a.links,...b.links.filter(l=>!a.links.some(p=>p.url===l.url))]})
 }
 for(const c of all.values()){
  if(c.model==='RZ'){
   // Use the EPA rating for this generation and wheel size only.
   const variant=c.trim.split(' ')[0]
   const ratings=c.year<=2025?{'450e':{18:220,20:196},'300e':{18:266,20:224}}:
    c.year===2026?{'350e':{18:301},'450e':{18:264},'550e':{20:229}}:{}
   c.range=c.wheelEvidence?ratings[variant]?.[c.wheelSize]||null:null
   if(variant==='350e'){c.audio=null;c.audioEvidence=null}
  }
  // Lexus sold the US 2024 RX plug-in in Luxury grade only.
  if(c.year===2024&&c.model==='RX'&&c.trim==='450h+'&&c.fuel==='Plug-in hybrid')c.trim='450h+ Luxury'
  if(c.year===2026&&c.model==='RAV4'&&c.trim==='Limited'&&c.fuel==='Hybrid'&&!c.audio){
   c.audio='JBL'
   c.audioEvidence='Standard on the U.S. Limited. Confirm the trim and VIN on the window sticker.'
  }
 }
 return {...d,cars:[...all.values()]}
}
export async function getInventory() {
 const [d,feeds]=await Promise.all([
  market(raw+'?v='+Math.floor(Date.now()/300000)).catch(async()=>recent||{...await market(local),fallback:true}),
  loadFeeds()
 ])
 if(!recent||Date.parse(d.updated)>=Date.parse(recent.updated))recent=d
 for(const snap of feeds.snapshots){
  const prior=current.get(snap.feed)
  if(!prior||Date.parse(snap.data.updatedAt)>=Date.parse(prior.data.updatedAt))current.set(snap.feed,snap)
 }
 const data=combine(recent,[...current.values()])
 return {...data,fallback:!!d.fallback||!!feeds.failed}
}
