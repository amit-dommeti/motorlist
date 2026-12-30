import {historyIssue,verifiedHistory} from '../history.js'
export const money=n=>n==null?'—':'$'+Math.round(n).toLocaleString('en-US')
export const count=n=>n.toLocaleString('en-US')
export const short=n=>n>999?Number((n/1000).toFixed(1))+'k':n
export const name=c=>c.year+' '+(c.model==='RAV4'?'Toyota RAV4':'Lexus '+c.model)+' '+c.trim
export const cost=c=>c.price+(+c.shipping||0)
export const spot=c=>c.pickupOnly?'Atlanta pickup':c.city+', '+c.state
export const rates=['STEAL','Good deal','Fair price','High price','Bad deal','Limited data','Check history','History pending']
export const point=[33.821995,-84.367447]
export function distance(a,b){
 const r=Math.PI/180
 return 7917.6*Math.asin(Math.sqrt(Math.sin((a[0]-b[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((a[1]-b[1])*r/2)**2))
}
export const cityRange=c=>c.range?Math.round(c.range*.6)+' mi':null
export function stealCeiling(c, shipping=+c.shipping||0, now=Date.now()){
 if(!c.median||c.pickupOnly||c.stale||c.priceStatus==='conditional'||!verifiedHistory(c,now))return null
 if(c.condition==='New'&&!(c.msrp>0))return null
 const msrpCap=c.condition==='New'?Math.ceil(c.msrp-shipping)-1:Infinity
 const target=Math.min(Math.floor(Math.min(c.median*92/100,c.median-3000)-shipping),msrpCap)
 return target>0?target:null
}
export function grade(rows,now=Date.now()){
 const groups=new Map()
 for(let c of rows){
  c.risk=historyIssue(c)
  c.historyStatus=c.risk?'flagged':verifiedHistory(c,now)?'clean':'unknown'
  let k=[c.year,c.model,c.trim,c.model==='RZ'?c.wheelSize||c.vin:'',c.fuel,c.condition,c.drive,c.condition==='CPO'?(c.certification||'unknown'):''].join('|')
  if(!groups.has(k))groups.set(k,[])
  if(!c.stale&&c.priceStatus!=="conditional"&&!c.risk&&!c.pickupOnly&&c.drive&&c.fuel!=='Unlisted'&&c.trim!=='Trim unlisted'&&c.trim!=='Base'&&(c.condition!=='CPO'||!!c.certification))groups.get(k).push(c)
  c.family=k
 }
 for(let c of rows){
  c.rate=c.risk?6:5;c.diff=0;c.pct=0;c.median=null;c.stickerCheck=false
  let peers=groups.get(c.family).filter(b=>c.vin!==b.vin&&(c.condition==='New'||(Number.isFinite(c.miles)&&Number.isFinite(b.miles)&&Math.abs(c.miles-b.miles)<=15000)))
  peers.sort((a,b)=>cost(a)-cost(b))
  c.peers=peers
  if(c.stale||c.priceStatus==="conditional"||peers.length<4||new Set(peers.map(p=>p.seller)).size<2||c.risk||c.pickupOnly)continue
  const mid=peers.length/2
  c.median=Math.round((cost(peers[Math.floor(mid)])+cost(peers[Math.ceil(mid)-1]))/2)
  c.diff=c.median-cost(c);c.pct=c.diff/c.median
  c.stickerCheck=c.condition==='New'&&!(c.msrp>cost(c))
  const bargain=c.diff>=3000&&c.pct>=.08&&!c.stickerCheck
  c.rate=bargain?(stealCeiling(c,undefined,now)!=null?0:7):c.pct>=.03?1:c.pct<=-.08?4:c.pct<=-.03?3:2
 }
 return rows
}
