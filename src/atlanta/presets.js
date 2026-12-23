// Stable IDs let an existing browser keep its own names, limits and deletions.
function watch(id,year,model,trim,plug=false) {
 const audio=model==='RAV4'?'JBL':'Mark Levinson'
 const fuel=plug?'Plug-in hybrid':'Hybrid'
 const suffix=model==='RAV4'?(plug?' plug-in':' Hybrid'):''
 const years=id==='nx-plug'?[year,year+1]:[year]
 return {id,label:years.join(' / ')+' '+model+' '+trim+suffix+' · '+audio,
  filters:{models:[model],years,power:[fuel],trim,audio:[audio],drive:['AWD'],safe:true,current:true}}
}
export const shortlist=[
 watch('nx-plug',2024,'NX','450h+ Luxury',true),
 watch('nx-hybrid',2023,'NX','350h Luxury'),
 watch('rx-hybrid',2023,'RX','350h Luxury'),
 watch('rav-limited',2026,'RAV4','Limited'),
 watch('rx-plug',2024,'RX','450h+ Luxury',true),
 watch('rav-plug',2026,'RAV4','XSE',true)
]
export function watchList(previous,installed,fragment=''){
 const rows=installed?previous:[...shortlist.filter(s=>!previous.some(w=>w.id===s.id)),...previous]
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
 if(f.current&&(c.stale||c.priceStatus==='conditional'||/sold|reserved|unavailable|on hold/i.test(c.availability||'')))return false
 return !(f.needsAudio&&c.audio)
}
