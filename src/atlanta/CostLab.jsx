"use client"
import React, {useEffect, useRef, useState} from 'react'
import {Calculator, Check, ChevronDown, Copy, RotateCcw} from 'lucide-react'
import {money, name} from './market'
import './costlab.css'

const key = 'ml3-costs-v1'
const signal = 'motorlist-costs-changed'
function read(){
  try {
    const d=JSON.parse(localStorage.getItem(key))
    return d && typeof d==='object' && !Array.isArray(d) ? d : {}
  } catch { return {} }
}

const has = v => v!=='' && v!=null && v!=='.'
const amt = (v, fallback=0) => has(v) && Number.isFinite(+v) && +v>=0 ? +v : fallback
const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const cents = n => Math.round((n+Number.EPSILON)*100)/100

// This mirrors grade() in market.js, with any delivery charge included in the benchmark.
function threshold(c, shipping) {
  if (!c.median || c.risk || c.pickupOnly || (c.condition==='New' && !c.msrp)) return null
  const msrpCap=c.condition==='New' ? c.msrp : Infinity
  const target=Math.min(Math.floor(Math.min(c.median*92/100, c.median-3000)-shipping),
                        Math.ceil(msrpCap-shipping)-1)
  return target>0 ? target : null
}

function estimate(c, f) {
  const price=amt(f.price) || c.price
  const shipping=amt(f.shipping,+c.shipping||0)
  const tax=cents(price*amt(f.tax)/100)
  const total=cents(price+tax+amt(f.fees)+shipping)
  const principal=cents(Math.max(0,total-amt(f.down)))
  const n=amt(f.term), r=amt(f.apr)/1200
  const financed=has(f.apr) && n>=1 && Number.isInteger(n)
  const monthly=!principal ? 0 : !financed ? null : r===0 ? principal/n :
    principal*r/(-Math.expm1(-n*Math.log1p(r)))
  const interest=monthly==null ? null : Math.max(0,cents(monthly*n-principal))
  return {price,shipping,tax,total,principal,monthly,interest,target:threshold(c,shipping)}
}

function request(c,x) {
  const brand=c.audio || (c.model==='RAV4' ? 'JBL' : 'Mark Levinson')
  const other=(c.links||[]).filter(l=>l.price>0 && l.price<c.price).sort((a,b)=>a.price-b.price)[0]
  const best=Math.min(x.price,c.price,other?.price ?? Infinity)
  const ask=x.target && x.target<best ? x.target : best
  const proof=c.model==='RZ'
    ? 'Please send the factory wheel size, a current odometer photo, an EV battery health report, charging campaign records and the warranty start date.'
    : c.vin==='JTM7ERAV0TJ051933'
    ? 'Please confirm the factory EJ nine-speaker JBL system with subwoofer shown on the window sticker.'
    : 'Could you send the original window sticker or build sheet for this VIN so I can check for factory '+brand+' audio?'
  return [
    'Hi, is the '+name(c)+' ('+c.fuel+', VIN '+c.vin+') still available at '+c.seller+'?',
    'I saw it listed for '+money(c.price)+' on '+(c.source==='Dealer'?'your website':c.source)+'.'+
      (other?' I also saw '+money(other.price)+' on '+other.label+' for the same VIN.':'')+
      ' Could you do '+money(ask)+' before taxes and fees, without a trade or required financing?',
    'Please send your written out-the-door total for Atlanta, GA, showing the selling price, taxes, title, registration, dealer fees, delivery and any required add-ons separately. Please flag any conditional rebates and the quote expiration date.',
    proof+(c.condition==='New'?'':' Please also share the vehicle history report and any certification details.')+' Thank you!'
  ].join('\n\n')
}

function Quote({text}) {
  const [status,set]=useState('')
  const box=useRef(null)
  useEffect(()=>set(''),[text])
  async function copy(){
    try { await navigator.clipboard.writeText(text);set('copied') }
    catch { box.current?.focus();box.current?.select();set('manual') }
  }
  return <details className="cl-letter">
    <summary>Request a written quote <ChevronDown/></summary>
    <textarea ref={box} readOnly aria-label="Dealer quote request" value={text} onFocus={e=>e.target.select()}/>
    <button type="button" onClick={copy}>{status==='copied'?<Check/>:<Copy/>}{status==='copied'?'Copied':'Copy message'}</button>
    {status==='manual'&&<small role="status">Select and copy the message above.</small>}
  </details>
}

function Field({label,id,values,edit,hint,unit='$',max=999999}) {
  const whole=id==='term'
  const update=e=>{
    const raw=e.target.value.replace(/[$,\s%]/g,'')
    if ((whole ? /^\d*$/ : /^\d*(?:\.\d{0,2})?$/).test(raw) && (raw==='.'||+raw<=max)) {
      edit({[id]:raw})
    }
  }
  const zero=has(values[id]) && (id==='price'||whole) && +values[id]===0
  return <label>{label}
    <span className="cl-input">
      {unit==='$'&&<i>$</i>}
      <input aria-label={label} inputMode={whole?'numeric':'decimal'} autoComplete="off" value={values[id]??''}
        onChange={update} placeholder={hint||'0'} onBlur={()=>{if(zero||values[id]==='.')edit({[id]:''})}}/>
      {unit!=='$'&&<i>{unit}</i>}
    </span>
  </label>
}

function CarBudget({c,x,f,edit,apply,compare,lowest}) {
  const field=(id,label,hint,unit,max)=><Field {...{id,label,hint,unit,max,values:f,edit}}/>
  const fields=<>
    {field('price','Dealer price',String(c.price))}
    {field('fees','Fees & extras')}
    {field('shipping','Delivery',String(c.shipping||0))}
    {field('tax','Tax rate','0','%',100)}
    {field('down','Cash + net trade')}
    {field('apr','APR','Enter','%',100)}
    {field('term','Loan term','Enter','mo',240)}
  </>
  return <section className="cl-car" aria-label={'Estimate for '+c.vin}>
    <div className="cl-label">
      <div>{compare&&<b>{name(c)}</b>}<small>{compare?c.seller+' · …'+c.vin.slice(-6)+' · ':''}Listed at {money(c.price)}</small></div>
      {Object.values(f).some(has)&&<button type="button" className="cl-action" onClick={()=>edit(null)}><RotateCcw/>Reset</button>}
    </div>
    <div className="cl-fields">{fields}</div>
    {compare&&<button className="cl-action cl-apply" type="button" onClick={apply}>Use these tax and loan terms for all</button>}
    <div className="cl-out">
      <div><span>Estimated out the door</span><b>{money(x.total)}</b></div>
      <div><span>Tax included</span><strong>{money(x.tax)}</strong></div>
      <div><span>Amount financed</span><strong>{money(x.principal)}</strong></div>
      <div><span>Monthly payment</span><strong>{x.monthly==null?'—':usd.format(x.monthly)}</strong></div>
      <div><span>Total interest</span><strong>{money(x.interest)}</strong></div>
      {x.monthly===null&&<small>Enter both APR and months for loan estimates.</small>}
      {amt(f.down)>x.total&&<small>Cash and trade cover the entire estimate.</small>}
      {compare&&<small className="cl-vs">{x.total===lowest?'Lowest estimated total':money(x.total-lowest)+' above the lowest estimate'}</small>}
    </div>
    {x.target!=null?<div className="cl-target">
      <span>STEAL price ceiling</span><strong>{money(x.target)}</strong>
      <small>{x.price>x.target?money(x.price-x.target)+' off the selling price to reach this target.':'This price meets the discount threshold.'} Before tax and fees, with delivery factored in.</small>
    </div>:<small className="cl-na">A STEAL target needs a reliable local benchmark{c.condition==='New'?' and a listed MSRP':''}.</small>}
    <Quote text={request(c,x)}/>
  </section>
}

export default function CostLab({list}){
  const [book,setBook]=useState({})
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    const sync=()=>setBook(read())
    sync()
    window.addEventListener(signal,sync)
    window.addEventListener('storage',sync)
    return ()=>{window.removeEventListener(signal,sync);window.removeEventListener('storage',sync)}
  },[])
  function update(patch,msg=''){
    const next={...book,...patch}
    Object.keys(patch).forEach(vin=>{if(!patch[vin])delete next[vin]})
    setBook(next)
    setNotice(msg)
    try {
      localStorage.setItem(key,JSON.stringify(next))
      window.dispatchEvent(new Event(signal))
    }catch{setNotice('Local storage is unavailable. Inputs will last for this view only.')}
  }
  if(!list?.length)return null
  const rows=list.map(c=>{const f=book[c.vin]||{};return {c,f,x:estimate(c,f)}})
  const lowest=Math.min(...rows.map(r=>r.x.total))
  const compare=rows.length>1
  const filled=rows.every(({f})=>has(f.fees)&&has(f.tax))
  const apply=({tax,down,term,apr})=>update(Object.fromEntries(rows.map(({c,f})=>[c.vin,{...f,tax,down,term,apr}])), 'Tax rate, cash, trade, APR and term applied to all cars.')
  return <details className={'costlab'+(compare?' cl-compare':'')}>
    <summary>
      <Calculator/><b>Purchase calculator</b>
      <span>{compare?'From ':''}{money(lowest)} {filled?'est.':'subtotal'}</span><ChevronDown/>
    </summary>
    <div className="cl-body">
      <div className="cl-note">Use the dealer’s selling price before taxes, fees and delivery. Blank prices follow the listing. Enter tax and fees for a fuller estimate.</div>
      <div className="cl-cards" style={{'--cl-count':rows.length}}>
        {rows.map(({c,f,x})=><CarBudget key={c.vin} {...{c,f,x,compare,lowest}}
          edit={patch=>update({[c.vin]:patch?{...f,...patch}:null})} apply={()=>apply(f)}/>)}
      </div>
      {notice&&<div className="cl-note" role="status">{notice}</div>}
      <div className="cl-note">Estimates use tax on the selling price only, listed delivery if available, and zero for blank fees or taxes. Cash and net trade reduce the loan only. Payments assume a fixed rate. Inputs stay in this browser.</div>
    </div>
  </details>
}
