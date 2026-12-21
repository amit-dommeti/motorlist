import {useEffect, useRef, useState} from 'react'
import {RotateCcw} from 'lucide-react'
import {money, rates} from './market.js'
import {feeRequest, listingUrl, maxFees, offerWithFees, readFees} from './fees.js'
import {Quote} from './CostLab'

function BadgePrice({label, amount, rate}) {
  return <div className="feePrice">
    <small>{label}</small>
    <div>
      <strong>{money(amount)}</strong>
      <span className={'badge r' + rate}>{rates[rate]}</span>
    </div>
  </div>
}

function Budget({offer}) {
  if (offer.ceiling == null) return <div className="feePrice">
    <small>STEAL ceiling</small>
    <strong>Unavailable</strong>
  </div>
  const difference = offer.margin === 0 ? 'At limit'
    : money(Math.abs(offer.margin)) + (offer.margin < 0 ? ' over' : ' left')
  return <div className="feePrice">
    <small>STEAL ceiling</small>
    <div>
      <strong>{money(offer.ceiling)}</strong>
      <b className={offer.margin < 0 ? 'overLimit' : 'gain'}>{difference}</b>
    </div>
  </div>
}

export default function Scenario({car}) {
  const [fees, setFees] = useState(() => typeof location === 'undefined' ? 0 : readFees(location.href, car.vin))
  const panel = useRef(null)
  const offer = offerWithFees(car, fees)

  // On phones a deep link would otherwise open on a full screen of vehicle details.
  useEffect(() => {
    if (!readFees(location.href, car.vin)) return
    const frame = requestAnimationFrame(() => {
      const el = panel.current
      if (el && el.getBoundingClientRect().bottom > window.innerHeight - 30) {
        el.scrollIntoView({block: 'center'})
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [car.vin])

  // Debounce slider drags so changing a fee never floods the browser history.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (location.hash === '#' + car.vin) {
        history.replaceState(null, '', listingUrl(location.href, car.vin, fees))
      }
    }, 150)
    return () => clearTimeout(timer)
  }, [car.vin, fees])

  return <section className="scenario" ref={panel} aria-label="Dealer fee scenario">
    <div className="scenarioHeader">
      <label htmlFor="extras">What if the dealer adds fees?</label>
      <div className="feeActions">
        <button type="button" className="tryFee" aria-pressed={fees === 1000}
          onClick={() => setFees(1000)}>Try $1,000</button>
        <button type="button" disabled={!fees} onClick={() => setFees(0)}>
          <RotateCcw size={15}/>Reset
        </button>
      </div>
    </div>
    <div className="sliderLine">
      <input id="extras" aria-label="Extra charges on this vehicle" type="range"
        min="0" max={maxFees} step="1" value={fees} aria-valuetext={money(fees)}
        onChange={event => setFees(Number(event.target.value))} />
      <output htmlFor="extras">{money(fees)}</output>
    </div>
    <div className="feeComparison" aria-live="polite" aria-atomic="true">
      <BadgePrice label={car.live ? 'Listing subtotal' : 'Before fees'} amount={offer.original} rate={car.rate}/>
      <BadgePrice label={car.live ? 'With extra fees' : 'With fees'} amount={offer.total} rate={offer.rate}/>
      <Budget offer={offer}/>
    </div>
    <small className="feeRule">
      STEAL requires at least 8% and $3,000 below the median{car.condition === 'New'
        ? ', plus a price below MSRP.' : '.'} Totals include known delivery charges and exclude tax.
    </small>
    {offer.counter != null &&
      <Quote label={'Draft a request for ' + money(offer.cut) + ' off'} text={feeRequest(car, offer)}/>}
  </section>
}

