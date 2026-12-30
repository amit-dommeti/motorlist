"use client"
import React,{useState as state,useEffect as effect,useMemo as memo,useRef as ref} from 'react'
import {watchList,watchEligible,ravPlug,nxLuxury,installNxLuxury,nxOptions,hasOption} from './presets.js'
import {historyURL} from '../history.js'
import {getInventory} from './inventory.js'
import {categories} from '../opportunities.js'
import CostLab from './CostLab'
import {WatchHome,WatchEditor,AudioProof,PriceTrail,proof,examples} from './watch'
import {Activity,BookmarkPlus,ChartNoAxesColumn,TrendingDown,BadgeCheck,Search,MapPin,SlidersHorizontal,Heart,Columns2,LayoutGrid,List,Map as MapIcon,ArrowUpDown,ChevronDown,ChevronRight,ChevronLeft,RefreshCw,Info,Flame,PlugZap,AudioLines,X,Check,Car,CarFront,TriangleAlert,Navigation,Clock3,CheckCircle2,Camera,RotateCcw,Copy,Download,Scale,Store,Filter,LocateFixed,Music2,Star,Plus,Compass,GitCompareArrows} from 'lucide-react'
import {money,count,cost,name,spot,grade,rates,point,distance,cityRange} from './market'
const models={NX:'Lexus NX',RX:'Lexus RX',RAV4:'Toyota RAV4',RZ:'Lexus RZ'}
const defaults={exactRZ:false,models:[],status:[],years:[],power:[],audio:[],rating:[],drive:[],features:[],paint:[],sources:[],opportunity:'',q:'',radius:'150',odometer:'',max:'',min:'',trim:'',seller:'',online:false,safe:false,photo:false,arrivals:false,drops:false,proof:false,current:false,needsAudio:false,needsOptions:false}
const sorts=['Recommended','Best deals','Lowest price','Highest price','Nearest first','Lowest mileage','Newest year','Largest price drop']
const cats=[['360° camera',nxOptions['360° camera']],['Ventilated seats',/ventilat|cooled seats|a\/c seat/i],['Panoramic roof',nxOptions['Panoramic roof']],['Head-up display',/head[ -]?up/i],['Blind spot monitor',/blind.spot/i],['Adaptive cruise',/adaptive cruise|automated cruise|radar cruise/i],['Heated seats',/heated (front )?seats|front seat heaters/i],['Advanced Park',nxOptions['Advanced Park']],['Lane assistance',/lane (keep|assist|departure|trac)/i]]
const opt=(c,x)=>Object.hasOwn(nxOptions,x)?hasOption(c,x):c.features?.some(f=>cats.find(([n])=>n===x)?.[1].test(f))
const colors={'White':/white|pearl|iridium white|blizzard|ultra white|ice cap|emin[ae]nt|wind chill/i,'Black':/black|caviar|obsidian|midnight/i,'Silver':/silver|iridium|sonic chrome/i,'Gray':/gr[ea]y|graphite|cloud|cement|meteor|pavement|seamless|smoked|charcoal/i,'Blue':/blue|ultrasonic|cavalry|nightfall|navy/i,'Green':/green|earth|olive|forest|khaki/i,'Red':/red|matador|ruby|crimson|copper/i}
const known=xs=>[...new Set(xs.filter(Boolean))].sort()
const stamp=d=>new Date(d).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET'
const mileage=c=>c.miles==null?'Miles unlisted':count(c.miles)+' mi'
const directions=c=>'https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent('Lindbergh Center station, Atlanta, GA')+'&destination='+encodeURIComponent([!c.transfer&&c.seller,c.address,c.city,c.state,c.zip].filter(Boolean).join(', '))
const txt=c=>c.drive||'Drive unlisted'
const delta=c=>c.median?(c.diff===0?'At median':money(Math.abs(c.diff))+(c.diff>0?' below':' above')+' median'):''
const heartTxt=yes=>yes?'Remove from saved':'Save vehicle'
const check=(all,key)=>all.includes(key)?all.filter(i=>i!==key):[...all,key]
const storage=(key,def)=>{try{return JSON.parse(localStorage.getItem('ml3'+key)||'null')??def}catch{return def}}
function legacy(key){try{return JSON.parse(localStorage.getItem('motorlist-live-'+key))||[]}catch{return []}}
const persist=(key,v)=>{try{localStorage.setItem('ml3'+key,JSON.stringify(v))}catch{}}
function Seg({active,onClick,children,title}){return <button title={title} aria-label={title} className={active?'active':''} aria-pressed={active} onClick={onClick}>{children}</button>}
function Badge({c}){return <span className={'badge r'+c.rate}>{c.rate===0?<Flame size={14} fill="currentColor"/>:c.rate===6?<TriangleAlert size={14}/>:c.rate===7?<Clock3 size={14}/>:<i/>}{rates[c.rate]}</span>}
function Choice({v,on,list,label,initial}){return <div className="select"><select aria-label={label} value={v} onChange={e=>on(e.target.value)}>{initial&&<option value="">{initial}</option>}{list.map(val=><option key={val[0]} value={val[0]}>{val[1]}</option>)}</select><ChevronDown size={16}/></div>}
function Checks({items,selected,change}){return <div className="checks">{items.map(([id,label,qty])=><label key={id}><input type="checkbox" checked={selected.includes(id)} onChange={()=>change(check(selected,id))}/><span>{label}</span>{qty!=null&&<small>{count(qty)}</small>}</label>)}</div>}
function FilterGroup({label,children,expanded=true}){return <details open={expanded} className="group"><summary>{label}<ChevronDown size={17}/></summary>{children}</details>}
function Modal({close,children,type=''}){const d=ref(null)
 effect(()=>{let el=d.current;el.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return ()=>{document.body.style.overflow=old;el.close()}},[])
 return <dialog ref={d} onCancel={e=>{e.preventDefault();close()}} className={type} onClick={e=>{if(e.target===d.current)close()}}><div className="inset"><button className="circle close" aria-label="Close" onClick={close}><X/></button>{children}</div></dialog>}
function Picture({c,big=false}){
 const [i,index]=state(0),[broken,fail]=state([])
 const imgs=(c.images||[]).filter(x=>!broken.includes(x))
 const j=i%Math.max(imgs.length,1),src=imgs[j]
 const slide=n=>e=>{e.stopPropagation();index((j+n+imgs.length)%imgs.length)}
 return <div className={'photo'+(big?' big':'')}>
 {src?<img key={src} loading={big?'eager':'lazy'} referrerPolicy="no-referrer" src={src} alt={name(c)} onError={()=>fail(b=>b.concat(src))}/>:<span className="missing"><CarFront size={48} strokeWidth={1.3}/>Photo unavailable</span>}
 {imgs.length>1&&<><button className="slide left" aria-label="Previous photo" onClick={slide(-1)}><ChevronLeft/></button><button className="slide right" aria-label="Next photo" onClick={slide(1)}><ChevronRight/></button><span className="photos"><Camera size={13}/>{j+1} / {imgs.length}</span></>}
 {src?.match(/stock_photo|generic-|stock-photos/i)&&<span className="stock">Stock photo</span>}</div>}
function StockMap({data,open,origin}){
 const host=ref(null),[error,err]=state(false)
 effect(()=>{let m,dead=false
 const init=()=>{if(dead)return;const L=window.L;if(!L){err(true);return}
 m=L.map(host.current,{scrollWheelZoom:true,zoomAnimation:false,fadeAnimation:false}).setView(origin,9)
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(m)
 let errors=0;tiles.on('tileerror',()=>{if(++errors>9)err(true)});tiles.on('tileload',()=>{errors=0;err(false)})
 let points=new Map();for(const c of data){let key=c.lat+','+c.lng;if(!points.has(key))points.set(key,[]);points.get(key).push(c)}
 const pins=L.markerClusterGroup?L.markerClusterGroup({maxClusterRadius:42,animate:false,showCoverageOnHover:false,iconCreateFunction:gr=>{const n=gr.getAllChildMarkers().reduce((s,k)=>s+k.options.n,0);return L.divIcon({className:'mapcount cluster',html:'<span>'+n+'</span>',iconSize:[43,38]})}}):L.layerGroup()
 let bounds=[origin]
 L.circleMarker(origin,{radius:7,color:'#fff',fillColor:'#2460ff',fillOpacity:1,weight:3}).bindTooltip('Search origin').addTo(m)
 points.forEach(list=>{let c=list[0],p=[c.lat,c.lng];bounds.push(p)
 let icon=L.divIcon({className:'mapcount',html:'<span>'+list.length+'</span>',iconSize:[34,32]})
 let pane=document.createElement('div');pane.className='mapinfo';let title=document.createElement('b');title.innerText=spot(c)+' · '+list.length;pane.append(title)
 for(let x of list){let b=document.createElement('button');b.innerText=name(x)+' · '+money(x.price)+'\n'+x.seller;b.onclick=()=>open(x);pane.append(b)}
 L.marker(p,{icon,n:list.length}).addTo(pins).bindPopup(pane,{maxWidth:305,minWidth:240})})
 pins.addTo(m);if(bounds.length>1)m.fitBounds(bounds,{padding:[28,28],maxZoom:12,animate:false})
 }
 const script=(path,done,fail)=>{let el=document.createElement('script');el.src='./maps/'+path+'.js';el.onload=done;el.onerror=fail;document.head.append(el)}
 const cluster=()=>window.L?.markerClusterGroup?init():script('cluster',init,init)
 if(window.L)cluster();else script('leaflet',cluster,()=>err(true))
 return ()=>{dead=true;m?.remove()}
 },[data,origin])
 return <><div className="mapbox" ref={host}/><div className="mapnote">{error?'Map tiles unavailable. Use the seller links below. ':'Select a marker to browse listings. '}Markers use seller, ZIP or city coordinates. Distances are straight-line estimates.</div></>
}
function Guide({close}){return <Modal type="smallDialog" close={close}><div className="pad"><h2>How we rate prices</h2><a href="./value.html" className="link">Compare model years and resale estimates <ChevronRight/></a><p><a href="./luxury.html" className="link">Compare luxury as a percentage of price <ChevronRight/></a></p><p>Each listing is compared with the median asking price of other vehicles in the 150-mile area, independent of your filters. The comparison matches model year, trim, powertrain, drivetrain and condition. Used and certified vehicles must also be within 15,000 miles of the odometer reading. We compare factory-certified vehicles separately from third-party programs. Unclear certification means limited data.</p>
{['Verified clean history and at least 8% and $3,000 below the median. New vehicles must also be below documented MSRP.','At least 3% below the median. A price rating alone does not verify history.','Within 3% of the median','3% to under 8% above the median','At least 8% above the median','Fewer than four matching VINs across two sellers, missing key data or pickup only','A reported accident, title issue, open recall or other history concern','The discount qualifies, but a current clean history report is missing.'].map((t,i)=><div key={i} className="rule"><Badge c={{rate:i}}/><span>{t}</span></div>)}
<p>Every STEAL needs a CARFAX or AutoCheck record checked within seven days for that VIN showing a clean title and no reported accidents or damage. Conflicting warnings take priority. New and certified cars follow the same rule.</p>
<p>We exclude older sources, conditional prices, history warnings and pickup-only cars from the benchmark. Prices include known shipping charges for comparison. Fees, taxes, incentives, options and unreported damage may change the value. A price badge cannot establish condition or a guaranteed purchase price.</p></div></Modal>}
function mapsLink(x){return <a className="directions" target="_blank" rel="noreferrer" href={directions(x)}><Navigation size={15}/>Directions from Lindbergh</a>}
function csvExport(data){
 const cols=['year','model','trim','condition','fuel','drive','price','miles','shipping','audio','seller','address','city','state','zip','distance','geo','pickupOnly','origin','rating','median','certification','risk','historyStatus','historyURL','firstSeen','priceChange','changedAt','vin','url']
 const cell=v=>'"'+String(v??'').replace(/^([@+=-])/,"'$1").replaceAll('"','""')+'"'
 const txt=[cols.join(','),...data.map(c=>cols.map(k=>cell(k==='rating'?rates[c.rate]:k==='historyURL'?historyURL(c):c[k])).join(','))].join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv'}));a.download='Motorlist-Atlanta.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function Review({c,close,save,saved,choose,compared,open,updated}){
 const [copied,copy]=state(false)
 const report=historyURL(c)
 let specs=[['Condition',c.condition],['Mileage',mileage(c)],['Powertrain',c.fuel],['Drivetrain',c.drive],['Exterior',c.color],['Interior',c.interior],['Transmission',c.transmission],['Engine',c.engine],['Horsepower',c.hp],['Listed MPG',c.mpg],['Listed MSRP',c.msrp?money(c.msrp):null],['Stock number',c.stock],['Availability',c.availability],['Source date',c.listed],['Owners',c.owners],['Certification',[c.certifier,c.certification].filter(Boolean).join(' · ')],['Reported recalls',c.recalls],['Reported title',c.title],['Accidents',c.accidents??(c.accidentReported!=null?(c.accidentReported?'Reported':'None reported'):null)],['Prior use',c.priorUse],['Fee disclosure',c.fees],['Market days',c.daysOnMarket],['Original location',c.origin],['Shipping',c.shipping!=null?money(c.shipping):null]]
 return <Modal close={close} type="review"><div className="reviewTop"><div className="reviewPic"><Picture c={c} big/></div>
 <section className="summary"><Badge c={c}/><h2>{name(c)}</h2><p>{c.condition} · {c.fuel} · {mileage(c)}</p><h2>{money(c.price)}</h2>
 {c.shipping>0&&<p>+ {money(c.shipping)} for delivery or pickup</p>}
 {c.priceChange<0&&<span className="gain">Price down {money(-c.priceChange)}</span>}
 <div className="place"><b>{c.seller}</b>{c.phone&&<a className="link" href={"tel:"+String(c.phone).replace(/[^0-9+]/g,"")}>{c.phone}</a>}<span>{[c.address,spot(c),c.zip].filter(Boolean).join(', ')}</span><span>{c.distance.toFixed(1)} mi · {c.geo} estimate</span>{c.availability&&<span>{c.availability}</span>}{mapsLink(c)}</div>
 <div className="action"><a className="primary" href={c.url} target="_blank" rel="noreferrer">View listing</a><button onClick={()=>save(c.vin)} className={'square'+(saved?' liked':'')} aria-label={heartTxt(saved)}><Heart fill={saved?'currentColor':'none'}/></button><button className={'square'+(compared?' chosen':'')} aria-label="Compare vehicle" onClick={()=>choose(c.vin)}><Columns2/></button></div>
 </section></div><div className="reviewBody">
 {c.historyStatus==='clean'&&<p className="historyClean"><BadgeCheck size={18}/>Clean title and no accidents or damage reported. {c.historyEvidence.provider} checked {stamp(c.historyEvidence.checkedAt)}.</p>}
 {c.historyStatus==='unknown'&&<p className="historyPending"><Clock3 size={17}/>History unverified. A current VIN report showing a clean title and no accidents or damage is required for STEAL.</p>}
 {c.risk&&<p className="caution"><TriangleAlert/>{c.risk}. Review the vehicle history before considering this offer.</p>}
 {report&&<a className="link" href={report} rel="noreferrer" target="_blank">View history source <ChevronRight size={16}/></a>}
 {c.recalls==='Open recalls reported'&&<a href={'https://www.nhtsa.gov/recalls?vin='+c.vin} className="link" rel="noreferrer" target="_blank">Check current recall status at NHTSA</a>}
 <section className="valuation"><div className="valuationHead"><h3>Local price comparison</h3>{c.median?<b className={c.diff>0?'gain':''}>{delta(c)} · {Math.abs(100*c.pct).toFixed(1)}%</b>:null}</div>
 {c.median?<><p>{money(c.median)} median across {c.peers.length} other {c.condition.toLowerCase()} listings with the same year, trim, powertrain and drivetrain{c.model==='RZ'?' and matching wheels':''}{c.condition!=='New'?' and within 15,000 odometer miles':''}. Options, history and fees can differ.</p>
 {c.stickerCheck&&c.pct>=.08&&c.diff>=3000&&<p className="caution">{c.msrp?'The asking price is at or above the listed MSRP of '+money(c.msrp)+'.':'MSRP is missing.'} A new vehicle needs a documented discount from MSRP to qualify as a STEAL.</p>}
 <details><summary>View comparable cars <ChevronDown/></summary><div className="peerlist">{[...c.peers].sort((a,b)=>a.distance-b.distance).map(p=><button key={p.vin} onClick={()=>open(p)}><span>{p.seller} · {mileage(p)}</span><b>{money(cost(p))}</b><ChevronRight/></button>)}</div></details></>:<p>{c.stale||c.priceStatus==='conditional'?'This quote needs fresh, unconditional pricing before we grade it.':c.risk?'History flags make this an unreliable price comparison.':c.pickupOnly?'Off-site vehicles for local pickup are outside the local benchmark.':'We need at least four comparable vehicles from two sellers and matching vehicle details to assign a price badge.'}</p>}
 </section>
 {c.stale&&<p className="caution">Older listing. Verify availability and current price.</p>}
 {c.notes&&<p className="caution">{c.notes}</p>}
 {(c.opportunities||[]).map(o=><p key={o.id}><b>{categories.find(i=>i[0]===o.id)?.[1]}</b> · {o.detail}</p>)}
 <PriceTrail c={c} updated={c.observedAt||updated}/>
 <CostLab list={[c]}/>
 <h3>Equipment {c.audio&&<span className="audio"><AudioLines/>{c.audio}</span>}</h3>
 <AudioProof c={c}/>
 <div className="tags">{(c.features||[]).map(f=><span key={f}>{f}</span>)}</div>
 <h3>Vehicle details</h3><div className="vin">VIN {c.vin} <button onClick={async()=>{try{await navigator.clipboard.writeText(c.vin);copy(true)}catch{window.prompt('Copy VIN',c.vin)}}}>{copied?<Check/>:<Copy/>}{copied?'Copied':'Copy'}</button></div>
 <dl>{specs.filter(([k,v])=>v!=null&&v!=='').map(([k,v])=><div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>
 <h3>Listings for this VIN</h3><div className="offers">{c.links.map(x=><a key={x.url} href={x.url} target="_blank" rel="noreferrer"><Store/><b>{x.label==='Dealer'?c.seller:x.label}</b><strong>{money(x.price)}</strong><ChevronRight/></a>)}</div>
 {c.dealerPage&&<a className="link" href={c.dealerPage} target="_blank" rel="noreferrer">Check earlier dealer listing for this VIN</a>}
 <p>Offer observed {stamp(c.observedAt||updated)}. Sources can disagree or change. Confirm availability, vehicle history and the final written price with the seller.</p></div></Modal>
}
function Comparison({list,choose,open}){
 const lines=[['Asking price',x=>money(x.price)],['Deal rating',x=><Badge c={x}/>],['Compared with median',x=>delta(x)],['Condition',x=>x.condition],['Mileage',mileage],['Powertrain',x=>x.fuel],['Drivetrain',x=>x.drive],['Audio',x=>x.audio||(x.model==='RZ'&&x.year===2026&&x.trim.startsWith('350e')?'Lexus 10-speaker':'Unconfirmed')],['Wheels',x=>x.wheelSize?x.wheelSize+' inches':null],['80% to 20% when new',cityRange],['Exterior',x=>x.color],['Interior',x=>x.interior],...cats.map(([k])=>[k,c=>opt(c,k)?'Listed':'Unconfirmed']),['Vehicle history',x=>x.risk||(x.historyStatus==='clean'?'Verified clean · '+x.historyEvidence.provider:'Unverified')],['Distance',x=>x.distance.toFixed(1)+' mi'],['Seller',c=>c.seller],['Location',spot],['VIN',c=>c.vin]]
 return <div className="tableWrap"><table><thead><tr><th>Compare</th>{list.map(c=><th key={c.vin}><button className="link" onClick={()=>choose(c.vin)}>Remove</button><Picture c={c}/><button onClick={()=>open(c)}>{name(c)}</button></th>)}</tr></thead><tbody>{lines.map(([label,fn])=><tr key={label}><th>{label}</th>{list.map(c=><td key={c.vin}>{fn(c)??'—'}</td>)}</tr>)}<tr><th>Original offer</th>{list.map(c=><td key={c.vin}><a href={c.url} target="_blank" rel="noreferrer" className="link">View listing</a></td>)}</tr></tbody></table></div>
}
function prepare(cars){
 for(let c of cars){
 c.body=[name(c),c.vin,c.seller,c.city,c.state,c.stock,c.interior,c.color,c.fuel,c.audio,c.condition,c.drive,c.wheelEvidence,c.range,...c.links.map(x=>x.label),...(c.features||[])].join(' ').toLowerCase()
 c.paint=Object.entries(colors).find(([k,re])=>re.test(c.color||''))?.[0]||'Other'
 c.sources=known(c.links.map(l=>l.label))
 }
 return grade(cars)
}
function rank(c){
 return (c.risk?-200:0)+(c.images?.length?45:0)+(c.images?.[0]?.match(/stock_photo|generic-|stock-photos/i)?-17:0)+(c.fuel==='Plug-in hybrid'?21:0)+(c.audio?15:0)+(c.rate===0?18:c.rate===1?12:c.rate===2?6:0)-c.distance*.31+Math.max(-8,Math.min(8,c.pct*60))+((c.rate<2&&c.images?.length>2)?15:0)
}
function arrange(list,sort){
 const items=list.slice()
 const methods=[(a,b)=>b.rank-a.rank,(a,b)=>a.rate-b.rate||b.pct-a.pct,(a,b)=>a.price-b.price,(a,b)=>b.price-a.price,(a,b)=>a.distance-b.distance,(a,b)=>(a.miles??Infinity)-(b.miles??Infinity),(a,b)=>b.year-a.year,(a,b)=>(a.priceChange||0)-(b.priceChange||0)]
 const method=methods[sorts.indexOf(sort)]||methods[0]
 items.sort((a,b)=>method(a,b)||a.distance-b.distance||a.price-b.price)
 if(sort!==sorts[0])return items
 const pools=['RAV4','NX','RX','RZ'].map(k=>items.filter(c=>c.model===k));let result=[]
 while(pools.some(p=>p.length)){for(let p of pools)if(p.length)result.push(p.shift())}
 return result
}
export default function Market(){
 const [inventory,setInv]=state([]),[updated,setUpdated]=state(null),[busy,setBusy]=state(true),[issue,setIssue]=state(''),[f,setF]=state(defaults),[sort,setSort]=state(sorts[0]),[view,setView]=state('Grid'),[tab,setTab]=state('Inventory'),[saved,setSaved]=state([]),[comp,setComp]=state([]),[panel,setPanel]=state(''),[selected,setSel]=state(''),[limit,setLimit]=state(24),[origin,setOrigin]=state(point),[locationMsg,setLocationMsg]=state(''),[toast,tell]=state('')
 const timer=ref(null),top=ref(null),latest=ref(null),loading=ref(false)
 const [watches,setWatches]=state(examples),[editing,edit]=state(null),[activity,setActivity]=state(null),[seen,mark]=state(null)
 function changeWatches(items){setWatches(items);persist('watches',items);edit(null)}
 function makeWatch(){const label=[...f.models,...f.power,...f.audio,f.trim,f.q,f.max&&'Up to '+money(+f.max)].filter(Boolean).join(' · ');edit({filters:{...f,arrivals:false,drops:false},label:label.slice(0,64)||'My Atlanta search'})}
 const msg=v=>{tell(v);clearTimeout(timer.current);timer.current=setTimeout(()=>tell(''),3100)}
 async function loadStock(manual=false){
 if(loading.current)return
 loading.current=true;setBusy(true);setIssue('')
 try{
 const z=await getInventory()
 const fallback=z.fallback
 if(latest.current&&Date.parse(latest.current)>Date.parse(z.updated))throw Error()
 const data=prepare(z.cars);setInv(data);setUpdated(z.updated);setActivity(z.activity||null);latest.current=z.updated
 const last=storage('lastLoaded',null)
 if(last&&Date.parse(last)<Date.parse(z.updated)){persist('baseline',last);mark(last)}
 else if(!last){const b=z.activity?.previousUpdated||z.updated;persist('baseline',b);mark(b)}
 persist('lastLoaded',z.updated)
 if(manual)msg(z.updated===updated?'Already showing the latest available inventory.':'Inventory updated.')
 if(fallback)setIssue('Some sources could not refresh. Check the dates and prices before traveling.')
 else if(Date.now()-Date.parse(z.updated)>36*3600000)setIssue('This inventory is over 36 hours old. Check the seller’s page for pricing and availability.')
 }catch{setIssue('Unable to fetch inventory. Try reloading in a moment.')}finally{setBusy(false);loading.current=false}
 }
 effect(()=>{
 let lastCheck=Date.now()
 const checkLatest=async()=>{if(document.hidden||Date.now()-lastCheck<300000||loading.current)return
 lastCheck=Date.now()
 await loadStock()}
 const checkTimer=setInterval(checkLatest,15*60000)
 document.addEventListener('visibilitychange',checkLatest)
 window.addEventListener('focus',checkLatest)
 return ()=>{clearInterval(checkTimer);document.removeEventListener('visibilitychange',checkLatest);window.removeEventListener('focus',checkLatest)}
 },[])
 effect(()=>{const prior=storage('watches',examples).map(w=>w.id==='rz'?{...w,filters:{...w.filters,exactRZ:true}}:w)
 const existing=storage('range-added',false)||prior.some(w=>w.id==='rz')?prior:[...prior,examples[0]]
 const importing=location.hash.startsWith('#targets=')
 const migrated=installNxLuxury(watchList(existing,storage('six-added',false),storage('limits-added',false)?'':location.hash),storage('nx-luxury-added',false))
 if(importing){
  if(migrated.some(w=>w.target&&!existing.find(x=>x.id===w.id)?.target)){persist('limits-added',true);msg('Price targets saved on this browser.')}
  window.history.replaceState(null,'',location.pathname+location.search)
 }
 persist('six-added',true);persist('nx-luxury-added',true)
 setWatches(migrated);persist('watches',migrated);persist('range-added',true);mark(storage('baseline',null));setSaved(storage('saved',legacy('saved')));setComp(storage('compare',legacy('compare')));loadStock()
 const u=new URLSearchParams(location.search)
 if(u.get('fuel')==='phev'||u.get('audio')||u.get('deal')==='steal')setF({...defaults,power:u.get('fuel')==='phev'?['Plug-in hybrid']:[],audio:u.get('audio')==='jbl'?['JBL']:u.get('audio')==='ml'?['Mark Levinson']:[],rating:u.get('deal')==='steal'?[0]:[]})
 const preset=[nxLuxury,ravPlug].find(w=>w.id===u.get('watch'))
 if(preset){
  const filters={...defaults,...preset.filters}
  if(preset===ravPlug&&u.get('audio')==='all')filters.audio=[]
  setF(filters);setSort('Lowest price')
 }
 if(u.get('model')==='rz'){
  const year=Number(u.get('year'))
  setF(f=>({...f,models:['RZ'],years:Number.isInteger(year)&&year>=2023?[year]:[]}))
  setSort('Lowest price')
 }
 if(u.get('watch')==='rz'){setF({...defaults,...examples[0].filters});setSort('Lowest price')}
 if(categories.some(c=>c[0]===u.get('opportunity')))setF(f=>({...f,opportunity:u.get('opportunity')}))
 if(u.get('tab')==='watch')setTab('Watch')
 if(u.get('proof')==='sticker')setF(f=>({...f,proof:true}))
 const onHash=()=>setSel(location.hash.slice(1))
 onHash();window.addEventListener('hashchange',onHash)
 return ()=>window.removeEventListener('hashchange',onHash)},[])
 const data=memo(()=>inventory.map(c=>{const d=origin===point?c.distance:distance(origin,[c.lat,c.lng]);const x={...c,distance:Math.round(d*10)/10};x.rank=rank(x);const since=Date.parse(seen||activity?.previousUpdated||updated)
 x.added=Date.parse(c.firstSeen)>since;x.dropped=c.priceChange<0&&Date.parse(c.changedAt)>since
 return x}),[inventory,origin,seen,activity,updated])
 const byVin=memo(()=>new Map(data.map(c=>[c.vin,c])),[data])
 const save=id=>{const v=check(saved,id);setSaved(v);persist('saved',v);msg(v.includes(id)?'Vehicle saved on this device.':'Removed from saved vehicles.')}
 const choose=id=>{if(!comp.includes(id)&&comp.length>=4){msg('Compare up to four cars. Remove a car to add another.');return}const v=check(comp,id);setComp(v);persist('compare',v)}
 const open=c=>{if(c){window.history.replaceState(null,'','#'+c.vin);setSel(c.vin)}else{history.replaceState(null,'',location.pathname+location.search);setSel('')}}
 const field=(key,val)=>{setF(i=>({...i,[key]:val}));setLimit(24)}
 const reset=()=>{setF(defaults);setLimit(24)}
 const tabTo=t=>{setTab(t);reset();history.replaceState(null,'',location.pathname+(t==='Watch'?'?tab=watch':''));setView('Grid');window.scrollTo({top:0,behavior:'instant'})}
 const cmp=comp.map(x=>byVin.get(x)).filter(Boolean)
 const activeSaved=saved.map(x=>byVin.get(x)).filter(Boolean)
 const valid=data.filter(c=>!c.pickupOnly||f.online||tab!=='Inventory')
 const base=tab==='Saved'?valid.filter(c=>saved.includes(c.vin)):valid
 function matches(f,savedOnly=false){
 const has=(arr,x)=>!arr.length||arr.includes(x)
 const words=f.q.toLowerCase().trim().split(/\s+/)
 return data.filter(c=>watchEligible(c,f)&&(!savedOnly||saved.includes(c.vin))&&(!c.pickupOnly||f.online||savedOnly)&&(!f.opportunity||c.opportunities?.some(o=>o.id===f.opportunity))&&(!f.drops||c.dropped)&&(!f.arrivals||c.added)&&(!f.proof||proof(c))&&c.distance<=Number(f.radius)&&has(f.models,c.model)&&has(f.years,c.year)&&has(f.status,c.condition)&&has(f.drive,c.drive)&&has(f.rating,c.rate)&&has(f.power,c.fuel)&&has(f.audio,c.audio)&&has(f.paint,c.paint)&&(!f.min||c.price>=+f.min)&&(!f.max||c.price<=+f.max)&&(!f.odometer||(Number.isFinite(c.miles)&&c.miles>=0&&c.miles<=+f.odometer))&&(!f.trim||c.trim===f.trim)&&(!f.seller||c.seller===f.seller)&&(!f.sources.length||f.sources.some(s=>c.sources.includes(s)))&&(!f.safe||!c.risk)&&(!f.photo||c.images?.length)&&f.features.every(x=>opt(c,x))&&words.every(x=>c.body.includes(x)))
 }
 const cars=memo(()=>arrange(matches(f,tab==='Saved'),sort),[data,f,tab,saved,sort])
 const changes=memo(()=>{const local=data.filter(c=>!c.pickupOnly);return {added:local.filter(c=>c.added),drops:local.filter(c=>c.dropped),proved:local.filter(proof),steals:local.filter(c=>c.rate===0)}},[data])
 const tracked=memo(()=>watches.map(w=>({...w,pending:w.id===nxLuxury.id?matches({...defaults,...w.filters,audio:[],features:[],needsOptions:true}).length:w.filters.current&&w.filters.audio?.length?matches({...defaults,...w.filters,audio:[],needsAudio:true}).length:0,list:matches({...defaults,...w.filters}).sort((a,b)=>a.price-b.price)})),[data,watches])
 function show(key,w){
 if(key==='saved')return tabTo('Saved')
 tabTo('Inventory')
 if(key==='new'){msg('Choose your filters, then use the bookmark in the search bar.');return}
 const filters={...defaults,...w?.filters}
 if(key==='target')filters.max=String(Math.min(+filters.max||Infinity,+w.target))
 if(key==='steals')filters.rating=[0]
 if(['drops','proof','arrivals'].includes(key))filters[key]=true
 if(key==='watch'&&w?.id==='rz')history.replaceState(null,'',location.pathname+'?watch=rz')
 if(key==='watch'&&[nxLuxury.id,ravPlug.id].includes(w?.id))history.replaceState(null,'',location.pathname+'?watch='+w.id)
 setF(filters);setSort(key==='drops'?'Largest price drop':key==='target'||key==='watch'?'Lowest price':'Recommended')
 }
 const filters=Object.entries(f).filter(([k,v])=>Array.isArray(v)?v.length:v!==defaults[k])
 const checkGroup=(k,v)=><Checks items={v} selected={f[k]} change={sel=>field(k,sel)}/>
 const select=(k,list,initial,label)=><Choice v={f[k]} label={label||initial} on={v=>field(k,v)} initial={initial} list={list}/>
 const quick=(group,key,label,icon)=><Seg active={f[group].includes(key)} onClick={()=>field(group,check(f[group],key))}>{icon}{label}</Seg>
 const counts=(arr,k)=>arr.map(([id,l])=>[id,l,base.filter(c=>c[k]===id).length])
 const sidebar=<aside><header><h3><SlidersHorizontal/> Filters</h3><button className="link" onClick={reset}>Reset all</button></header>
 <FilterGroup label="Model">{checkGroup('models',counts(Object.entries(models),'model'))}</FilterGroup>
 {f.models.includes('RZ')&&<label className="tick"><input type="checkbox" checked={f.exactRZ} onChange={()=>field('exactRZ',!f.exactRZ)}/>2026 RZ 350e · verified 18″ only</label>}
 <FilterGroup label="Price"><div className="money"><label>$<input type="number" min={0} placeholder="Min" value={f.min} aria-label="Minimum price" onChange={e=>field('min',e.target.value)}/></label><span>–</span><label>$<input type="number" placeholder="Max" min={0} aria-label="Maximum price" value={f.max} onChange={e=>field('max',e.target.value)}/></label></div><div className="rangebox"><input type="range" step="500" min="15000" max="100000" aria-label="Maximum price slider" value={f.max||100000} style={{'--pos':Math.min(100,Math.max(0,((f.max||100000)-15000)*100/85000))+'%'}} onChange={e=>field('max',e.target.value==='100000'?'':e.target.value)}/></div></FilterGroup>
 <FilterGroup label="Condition">{checkGroup('status',counts([['New','New'],['Used','Used'],['CPO','Certified pre-owned']],'condition'))}</FilterGroup>
 <FilterGroup label="Distance">{select('radius',[10,25,50,75,100,125,150].map(i=>[String(i),'Within '+i+' miles']),null,'Radius')}<label className="tick"><input type="checkbox" checked={f.online} onChange={()=>field('online',!f.online)}/>Include out-of-area cars for Atlanta pickup</label></FilterGroup>
 <FilterGroup label="Mileage">{select('odometer',[1000,5000,10000,15000,20000,30000,34999,40000,50000,75000,100000].map(i=>[String(i),'Up to '+count(i)+' mi']),'Any mileage')}</FilterGroup>
 <FilterGroup label="Year">{checkGroup('years',counts(known(base.map(x=>x.year)).reverse().map(x=>[x,x]),'year'))}</FilterGroup>
 <FilterGroup label="Trim">{select('trim',known(base.filter(x=>!f.models.length||f.models.includes(x.model)).map(x=>x.trim)).map(t=>[t,t]),'All trims')}</FilterGroup>
 <FilterGroup label="Powertrain">{checkGroup('power',counts(['Gas','Hybrid','Plug-in hybrid','Electric'].map(x=>[x,x]),'fuel'))}</FilterGroup>
 <FilterGroup label="Deal rating">{checkGroup('rating',counts(rates.map((l,i)=>[i,l]),'rate'))}<button className="link ratingInfo" onClick={()=>setPanel('guide')}>How ratings work</button></FilterGroup>
 <FilterGroup label="Drivetrain">{checkGroup('drive',[['AWD','All-wheel drive'],['FWD','Front-wheel drive']])}</FilterGroup>
 <FilterGroup label="Features" expanded={false}>{checkGroup('features',cats.map(([x])=>[x,x]))}</FilterGroup>
 <FilterGroup label="Exterior color" expanded={false}>{checkGroup('paint',Object.keys(colors).concat('Other').map(c=>[c,c]))}</FilterGroup>
 <FilterGroup label="Seller & source">{select('seller',known(base.map(x=>x.seller)).map(n=>[n,n]),'All sellers')}{checkGroup('sources',known(base.flatMap(x=>x.sources)).map(x=>[x,x==='Dealer'?'Dealer website':x]))}</FilterGroup>
 <FilterGroup label="Buying opportunities" expanded={false}>{select('opportunity',categories.map(([id,label])=>[id,label]),'All opportunities')}</FilterGroup>
 <FilterGroup label="Tracking"><label className="tick"><input type="checkbox" checked={f.proof} onChange={()=>field('proof',!f.proof)}/>Sticker-verified audio</label><label className="tick"><input type="checkbox" checked={f.arrivals} onChange={()=>field('arrivals',!f.arrivals)}/>Just added</label><label className="tick"><input type="checkbox" checked={f.drops} onChange={()=>field('drops',!f.drops)}/>Price drops</label></FilterGroup>
 <FilterGroup label="Other filters"><label className="tick"><input type="checkbox" checked={f.safe} onChange={()=>field('safe',!f.safe)}/>Hide history warnings</label><label className="tick"><input type="checkbox" checked={f.photo} onChange={()=>field('photo',!f.photo)}/>Photos only</label></FilterGroup>
 </aside>
 const modes=[['Grid',LayoutGrid],['List',List],['Map',MapIcon]]
 const countFilter=filters.reduce((n,[,x])=>n+(Array.isArray(x)?x.length:1),0)
 function card(c){
 const heart=saved.includes(c.vin),picked=comp.includes(c.vin)
 return <article key={c.vin} className={'card'+(picked?' picked':'')} onClick={()=>open(c)}>
 <div className="media"><Picture c={c}/><Badge c={c}/><button aria-label={heartTxt(heart)} className={'circle heart'+(heart?' liked':'')} onClick={e=>{e.stopPropagation();save(c.vin)}}><Heart fill={heart?'currentColor':'none'}/></button></div>
 <div className="carText">
 <div className="eyebrow"><span>{c.availability==='In transit'?'In transit':c.condition==='CPO'?'Certified':c.condition}</span><i/>{mileage(c)}{c.model==='RZ'&&c.wheelSize&&<span className="hasAudio">{c.wheelSize}″ wheels</span>}{c.audio&&<span className="hasAudio" title="Premium audio listed">{proof(c)?<BadgeCheck/>:<AudioLines/>}{c.audio}</span>}</div>
 <h3><button onClick={e=>{e.stopPropagation();open(c)}}>{name(c)}</button></h3>
 <div className="basic">{c.fuel}<i/>{txt(c)}{c.color&&<><i/><span>{c.color}</span></>}</div>
 <div className="price"><strong>{money(c.price)}</strong>{c.rate===6?<span className="flag">{c.risk}</span>:c.median?<span className={c.rate<=1?'gain':c.rate===3||c.rate===4?'loss':''}>{delta(c)}</span>:c.shipping>0?<span>+ {money(c.shipping)} shipping</span>:c.priceChange<0?<span className="gain">Down {money(-c.priceChange)}</span>:null}</div>
 {(c.stale||c.priceStatus==='conditional')?<span className="changeMark">{c.stale?'Older source':'Conditional price'}</span>:(c.dropped||c.added)&&<span className="changeMark">{c.dropped?<><TrendingDown/>Down {money(-c.priceChange)}</>:'Just added'}</span>}
 <footer><div><b title={c.seller}>{c.seller}</b><span><MapPin/>{spot(c)}<i/>{c.distance.toFixed(1)} mi</span></div>
 <button className={'compare'+(picked?' chosen':'')} aria-label={picked?'Remove from comparison':'Add to comparison'} aria-pressed={picked} title={picked?'Remove from comparison':'Add to comparison'} onClick={e=>{e.stopPropagation();choose(c.vin)}}>{picked?<Check/>:<GitCompareArrows/>}</button></footer>
 </div></article>}
 const pageTitle=tab==='Inventory'?'Vehicle inventory':tab==='Saved'?'Saved vehicles':tab==='Watch'?'Market watch':'Compare vehicles'
 const originName=origin[0]===point[0]&&origin[1]===point[1]?'Lindbergh, Atlanta':'Current location'
 return <>
 <header className="nav"><div className="wrap navbar"><button className="brand" onClick={()=>tabTo('Inventory')}><svg viewBox="0 0 46 32" width="41" height="31" fill="currentColor" aria-hidden="true"><path d="M0 29 14 3h9L9 29zm13 0L27 3h9L22 29zm13 0 11-21 9 21H35l-1-5-3 5z"/></svg>Motorlist</button>
 <nav>{[['Inventory',Car],['Watch',Activity],['Saved',Heart],['Compare',Columns2]].map(([t,Icon])=><Seg key={t} active={tab===t} onClick={()=>tabTo(t)}><Icon/>{t}{t==='Watch'&&tracked.some(w=>w.list.some(c=>c.added||c.dropped))&&<i className="newPulse"/>}{t!=='Inventory'&&t!=='Watch'&&<small>{t==='Saved'?activeSaved.length:cmp.length}</small>}</Seg>)}</nav>
 <button className="loc" onClick={()=>setPanel('place')}><MapPin/>{originName}<ChevronDown/></button></div></header>
 <main className="wrap" ref={top}>
 <div className="heading"><div><h1>{pageTitle}</h1>
 <p>{busy&&!updated?'Loading vehicles…':tab==='Watch'?'Your searches and local market changes':tab==='Compare'?cmp.length+' of 4 selected':<><b>{count(cars.length)}</b> vehicles <span>from {count(new Set(cars.map(v=>v.seller)).size)} sellers</span> within {f.radius} miles</>}</p></div>
 <div className="time">{updated&&<span>Updated {stamp(updated)}</span>}<button className={'refresh'+(busy?' spinning':'')} disabled={busy} onClick={()=>loadStock(true)} aria-label="Reload latest inventory" title="Reload latest inventory"><RefreshCw/></button><button className="guide" onClick={()=>setPanel('guide')}><Info/>Deal guide</button></div></div>
 {issue&&<p className="caution">{issue}</p>}
 {tab==='Watch'?<WatchHome watches={tracked} edit={w=>{const {list,pending,...item}=w;edit(item)}} show={show} open={open} changes={changes} activity={activity} updated={updated} saved={activeSaved} missing={saved.filter(id=>!byVin.has(id))} source={()=>setPanel('data')} seen={seen===updated?'current':seen?stamp(seen):null} read={()=>{mark(updated);persist('baseline',updated);msg('Changes marked as seen.')}}/>:tab==='Compare'?(cmp.length?<><CostLab list={cmp}/><Comparison list={cmp} open={open} choose={choose}/><button className="link mt" onClick={()=>tabTo('Inventory')}>Choose more vehicles</button></>:<Empty title="No cars selected" explain="Use the comparison icon on a car to compare up to four vehicles." go={()=>tabTo('Inventory')}/>):tab==='Saved'&&!activeSaved.length?<Empty title="Your saved list is empty" explain="Select the heart on a car to save it on this device." go={()=>tabTo('Inventory')}/>:<div className="workspace"><div className="side">{sidebar}</div><div className="browse">
 <div className="bar"><div className="search"><Search/><input value={f.q} onChange={e=>field('q',e.target.value)} placeholder="Search model, trim, dealer or VIN" aria-label="Search all listings"/>{f.q&&<button onClick={()=>field('q','')} aria-label="Clear search"><X/></button>}<button className="saveView" onClick={makeWatch} title="Watch search" aria-label="Watch search"><BookmarkPlus/><span>Watch search</span></button></div>
 <button className="mobileFilter" onClick={()=>setPanel('filter')}><SlidersHorizontal/>Filters {countFilter||''}</button>
 <div className="sort"><ArrowUpDown/><Choice label="Sort results" v={sort} on={v=>{setSort(v);setLimit(24)}} list={sorts.map(x=>[x,x])}/></div>
 <div className="modes">{modes.map(([label,I])=><Seg key={label} title={label+' view'} active={view===label} onClick={()=>setView(label)}><I/></Seg>)}</div>
 </div>
 <div className="quick"><Seg active={!filters.length} onClick={reset}>All vehicles</Seg>{quick('rating',0,'Steals',<Flame/>)}{quick('power','Plug-in hybrid','Plug-in hybrid',<PlugZap/>)}{quick('audio','JBL','JBL',<AudioLines/>)}{quick('audio','Mark Levinson','Mark Levinson',<Music2/>)}<button onClick={()=>location.assign('./value.html')}><TrendingDown/>Price by year</button><button className="luxuryChart" onClick={()=>location.assign('./luxury.html')}><ChartNoAxesColumn/>Luxury %</button><button className="export" title="Download filtered listings" aria-label="Download filtered listings" onClick={()=>csvExport(cars)}><Download/>CSV</button></div>
 {filters.some(([k])=>!['q','audio','power','rating'].includes(k)||k==='power'&&f.power.some(x=>x!=='Plug-in hybrid')||k==='rating'&&f.rating.some(x=>x!==0))&&<div className="chips">{filters.flatMap(([key,val])=>(Array.isArray(val)?val:[val]).map(x=>[key,x])).filter(([k,x])=>!['q','audio'].includes(k)&&!(k==='rating'&&x===0)&&!(k==='power'&&x==='Plug-in hybrid')).map(([k,x])=><button key={k+x} onClick={()=>field(k,Array.isArray(f[k])?check(f[k],x):defaults[k])}>{k==='rating'?rates[x]:k==='min'?'From '+money(x):k==='max'?'To '+money(x):k==='radius'?x+' mi':k==='odometer'?'Up to '+count(+x)+' mi':k==='online'?'Atlanta pickup':k==='exactRZ'?'350e · 18″ verified':k==='current'?'Recent ads':k==='needsAudio'?'Audio unconfirmed':k==='needsOptions'?'Options to verify':k==='safe'?'No warnings':k==='photo'?'Has photos':k==='proof'?'Sticker verified':k==='arrivals'?'Just added':k==='drops'?'Price drops':String(x)}<X/></button>)}</div>}
 {view==='Map'&&cars.length>0&&<StockMap data={cars} open={open} origin={origin}/>}
 {busy&&!data.length?<div className="cards">{[1,2,3,4,5,6].map(i=><div className="skel" key={i}/>)}</div>:cars.length?<><div className={'cards '+(view==='List'?'rows':'')}>{cars.slice(0,limit).map(card)}</div>
 <div className="more">Showing {count(Math.min(limit,cars.length))} of {count(cars.length)}{cars.length>limit&&<button onClick={()=>setLimit(limit+24)}>Show more vehicles</button>}</div></>:<Empty title={f.rating.length===1&&f.rating[0]===0?'No verified steals match':'No vehicles match'} explain={f.rating.length===1&&f.rating[0]===0?'Steals need a clean title and no reported accidents or damage. See History pending under Deal rating for discounts awaiting verification.':'Try a wider price range, a different model or fewer filters.'} go={reset}/>}
 <p className="fine">Prices are advertised asks before government fees. Distance is straight-line to the seller, pickup point or an approximate ZIP or city center. <button className="link" onClick={()=>setPanel('data')}>Sources and coverage</button></p>
 </div></div>}
 </main>
 {cmp.length>0&&tab!=='Compare'&&<div className="tray"><Columns2/><b>{cmp.length} of 4 selected</b><button className="primary" onClick={()=>tabTo('Compare')}>Compare</button><button aria-label="Clear comparison" onClick={()=>{setComp([]);persist('compare',[])}}><X/></button></div>}
 {selected&&!busy&&!byVin.has(selected)&&<Modal type="smallDialog" close={()=>open(null)}><div className="pad"><h2>Listing unavailable</h2><p>This VIN was absent from our last scan. The seller may have removed the listing or the source may be unavailable.</p><button className="primary" onClick={()=>open(null)}>Browse other listings</button></div></Modal>}
 {selected&&byVin.has(selected)&&<Review key={selected} c={byVin.get(selected)} close={()=>open(null)} open={open} updated={updated} save={save} saved={saved.includes(selected)} choose={choose} compared={comp.includes(selected)}/>}
 {editing&&<Modal type="smallDialog" close={()=>edit(null)}><WatchEditor item={editing} cancel={()=>edit(null)} save={item=>{changeWatches(item.id?watches.map(w=>w.id===item.id?item:w):[...watches,{...item,id:String(Date.now())}]);tabTo('Watch');msg('Watch saved on this browser.')}} remove={()=>{changeWatches(watches.filter(w=>w.id!==editing.id));msg('Watch removed.')}}/></Modal>}
 {panel==='guide'&&<Guide close={()=>setPanel('')}/>}
 {panel==='filter'&&<Modal type="mobilePanel" close={()=>setPanel('')}>{sidebar}<div className="filterFoot"><button className="primary" onClick={()=>setPanel('')}>Show {count(cars.length)} vehicles</button></div></Modal>}
 {panel==='data'&&<Modal type="smallDialog" close={()=>setPanel('')}><div className="pad"><h2>Sources and coverage</h2><p>Last collection {updated&&stamp(updated)}. We combine public sale listings by VIN. Each vehicle shows when its primary offer was observed. Cars.com, Edmunds, Carvana, CarMax and Autotrader include public inventory where available. The same car can appear on multiple sites. We merge local inventory with VIN-specific tracker reports and keep alternate offers in each car’s details.</p>{known(data.flatMap(c=>c.sources)).map(s=><div className="rule" key={s}><b>{s}</b><span>{count(data.filter(c=>c.sources.includes(s)).length)} VINs</span></div>)}<p>Coverage depends on accessible pages. Some sellers, private listings and newly sold vehicles may be missing or outdated. Equipment filters rely on disclosed features. Unknown options may still be installed.</p><p>Recommended mixes models and prioritizes short distance, price, photos, plug-in power and premium audio. Saved and compared vehicles stay on this browser while available.</p><button className="link" onClick={()=>setPanel('guide')}>How deal badges work</button></div></Modal>}
 {panel==='place'&&<Modal type="smallDialog" close={()=>setPanel('')}><div className="pad"><h2>Search location</h2><p>We use Lindbergh Center in Atlanta as the starting point. Inventory covers a 150-mile region around it. The radius uses straight-line miles, so driving routes can be longer.</p><Choice v={f.radius} label="Radius" on={v=>field('radius',v)} list={[10,25,50,75,100,125,150].map(n=>[String(n),'Within '+n+' miles'])}/>
 <button className="placebutton" onClick={()=>{setOrigin(point);setPanel('')}}><MapPin/>Lindbergh, Atlanta{origin===point&&<Check/>}</button>
 <button className="placebutton" onClick={()=>{if(!navigator.geolocation)return setLocationMsg('Location is unavailable in this browser.');setLocationMsg('Waiting for permission…');navigator.geolocation.getCurrentPosition(p=>{setOrigin([p.coords.latitude,p.coords.longitude]);setLocationMsg('');setPanel('')},()=>setLocationMsg('Location unavailable. Lindbergh is still available.'),{timeout:10000})}}><LocateFixed/>Use my location</button>
 <p>{locationMsg||'Your precise location is only used in this tab to recalculate distances to the collected vehicles.'}</p></div></Modal>}
 {toast&&<div className="toast" role="status">{toast}</div>}</>
}
function Empty({title,explain,go}){return <div className="empty"><CarFront/><h2>{title}</h2><p>{explain}</p><button className="primary" onClick={go}>Browse all vehicles</button></div>}
