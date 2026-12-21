import {cats, opt} from './search.js'
import { useState, useEffect, useRef } from 'react';
import CostLab from './CostLab';
import { AudioProof, PriceTrail } from './Watch';
import { Check, ChevronDown, ChevronRight, Flame, Heart, TriangleAlert, Columns2, X, Store, Copy, AudioLines, ExternalLink } from 'lucide-react';
import { money, count, cost, name, spot, rates } from './market.js';
import Vehicle from './Vehicle';
import SellerPhoto from './SellerPhoto';
import Scenario from './Scenario';
const mileage = c => c.miles == null ? 'Miles unlisted' : count(c.miles) + ' mi';
const delta = c => c.median ? c.diff === 0 ? 'At median' : money(Math.abs(c.diff)) + (c.diff > 0 ? ' below' : ' above') + ' median' : '';
const distance = c => c.live ? c.distanceText : c.distance.toFixed(1) + ' mi';
const tracker = c => c.qualified ? 'Qualified deal' : c.trackerStatus === 'lead' ? 'Tracker lead' : 'Unconfirmed';
const checked = c => new Date(c.checkedAt).toLocaleString('en-US', {
  timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
}) + ' ET';
const sourceAge = c => Number.isFinite(c.sourceDays)
  ? (c.sourceDays === 0 ? 'Today' : c.sourceDays + (c.sourceDays === 1 ? ' day' : ' days')) : 'Unknown';

function Badge({
  c
}) {
  return <span className={'badge r' + c.rate}>
    {c.rate === 0 ? <Flame size={14} fill="currentColor" /> : c.rate === 6 ? <TriangleAlert size={14} /> : <i />}
    {c.rate === 5 && c.badgeLabel ? c.badgeLabel : rates[c.rate]}
  </span>;
}

function Modal({
  close,
  children,
  type = ''
}) {
  const d = useRef(null);
  useEffect(() => {
    let el = d.current;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = old;
      el.close();
    };
  }, []);
  return <dialog ref={d} onCancel={e => {
    e.preventDefault();
    close();
  }} className={type} onClick={e => {
    if (e.target === d.current) close();
  }}>
    <div className="inset">
      <button className="circle close" aria-label="Close" onClick={close}>
        <X />
      </button>
      {children}
    </div>
  </dialog>;
}

function Picture({
  c,
  card = false,
  big = false
}) {
  return <div className={'photo' + (big ? ' big' : '')}>
    {c.live ? <SellerPhoto car={c} gallery={big} card={card} key={c.vin} /> : <Vehicle car={c} />}
  </div>;
}

function VehicleId({vin}) {
  const [copied, copy] = useState(false);
  return <div className="vin">
    VIN {vin}
    <button onClick={async () => {
      try {
        await navigator.clipboard.writeText(vin);
        copy(true);
      } catch {
        window.prompt('Copy VIN', vin);
      }
    }}>{copied ? <Check /> : <Copy />}{copied ? 'Copied' : 'Copy'}</button>
  </div>;
}

function Review({
  c,
  close,
  save,
  saved,
  choose,
  compared,
  open,
  updated
}) {
  const specs = [
    ['Condition', c.condition],
    ['Mileage', mileage(c)],
    ['Powertrain', c.fuel],
    ['Drivetrain', c.drive],
    ['Exterior', c.color],
    ['Interior', c.interior],
    ['Transmission', c.transmission],
    ['Listed MSRP', c.msrp ? money(c.msrp) : null],
    ['Certification', c.certification],
    ['Shipping', c.live && c.shipping == null ? 'Unconfirmed' : money(c.shipping)],
    ...(c.live ? [
      ['Availability', c.availability],
      ['Price status', c.priceStatus],
      ['History', c.historyStatus || 'Unverified'],
      ['Tracker', c.feed !== 'other' ? tracker(c) : null],
      ['Last checked', checked(c)],
      ['Est. source age', sourceAge(c)]
    ] : [])
  ];
  return <Modal close={close} type="review">
    <div className="reviewTop">
      <div className="reviewPic">
        <Picture c={c} big />
      </div>
      <section className="summary">
        <Badge c={c} />
        <h2>{name(c)}</h2>
        <p>{c.condition} · {c.fuel} · {mileage(c)}</p>
        <h2>{money(c.price)}</h2>
        {c.shipping > 0 && <p>+ {money(c.shipping)} for delivery or pickup</p>}
        {c.priceChange < 0 && <span className="gain">Price down {money(-c.priceChange)}</span>}
        <div className="place">
          <b>{c.seller}</b>
          <span>{[spot(c), distance(c)].filter(Boolean).join(' · ')}</span>
          {c.live && <span>{[c.availability, c.qualified && 'Qualified deal'].filter(Boolean).join(' · ')}</span>}
        </div>
        <div className="action">
          {c.live && <a className="primary" href={c.url} target="_blank" rel="noreferrer">View listing</a>}
          <button className={c.live ? 'square' + (saved ? ' liked' : '') : 'primary'} aria-label={saved ? 'Remove from saved' : 'Save vehicle'} onClick={() => save(c.vin)}>
            <Heart fill={saved ? 'currentColor' : 'none'} />
            {!c.live && (saved ? 'Saved' : 'Save vehicle')}
          </button>
          <button className={'square' + (compared ? ' chosen' : '')} aria-label="Compare vehicle" onClick={() => choose(c.vin)}>
            <Columns2 />
          </button>
        </div>
      </section>
    </div>
    <div className="reviewBody">
      {c.live && <VehicleId vin={c.vin} />}
      {c.live && c.notes && <p className={c.sourceDays > 7 || c.priceStatus === 'conditional' ? 'caution' : ''}>{c.notes}</p>}
      {c.condition !== 'New' && c.accidents == null && c.accidentReported == null && !c.risk && c.historyStatus !== 'clean' && <p className="caution">
        <TriangleAlert />
        {"Accident history is unconfirmed. Ask for the vehicle history report."}
      </p>}
      {c.risk && <p className="caution">
        <TriangleAlert />
        {c.risk}
        {". Review the vehicle history before considering this offer."}
      </p>}
      <section className="valuation">
        <div className="valuationHead">
          <h3>Local price comparison</h3>
          {c.median ? <b className={c.diff > 0 ? 'gain' : ''}>{delta(c)} · {Math.abs(100 * c.pct).toFixed(1)}%</b> : null}
        </div>
        {c.median ? <>
          <p>
            {money(c.median)}
            {" median across "}
            {c.peers.length}
            {" other "}
            {c.condition.toLowerCase()}
            {" listings with the same year, trim, powertrain and drivetrain"}
            {c.condition !== 'New' ? ' and within 15,000 odometer miles' : ''}
            {". Options, history and fees can differ."}
          </p>
          {c.stickerCheck && c.pct >= .08 && c.diff >= 3000 && <p className="caution">
            {c.msrp ? 'The asking price is at or above the listed MSRP of ' + money(c.msrp) + '.' : 'MSRP is missing.'}
            {" A new vehicle needs a documented discount from MSRP to qualify as a STEAL."}
          </p>}
          <Scenario car={c} />
          <details>
            <summary>
              {"View comparable cars "}
              <ChevronDown />
            </summary>
            <div className="peerlist">
              {[...c.peers].sort((a, b) => a.distance - b.distance).map(p => <button key={p.vin} onClick={() => open(p)}>
                <span>{p.seller} · {mileage(p)}</span>
                <b>{money(cost(p))}</b>
                <ChevronRight />
              </button>)}
            </div>
          </details>
        </> : <p>
          {c.risk ? 'History flags make this an unreliable price comparison.' : c.live ? 'A local rating requires verified prices, availability and history for this vehicle and at least four comparable vehicles from two sellers.' : c.pickupOnly ? 'Off-site vehicles for local pickup are outside the local benchmark.' : 'We need at least four comparable vehicles from two sellers and matching vehicle details to assign a price badge.'}
        </p>}
      </section>
      {!!c.opportunities?.length && <section className="valuation">
        <h3>Hidden deal opportunities</h3>
        <p>{c.live ? 'Confirm the terms and final price with the seller.' : 'Sample evidence, not an added discount. Check actual purchase price and history separately.'}</p>
        {c.opportunities.map(x => <div className="opp-detail" key={x.id}>
          <span className={'opp-tag ' + (x.risk ? 'opp-risk' : '')}>{x.label}</span>
          <p>{x.detail}</p>
        </div>)}
      </section>}
      <PriceTrail c={c} updated={c.live ? c.checkedAt : updated} />
      <CostLab list={[c]} />
      <h3>
        {"Equipment "}
        {c.audio && <span className="audio">
          <AudioLines />
          {c.audio}
        </span>}
      </h3>
      <AudioProof c={c} />
      <div className="tags">
        {(c.features || []).map(f => <span key={f}>{f}</span>)}
      </div>
      <h3>Vehicle details</h3>
      {!c.live && <VehicleId vin={c.vin} />}
      <dl>
        {specs.filter(([k, v]) => v != null && v !== '').map(([k, v]) => <div key={k}>
          <dt>{k}</dt>
          <dd>{String(v)}</dd>
        </div>)}
      </dl>
      <h3>{c.live ? 'Source for this VIN' : 'Sample offers for this VIN'}</h3>
      <div className="offers">
        {c.live ? <a href={c.url} target="_blank" rel="noreferrer">
          <Store /><span>{c.seller}</span><strong>{money(c.price)}</strong><ExternalLink />
        </a> : c.links.map(x => <div className="rule" key={x.label}>
          <Store />
          <span>
            {x.label === 'Dealer' ? c.seller : x.label}
          </span>
          <b>{money(x.price)}</b>
        </div>)}
      </div>
      <p>{c.live ? 'Confirm price, availability, equipment and any delivery charges with the seller.' : 'All prices, sellers, equipment records and vehicle IDs are fictional. The illustrations show body style and paint only.'}</p>
    </div>
  </Modal>;
}

function Comparison({
  list,
  choose,
  open
}) {
  const lines = [
    ['Asking price', x => money(x.price)],
    ['Deal rating', x => <Badge c={x} />],
    ['Compared with median', x => delta(x)],
    ['Condition', x => x.condition],
    ['Mileage', mileage],
    ['Powertrain', x => x.fuel],
    ['Drivetrain', x => x.drive],
    ['Premium audio', x => x.audio || 'Unconfirmed'],
    ['Exterior', x => x.color],
    ['Interior', x => x.interior], ...cats.map(([k]) => [k, c => opt(c, k) ? 'Listed' : 'Unconfirmed']), ['History flags', x => x.risk || 'See seller report'],
    ['Distance', x => distance(x) || 'Unconfirmed'],
    ['Seller', c => c.seller],
    ['Location', spot],
    ['VIN', c => c.vin],
    ...(list.some(c => c.live) ? [
      ['Availability', c => c.availability],
      ['Price status', c => c.priceStatus],
      ['Tracker', c => c.feed !== 'other' ? tracker(c) : null],
      ['Opportunities', c => c.opportunities?.map(x => x.label).join(', ') || '—'],
      ['Audio evidence', c => c.audioEvidence || 'Unconfirmed'],
      ['Last checked', checked],
      ['Est. source age', sourceAge],
      ['Listing notes', c => c.notes],
      ['Source', c => <a className="link" href={c.url} target="_blank" rel="noreferrer">View original listing</a>]
    ] : [])
  ];
  return <div className="tableWrap">
    <table>
      <thead>
        <tr>
          <th>Compare</th>
          {list.map(c => <th key={c.vin}>
            <button className="link" onClick={() => choose(c.vin)}>Remove</button>
            <Picture c={c} />
            <button onClick={() => open(c)}>{name(c)}</button>
          </th>)}
        </tr>
      </thead>
      <tbody>
        {lines.map(([label, fn]) => <tr key={label}>
          <th>{label}</th>
          {list.map(c => <td key={c.vin}>{fn(c) ?? '—'}</td>)}
        </tr>)}
      </tbody>
    </table>
  </div>;
}

export { Review, Comparison, Badge, Picture, mileage, delta, Modal };

