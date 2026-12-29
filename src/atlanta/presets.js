import {exactRZ} from '../live-feed.js'
// Stable IDs let an existing browser keep its own names, limits and deletions.
function watch(id,year,model,trim,plug=false) {
 const audio=model==='RAV4'?'JBL':'Mark Levinson'
 const fuel=plug?'Plug-in hybrid':'Hybrid'
 const suffix=model==='RAV4'?(plug?' plug-in':' Hybrid'):''
 const years=id==='nx-plug'?[year,year+1]:[year]
 return {id,label:years.join(' / ')+' '+model+' '+trim+suffix+' · '+audio,
  filters:{models:[model],years,power:[fuel],trim,audio:[audio],drive:['AWD'],safe:true,current:true}}
}
// Inventory enforces the 2026 model-year floor. Keep years open for later releases.
const oldRavPlug=watch('rav-plug',2026,'RAV4','XSE',true)
export const ravPlug={
 id:oldRavPlug.id,label:'2026+ RAV4 Plug-in Hybrid XSE · JBL',
 filters:{...oldRavPlug.filters,years:[],radius:'150'}
}
function upgradeRavPlug(w){
 if(w.id!==ravPlug.id||w.filters?.years?.length!==1||w.filters.years[0]!==2026)return w
 return {...w,label:w.label===oldRavPlug.label?ravPlug.label:w.label,filters:{...w.filters,years:[]}}
}
export const shortlist=[
 watch('nx-plug',2024,'NX','450h+ Luxury',true),
 watch('nx-hybrid',2023,'NX','350h Luxury'),
 watch('rx-hybrid',2023,'RX','350h Luxury'),
 watch('rav-limited',2026,'RAV4','Limited'),
 watch('rx-plug',2024,'RX','450h+ Luxury',true),
 ravPlug
]
// Separate from the six price-target slots and the broader 2023 hybrid watch.
export const nxLuxury={
 id:'nx-350h-luxury-35k',
 label:'2023–24 NX 350h Luxury · under 35k mi',
 filters:{models:['NX'],years:[2023,2024],trim:'350h Luxury',power:['Hybrid'],drive:['AWD'],
  radius:'150',odometer:'34999',audio:['Mark Levinson'],features:['Panoramic roof','360° camera','Advanced Park'],
  current:true,safe:true}
}
export function installNxLuxury(rows,installed){
 return installed||rows.some(w=>w.id===nxLuxury.id)?rows:[nxLuxury,...rows]
}
export const nxOptions={
 'Panoramic roof':/\bpanoram(?:a|ic)\s+(?:(?:power|slid(?:e|ing)|tilt|glass|fixed|electric|open|sun|moon)[ -]+)*(?:moonroof|sunroof|roof)\b/i,
 '360° camera':/\b(?:360(?:\s*(?:°|º|deg(?:ree)?s?))?[ -]*(?:(?:surround|panoramic) )?(?:camera|view)|panoramic view monitor|surround[ -]view(?: camera)?)\b/i,
 'Advanced Park':/\badvanced park\b/i
}
export function hasOption(c,key){
 return c.features?.some(feature=>nxOptions[key]?.test(feature)&&
   !/\b(?:no|not|without|missing|unconfirmed|unverified|unavailable)\b/i.test(feature))||false
}
export function needsNxOptions(c){
 return c.audio!=='Mark Levinson'||nxLuxury.filters.features.some(key=>!hasOption(c,key))
}
export function watchList(previous,installed,fragment=''){
 const saved=previous.map(upgradeRavPlug)
 const rows=installed?saved:[...shortlist.filter(s=>!saved.some(w=>w.id===s.id)),...saved]
 // Fragments stay on this device. Do not overwrite a customized target.
 if(!/^#targets=\d{4,6}(-\d{4,6}){5}$/.test(fragment))return rows
 const limits=fragment.slice(9).split('-').map(Number)
 if(limits.some(x=>x<1000))return rows
 return rows.map(w=>{
  const index=shortlist.findIndex(s=>s.id===w.id)
  return index<0||w.target?w:{...w,target:limits[index]}
 })
}
export function watchEligible(c,f){
 if(f.exactRZ&&!exactRZ(c))return false
 if(f.current&&(c.stale||c.priceStatus==='conditional'||/sold|reserved|unavailable|on hold|off market|removed|pending sale|not available/i.test(c.availability||'')))return false
 if(f.needsOptions&&!needsNxOptions(c))return false
 return !(f.needsAudio&&c.audio)
}
