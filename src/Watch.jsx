import {proof} from './search.js'
import { useState } from 'react';
import { BookmarkPlus, ChevronRight, TrendingDown, History, Pencil, BadgeCheck, AudioLines, ArrowRight, Car, ShieldCheck, TriangleAlert } from 'lucide-react';
import { money, name, count, spot } from './market.js';
import Vehicle from './Vehicle';
import SellerPhoto from './SellerPhoto';
import './watch.css';
const dt = t => new Date(t).toLocaleString('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'America/New_York'
});

export const examples = [{
  id: 'jbl',
  label: 'RAV4 plug-in with JBL',
  filters: {
    models: ['RAV4'],
    audio: ['JBL'],
    power: ['Plug-in hybrid']
  }
}, {
  id: 'ml',
  label: 'Lexus plug-in with Mark Levinson',
  filters: {
    models: ['NX', 'RX'],
    audio: ['Mark Levinson'],
    power: ['Plug-in hybrid']
  }
}];

export function AudioProof({
  c
}) {
  if (!c.audio) return <p>Premium audio is unconfirmed. {c.live && c.audioEvidence ? c.audioEvidence + ' ' : ''}Ask for the original window sticker or build sheet.</p>;
  const verified = proof(c);
  return <div className={'audProof' + (verified ? ' certified' : '')}>
    <div>
      {verified ? <BadgeCheck /> : <AudioLines />}
      <b>
        {verified ? c.live ? 'Window sticker' : 'Window sticker · sample' : 'Listing only'}
      </b>
    </div>
    <div>
      {c.live && c.audioEvidence ? c.audioEvidence : verified ? 'The factory build sheet lists ' + c.audio + '.' : 'The seller lists ' + c.audio + '. Ask for a build sheet to verify it.'}
    </div>
  </div>;
}

export function PriceTrail({
  c,
  updated
}) {
  const h = c.priceHistory?.length ? c.priceHistory : [[c.firstSeen || updated, c.price, c.source]];
  const vals = h.map(i => i[1]),
    lo = Math.min(...vals),
    hi = Math.max(...vals),
    start = Date.parse(h[0][0]),
    end = Date.parse(updated);
  const spread = Math.max(...c.links.map(x => x.price)) - Math.min(...c.links.map(x => x.price));
  const point = (t, v) => [10 + (Date.parse(t) - start) / Math.max(end - start, 1) * 440, 69 - (v - lo) / Math.max(hi - lo, 1) * 52];
  const pts = h.map(([t, v]) => point(t, v));
  const line = pts.map(([x, y], i) => i ? 'H' + x + 'V' + y : 'M' + x + ',' + y).join(' ') + ' H450';
  return <div className="tracker">
    <div className="tickHead">
      <span>
        <History />
        {"Price history"}
      </span>
      <small>Tracking since {dt(c.firstSeen || updated)}</small>
    </div>
    {h.length > 1 ? <>
      <div className="priceMove">
        <strong>{money(h[0][1])} → {money(c.price)}</strong>
        {" "}
        <span>
          {money(Math.abs(c.price - h[0][1]))}
          {" "}
          {c.price < h[0][1] ? 'lower' : c.price > h[0][1] ? 'higher' : 'net change'}
        </span>
      </div>
      <svg viewBox="0 0 460 84" className="trail" aria-label="Asking price history">
        <path d={line + ' L450,83 L10,83 Z'} fill="#edf3ff" />
        <path d={line} fill="none" stroke="#2358dd" strokeWidth="2.6" />
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="#2358dd">
          <title>{dt(h[i][0]) + ' · ' + money(h[i][1])}</title>
        </circle>)}
      </svg>
      <details>
        <summary>See observations</summary>
        {[...h].reverse().map(([t, v, s]) => <div key={t} className="rule">
          <span>{dt(t)} · {s}</span>
          <b>{money(v)}</b>
        </div>)}
      </details>
    </> : <div>First observed at {money(c.price)} on {dt(h[0][0])} for this source. No price change recorded yet.</div>}
    {spread > 0 && <div className="difference">
      <TriangleAlert />
      {" "}
      <span>
        {"Offers for this VIN vary by "}
        <b>{money(spread)}</b>
        {". Check the prices and fees in the offer breakdown below."}
      </span>
    </div>}
  </div>;
}

export function WatchEditor({
  live,
  item,
  cancel,
  save,
  remove
}) {
  const [label, setLabel] = useState(item.label),
    [target, setTarget] = useState(item.target || ''),
    [ask, setAsk] = useState(false);
  return <form className="pad watchEdit" onSubmit={e => {
    e.preventDefault();
    if (label.trim()) save({
      ...item,
      label: label.trim(),
      target: target ? Number(target) : null
    });
  }}>
    <h2>
      {item.id ? 'Edit watch' : 'Watch this search'}
    </h2>
    <p>{live ? 'Your filters apply to each inventory update.' : 'This demo applies your filters to a fixed sample.'} Watches and targets stay in this browser.</p>
    <label>
      {"Search name"}
      <input autoFocus maxLength={64} required value={label} onChange={e => setLabel(e.target.value)} />
    </label>
    <label>
      {"Target asking price · optional"}
      <input min="1" max="999999" type="number" inputMode="numeric" value={target} placeholder="Any price" onChange={e => setTarget(e.target.value)} />
    </label>
    <p>Watch highlights vehicles at or below your target. It doesn’t message sellers or send alerts.</p>
    <div className="editActions">
      {item.id && <button type="button" onClick={() => ask ? remove() : setAsk(true)} className="deleteWatch">{ask ? 'Confirm removal' : 'Remove'}</button>}
      <button type="button" onClick={cancel}>Cancel</button>
      <button type="submit" disabled={!label.trim()} className="primary">Save watch</button>
    </div>
  </form>;
}

export function WatchHome({
  live,
  watches,
  edit,
  show,
  open,
  changes,
  activity,
  updated,
  saved,
  missing,
  source,
  read,
  seen
}) {
  const latest = activity?.previousUpdated;
  return <div className="watchHome">
    <div className="watchNumbers">
      {[[Car, 'Just added', changes.added, 'arrivals'], [TrendingDown, 'Price drops', changes.drops, 'drops'], [BadgeCheck, 'Sticker verified', changes.proved, 'proof'], [ShieldCheck, 'Steals', changes.steals, 'steals']].map(([Icon, l, d, key]) => <button key={key} onClick={() => show(key)} disabled={!d.length}>
        <Icon />
        <span>
          <small>{l}</small>
          <strong>{count(d.length)}</strong>
        </span>
        {!!d.length && <ChevronRight />}
      </button>)}
    </div>
    <div className="activityNote">
      <span>
        {seen === 'current' ? 'You’ve seen the latest changes.' : seen ? 'Additions and price cuts since ' + seen + '.' : latest ? 'Additions and price cuts since the previous scan.' : 'First scan recorded. Future changes will appear here.'}
        {live ? ' Sticker and steal counts reflect the latest listings.' : ' Sticker and steal counts show all current local matches.'}
      </span>
      {changes.drops.length + changes.added.length > 0 && <button onClick={read} className="link">Mark seen</button>}
    </div>
    <section className="watchDeck">
      <div className="watchTitle">
        <h2>Watched searches</h2>
        <button className="link" onClick={() => show('new')}>
          <BookmarkPlus />
          {"Create from filters"}
        </button>
      </div>
      <div className="watchCards">
        {watches.map(w => {
          const list = w.list,
            under = w.target ? list.filter(c => c.price <= w.target) : [],
            best = list.find(c => !c.risk) || list[0];
          return <div className="watchTile" key={w.id}>
          <div className="watchTileHead">
            <b>{w.label}</b>
            <button aria-label={'Edit ' + w.label} onClick={() => edit(w)}>
              <Pencil />
            </button>
          </div>
          <div className="watchData">
            <button className="watchCount" onClick={() => show('watch', w)}>
              {count(list.length)}
              {live && w.filters.tracker === 'leads' ? (list.length === 1 ? ' lead ' : ' leads ') : ' matches '}
              <ChevronRight />
            </button>
            {w.target ? <button className="atTarget" onClick={() => show('target', w)}>{under.length} at or below {money(w.target)}</button> : <button className="link" onClick={() => edit(w)}>Set target price</button>}
          </div>
          {best && <button className="watchPick" onClick={() => open(best)}>
            {" "}
            <div className="watchArt">
              {best.live ? <SellerPhoto car={best} thumbnail key={best.vin} /> : <Vehicle car={best} />}
            </div>
            <span>
              <small>
                {best.risk ? 'Check history' : best.live && best.badgeLabel ? best.badgeLabel : best === list[0] ? 'Lowest ask' : 'Lowest without flags'}
                {" · "}
                {best.condition}
              </small>
              <b>{name(best)}</b>
              <small>{[spot(best), best.live ? best.distanceText : best.distance.toFixed(1) + ' mi'].filter(Boolean).join(' · ')}</small>
            </span>
            <strong>{money(best.price)}</strong>
            <ChevronRight />
          </button>}
          {best && list[0] !== best && <button className="warningLink" onClick={() => open(list[0])}>
            <TriangleAlert />
            {money(list[0].price)}
            {" · "}
            {list[0].risk}
            <ChevronRight />
          </button>}
          <div className="watchStats">
            <span>{list.filter(x => x.added).length} added</span>
            <span>{list.filter(x => x.dropped).length} price cuts</span>
            <span>{list.filter(x => x.rate <= 1).length} good or better</span>
          </div>
        </div>;
        })}
        {!watches.length && <p>No watches yet. Filter the inventory and choose Watch search.</p>}
      </div>
    </section>
    <section className="watchDeck">
      <div className="watchTitle">
        <h2>Saved vehicles</h2>
        {!!saved.length && <button className="link" onClick={() => show('saved')}>
          {"View all "}
          <ArrowRight />
        </button>}
      </div>
      {saved.length ? saved.slice(0, 5).map(c => <button className="watchRow" key={c.vin} onClick={() => open(c)}>
        <span>
          <b>{name(c)}</b>
          <small>{c.seller} · {c.vin.slice(-6)}</small>
        </span>
        <span>
          {c.dropped ? 'Down ' + money(-c.priceChange) : c.risk || 'Listed'}
        </span>
        <b>{money(c.price)}</b>
        <ChevronRight />
      </button>) : <p>Use the heart on any listing to follow its price here.</p>}
      {!!missing.length && <details className="missingSaved">
        <summary>{missing.length} previously saved vehicles missing from the latest scan</summary>
        {missing.map(v => <div key={v}>{v}</div>)}
        <p>A missing listing can mean a sale or a gap in source coverage.</p>
      </details>}
    </section>
    <section className="watchDeck pulseFoot">
      <div>
        <h3>Inventory coverage</h3>
        <p>
          {live ? 'Watches follow matching VINs in the published dealer and tracker listings. Verify availability with the seller.' : latest ? count(activity.continuing) + ' carried over, ' + count(activity.added) + ' added, ' + count(activity.removed) + ' absent and ' + count(activity.dropped) + ' price drops in the latest local scan.' : 'Updates compare the same VIN, seller, source and condition. A change of website alone never counts as a price cut.'}
        </p>
      </div>
      <button className="guide" onClick={source}>
        {"View sources "}
        <ChevronRight />
      </button>
    </section>
  </div>;
}

