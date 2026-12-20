import {useState} from 'react'
import {cost, money, rating, rates, threshold} from './market.js'

export default function Scenario({car}) {
  const [extra, setExtra] = useState(0)
  const result = rating(car, extra)
  const target = threshold(car)
  const margin = target == null ? null : target - car.price - extra
  const delta = car.median - cost(car) - extra

  return <section className="scenario">
    <div className="scenarioHeader">
      <label htmlFor="extras">What if the dealer adds fees?</label>
      <span className={'badge r' + result}>{rates[result]}</span>
    </div>
    <div className="sliderLine">
      <input id="extras" aria-label="Extra charges on this vehicle" type="range"
        min="0" max="6000" step="50" value={extra}
        onChange={event => setExtra(Number(event.target.value))} />
      <output htmlFor="extras">{money(extra)}</output>
    </div>
    <div className="scenarioResult" aria-live="polite">
      <b>{money(cost(car) + extra)}</b> including delivery and added fees
      <span> · {delta === 0 ? 'At median' : money(Math.abs(delta)) + (delta > 0 ? ' below' : ' above') + ' median'}</span>
    </div>
    {margin != null && <div className="headroom">
      {margin >= 0
        ? 'This deal can absorb ' + money(margin) + ' more before losing its STEAL badge.'
        : 'The price would need to fall by ' + money(-margin) + ' to earn a STEAL badge.'}
    </div>}
    <small>Only this offer changes. The original badge and calculator stay fixed.</small>
  </section>
}
