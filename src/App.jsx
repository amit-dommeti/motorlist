import {categories, labels} from './opportunities.js'
import MatchFinder from './MatchFinder'
import {Compass, RefreshCw} from 'lucide-react'
import {listingUrl} from './fees.js'
import {defaults, sorts, colors, known, cats, opt, prepare, rank, arrange, search, proof} from './search.js'
import { Review, Comparison, Badge, Picture, mileage, delta, Modal } from './Details';
import {useInventory} from './useInventory.js'
import {trackerSearches} from './catalog.js'
import {feedLabels} from './live-feed.js'
import { useState, useEffect, useMemo, useRef } from 'react';
import CostLab from './CostLab';
import { WatchHome, WatchEditor, examples } from './Watch';
import { Activity, BookmarkPlus, TrendingDown, BadgeCheck, Search, MapPin, SlidersHorizontal, Heart, Columns2, LayoutGrid, List, ArrowUpDown, ChevronDown, Info, Flame, PlugZap, AudioLines, X, Check, Car, CarFront, Download, Music2, GitCompareArrows } from 'lucide-react';
import { money, count, name, spot, rates } from './market.js';
const models = {
  NX: 'Lexus NX',
  RX: 'Lexus RX',
  RAV4: 'Toyota RAV4'
};
const stamp = d => new Date(d).toLocaleString('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit'
}) + ' ET';
const txt = c => c.drive || 'Drive unlisted';
const heartTxt = yes => yes ? 'Remove from saved' : 'Save vehicle';
const check = (all, key) => all.includes(key) ? all.filter(i => i !== key) : [...all, key];
const storage = (prefix, key, def) => {
  try {
    return JSON.parse(localStorage.getItem(prefix + key) || 'null') ?? def;
  } catch {
    return def;
  }
};
const write = (prefix, key, v) => {
  try {
    localStorage.setItem(prefix + key, JSON.stringify(v));
  } catch {}
};

function Seg({
  active,
  onClick,
  children,
  title
}) {
  return <button title={title} aria-label={title} className={active ? 'active' : ''} aria-pressed={active} onClick={onClick}>{children}</button>;
}

function Choice({
  v,
  on,
  list,
  label,
  initial
}) {
  return <div className="select">
    <select aria-label={label} value={v} onChange={e => on(e.target.value)}>
      {initial && <option value="">{initial}</option>}
      {list.map(val => <option key={val[0]} value={val[0]}>{val[1]}</option>)}
    </select>
    <ChevronDown size={16} />
  </div>;
}

function Checks({
  items,
  selected,
  change
}) {
  return <div className="checks">
    {items.map(([id, label, qty]) => <label key={id}>
      <input type="checkbox" checked={selected.includes(id)} onChange={() => change(check(selected, id))} />
      <span>{label}</span>
      {qty != null && <small>{count(qty)}</small>}
    </label>)}
  </div>;
}

function FilterGroup({
  label,
  children,
  expanded = true
}) {
  return <details open={expanded} className="group">
    <summary>
      {label}
      <ChevronDown size={17} />
    </summary>
    {children}
  </details>;
}

function Guide({
  live, close
}) {
  return <Modal type="smallDialog" close={close}>
    <div className="pad">
      <h2>How we rate prices</h2>
      <p>Each listing is compared with the median asking price of other vehicles in the 150-mile area, independent of your filters. The comparison matches model year, trim, powertrain, drivetrain and condition. Used and certified vehicles must also be within 15,000 miles of the odometer reading. We compare factory-certified vehicles separately from third-party programs. Unclear certification means limited data.</p>
      {['At least 8% and $3,000 below the median. A new vehicle must also be below a documented MSRP.', 'At least 3% below the median, short of a steal', 'Within 3% of the median', '3% to under 8% above the median', 'At least 8% above the median', 'Fewer than four matching VINs across two sellers, missing key data or pickup only', 'A reported accident, title issue, open recall or other history concern'].map((t, i) => <div key={i} className="rule">
        <Badge c={{
          rate: i
        }} />
        <span>{t}</span>
      </div>)}
      {live && <p>Local ratings also require matching audio, verified pricing, a clean history and an in-stock listing checked within two days. Tracker leads and conditional offers still need confirmation. Older sources are over a week old.</p>}
      <p>We exclude history warnings and pickup-only cars from the benchmark. Prices include known shipping charges for comparison. Fees, taxes, incentives, options and unreported damage may change the value. A price badge cannot establish condition or a guaranteed purchase price.</p>
    </div>
  </Modal>;
}

function csvExport(data, live) {
  const cols = ['year', 'model', 'trim', 'condition', 'fuel', 'drive', 'price', 'miles', 'shipping', 'audio', 'seller', 'city', 'state', 'distance', 'pickupOnly', 'rating', 'median', 'certification', 'risk', 'firstSeen', 'priceChange', 'changedAt', 'opportunities', 'vin'];
  if (live) cols.push('url','availability','checkedAt','sourceDays','priceStatus','trackerStatus','audioEvidence','notes');
  const cell = v => '"' + String(v ?? '').replace(/^([@+=-])/, "'$1").replaceAll('"', '""') + '"';
  const txt = [cols.join(','), ...data.map(c => cols.map(k => cell(k === 'rating' ? rates[c.rate] : k === 'opportunities' ? c.opportunities?.map(x=>x.label).join('; ') : c[k])).join(','))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], {
    type: 'text/csv'
  }));
  a.download = live ? 'Motorlist.csv' : 'Motorlist-Demo.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

export default function App({live = true}) {
  const {inventory, updated, activity, busy, issue, fallback, refresh, snapshots} = useInventory(live)
  const prefix = live ? 'motorlist-live-' : 'motorlist-demo'
  const read = (key, def) => storage(prefix, key, def)
  const persist = (key, value) => write(prefix, key, value)
  const defaultWatches = live ? trackerSearches : examples
  const [f, setF] = useState(defaults),
    [sort, setSort] = useState(sorts[0]),
    [view, setView] = useState('Grid'),
    [tab, setTab] = useState('Inventory'),
    [saved, setSaved] = useState(() => read('saved', [])),
    [comp, setComp] = useState(() => read('compare', [])),
    [panel, setPanel] = useState(''),
    [selected, setSel] = useState(''),
    [limit, setLimit] = useState(24),
    [toast, tell] = useState('');
  const timer = useRef(null);
  const [watches, setWatches] = useState(() => read('watches', defaultWatches)),
    [editing, edit] = useState(null),
    [seen, mark] = useState(() => read('baseline', live ? null : activity.previousUpdated));
  useEffect(() => {
    if (live && !busy && !seen && updated) {
      mark(updated)
      persist('baseline', updated)
    }
  }, [live, busy, updated, seen])
  const [refreshNotice, setRefreshNotice] = useState(false)
  useEffect(() => {
    if (!busy && refreshNotice) {
      msg(issue || (fallback ? 'Showing the latest available snapshot.' : 'Inventory refreshed.'))
      setRefreshNotice(false)
    }
  }, [busy, refreshNotice, issue, fallback])
  function changeWatches(items) {
    setWatches(items);
    persist('watches', items);
    edit(null);
  }
  function makeWatch() {
    const label = [...f.models, ...f.power, ...f.audio, f.trim, f.q, f.max && 'Up to ' + money(+f.max)].filter(Boolean).join(' · ');
    edit({
      filters: {
        ...f,
        arrivals: false,
        drops: false
      },
      label: label.slice(0, 64) || 'My Atlanta search'
    });
  }
  const msg = v => {
    tell(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(''), 3100);
  };
  useEffect(() => {
    const u = new URLSearchParams(location.search);
    if (u.get('fuel') === 'phev' || u.get('audio') || u.get('deal') === 'steal') setF({
      ...defaults,
      power: u.get('fuel') === 'phev' ? ['Plug-in hybrid'] : [],
      audio: u.get('audio') === 'jbl' ? ['JBL'] : u.get('audio') === 'ml' ? ['Mark Levinson'] : [],
      rating: u.get('deal') === 'steal' ? [0] : []
    });
    if (u.get('tab') === 'watch') setTab('Watch');
    else if (u.get('match') === '1') setPanel('match');
    if (live && (u.get('area') === 'all' || labels[u.get('opportunity')])) setF(f => ({...f, online:true}))
    if (live && ['matches','leads'].includes(u.get('tracker'))) setF(f => ({...f, tracker:u.get('tracker'), online:true}))
    if (labels[u.get('opportunity')]) setF(f => ({...f, opportunities: [u.get('opportunity')]}));
    if (u.get('proof') === 'sticker') setF(f => ({
      ...f,
      proof: true
    }));
    const onHash = () => setSel(location.hash.slice(1));
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const data = useMemo(() => inventory.map(c => {
    const since = Date.parse(seen || activity?.previousUpdated || updated);
    return {
      ...c,
      rank: rank(c),
      added: Date.parse(c.firstSeen) > since,
      dropped: c.priceChange < 0 && Date.parse(c.changedAt) > since
    };
  }), [inventory, seen, activity, updated]);
  const byVin = useMemo(() => new Map(data.map(c => [c.vin, c])), [data]);
  const save = id => {
    const v = check(saved, id);
    setSaved(v);
    persist('saved', v);
    msg(v.includes(id) ? 'Vehicle saved on this device.' : 'Removed from saved vehicles.');
  };
  const choose = id => {
    if (!comp.includes(id) && comp.filter(x => byVin.has(x)).length >= 4) {
      msg('Compare up to four cars. Remove a car to add another.');
      return;
    }
    const v = check(comp.filter(x => byVin.has(x)), id);
    setComp(v);
    persist('compare', v);
  };
  const open = c => {
    const vin = c?.vin || ''
    history.replaceState(null, '', listingUrl(location.href, vin))
    setSel(vin)
  }
  const toggleFinder = visible => {
    const url = new URL(location.href)
    if (visible) url.searchParams.set('match', '1')
    else url.searchParams.delete('match')
    history.replaceState(null, '', url.pathname + url.search + url.hash)
    setPanel(visible ? 'match' : '')
  }
  const field = (key, val) => {
    setF(i => ({
      ...i,
      ...(live && key === 'radius' ? {online:false} : {}),
      [key]: val
    }));
    setLimit(24);
  };
  const reset = () => {
    setF(defaults);
    setLimit(24);
  };
  const tabTo = t => {
    setTab(t);
    reset();
    const query = new URLSearchParams()
    if (!live) query.set('demo','1')
    if (t === 'Watch') query.set('tab','watch')
    history.replaceState(null, '', location.pathname + (query.size ? '?' + query : ''));
    setView('Grid');
    window.scrollTo({
      top: 0,
      behavior: 'instant'
    });
  };
  const cmp = comp.map(x => byVin.get(x)).filter(Boolean);
  const activeSaved = saved.map(id => byVin.get(id)).filter(Boolean);
  const valid = live ? search(data, {online:f.online, radius:f.radius}, tab === 'Saved' ? saved : null)
    : data.filter(c => !c.pickupOnly || f.online || tab !== 'Inventory');
  const base = tab === 'Saved' ? valid.filter(c => saved.includes(c.vin)) : valid;
  const matches = (filters, savedOnly = false) =>
    search(data, filters, savedOnly ? saved : null)
  const cars = useMemo(() => arrange(matches(f, tab === 'Saved'), sort), [data, f, tab, saved, sort]);
  const moreAway = live && tab === 'Inventory' && !f.online
    ? matches({...f, online:true}).length - cars.length : 0
  const changes = useMemo(() => {
    const local = live ? data : data.filter(c => !c.pickupOnly);
    return {
      added: local.filter(c => c.added),
      drops: local.filter(c => c.dropped),
      proved: local.filter(proof),
      steals: local.filter(c => c.rate === 0)
    };
  }, [data]);
  const tracked = useMemo(() => watches.map(w => ({
    ...w,
    list: matches({
      ...defaults,
      ...w.filters
    }).sort((a, b) => a.price - b.price)
  })), [data, watches]);
  function show(key, w) {
    if (key === 'saved') return tabTo('Saved');
    tabTo('Inventory');
    if (key === 'new') {
      msg('Choose your filters, then use the bookmark in the search bar.');
      return;
    }
    const filters = {
      ...defaults,
      online:live,
      ...w?.filters
    };
    if (key === 'target') filters.max = String(Math.min(+filters.max || Infinity, +w.target));
    if (key === 'steals') filters.rating = [0];
    if (['drops', 'proof', 'arrivals'].includes(key)) filters[key] = true;
    setF(filters);
    setSort(key === 'drops' ? 'Largest price drop' : key === 'target' || key === 'watch' ? 'Lowest price' : 'Recommended');
  }
  const filters = Object.entries(f).filter(([k, v]) => Array.isArray(v) ? v.length : v !== defaults[k]);
  const checkGroup = (k, v) => <Checks items={v} selected={f[k]} change={sel => field(k, sel)} />;
  const select = (k, list, initial, label) => <Choice v={f[k]} label={label || initial} on={v => field(k, v)} initial={initial} list={list} />;
  const quick = (group, key, label, icon) => <Seg active={f[group].includes(key)} onClick={() => field(group, check(f[group], key))}>{icon}{label}</Seg>;
  const counts = (arr, k) => arr.map(([id, l]) => [id, l, base.filter(c => c[k] === id).length]);
  const sidebar = <aside>
    <header>
      <h3>
        <SlidersHorizontal />
        {" Filters"}
      </h3>
      <button className="link" onClick={reset}>Reset all</button>
    </header>
    <FilterGroup label="Model">
      {checkGroup('models', counts(Object.entries(models), 'model'))}
    </FilterGroup>
    <FilterGroup label="Price">
      <div className="money">
        <label>
          {"$"}
          <input type="number" min={0} placeholder="Min" value={f.min} aria-label="Minimum price" onChange={e => field('min', e.target.value)} />
        </label>
        <span>–</span>
        <label>
          {"$"}
          <input type="number" placeholder="Max" min={0} aria-label="Maximum price" value={f.max} onChange={e => field('max', e.target.value)} />
        </label>
      </div>
      <div className="rangebox">
        <input type="range" step="500" min="15000" max="100000" aria-label="Maximum price slider" value={f.max || 100000} style={{
          '--pos': Math.min(100, Math.max(0, ((f.max || 100000) - 15000) * 100 / 85000)) + '%'
        }} onChange={e => field('max', e.target.value === '100000' ? '' : e.target.value)} />
      </div>
    </FilterGroup>
    <FilterGroup label="Condition">
      {checkGroup('status', counts([['New', 'New'], ['Used', 'Used'], ['CPO', 'Certified pre-owned']], 'condition'))}
    </FilterGroup>
    <FilterGroup label="Distance">
      {select('radius', [10, 25, 50, 75, 100, 125, 150].map(i => [String(i), 'Within ' + i + ' miles']), null, 'Radius')}
      <label className="tick">
        <input type="checkbox" checked={f.online} onChange={() => field('online', !f.online)} />
        {live ? 'Include out-of-area listings' : 'Include out-of-area cars for Atlanta pickup'}
      </label>
    </FilterGroup>
    <FilterGroup label="Mileage">
      {select('odometer', [1000, 5000, 10000, 15000, 20000, 30000, 40000, 50000, 75000, 100000].map(i => [String(i), 'Up to ' + count(i) + ' mi']), 'Any mileage')}
    </FilterGroup>
    <FilterGroup label="Year">
      {checkGroup('years', counts(known(base.map(x => x.year)).reverse().map(x => [x, x]), 'year'))}
    </FilterGroup>
    <FilterGroup label="Trim">
      {select('trim', known(base.filter(x => !f.models.length || f.models.includes(x.model)).map(x => x.trim)).map(t => [t, t]), 'All trims')}
    </FilterGroup>
    <FilterGroup label="Powertrain">
      {checkGroup('power', counts(['Gas', 'Hybrid', 'Plug-in hybrid'].map(x => [x, x]), 'fuel'))}
    </FilterGroup>
    <FilterGroup label="Deal rating">
      {checkGroup('rating', counts(rates.map((l, i) => [i, l]), 'rate'))}
      <button className="link ratingInfo" onClick={() => setPanel('guide')}>How ratings work</button>
    </FilterGroup>
    <FilterGroup label="Hidden deal opportunities" expanded={false}>
      {checkGroup('opportunities', categories.map(([id,label])=>[id,label,base.filter(c=>c.opportunities?.some(x=>x.id===id)).length]))}
      <button className="link ratingInfo" onClick={()=>setPanel('opportunity')}>How to use these signals</button>
    </FilterGroup>
    <FilterGroup label="Drivetrain">
      {checkGroup('drive', [['AWD', 'All-wheel drive'], ['FWD', 'Front-wheel drive']])}
    </FilterGroup>
    <FilterGroup label="Features" expanded={false}>
      {checkGroup('features', cats.map(([x]) => [x, x]))}
    </FilterGroup>
    <FilterGroup label="Exterior color" expanded={false}>
      {checkGroup('paint', Object.keys(colors).concat('Other').map(c => [c, c]))}
    </FilterGroup>
    <FilterGroup label="Seller & source">
      {select('seller', known(base.map(x => x.seller)).map(n => [n, n]), 'All sellers')}
      {checkGroup('sources', known(base.flatMap(x => x.sources)).map(x => [x, x === 'Dealer' ? 'Dealer website' : x]))}
    </FilterGroup>
    <FilterGroup label="Tracking">
      {live && <>
        <Choice label="Tracker results" v={f.tracker} on={tracker => setF(current => ({...current, tracker, online:tracker ? true : current.online}))}
          initial="All listings" list={[['leads','Tracker leads'],['matches','Qualified deals']]} />
        <Choice label="Inventory feed" v={f.feed} initial="All feeds" list={Object.entries(feedLabels)}
          on={feed => setF(current=>({...current,feed,online:feed ? true : current.online}))} />
        <label className="tick">
          <input type="checkbox" checked={f.recent} onChange={() => field('recent', !f.recent)} />
          Checked within 7 days
        </label>
      </>}
      <label className="tick">
        <input type="checkbox" checked={f.proof} onChange={() => field('proof', !f.proof)} />
        {"Sticker-verified audio"}
      </label>
      <label className="tick">
        <input type="checkbox" checked={f.arrivals} onChange={() => field('arrivals', !f.arrivals)} />
        {"Just added"}
      </label>
      <label className="tick">
        <input type="checkbox" checked={f.drops} onChange={() => field('drops', !f.drops)} />
        {"Price drops"}
      </label>
    </FilterGroup>
    <FilterGroup label="Other filters">
      {live && <>
        <label className="tick">
          <input type="checkbox" checked={f.photo} onChange={() => field('photo', !f.photo)} />
          Seller photos available
        </label>
        <Choice label="Seller state" v={f.region} initial="All states" list={known(data.map(c=>c.state)).map(x=>[x,x])}
          on={region => setF(current => ({...current, region, online: region ? true : current.online}))} />
      </>}
      <label className="tick">
        <input type="checkbox" checked={f.safe} onChange={() => field('safe', !f.safe)} />
        {"Hide history warnings"}
      </label>
    </FilterGroup>
  </aside>;
  const modes = [['Grid', LayoutGrid], ['List', List]];
  const countFilter = filters.reduce((n, [, x]) => n + (Array.isArray(x) ? x.length : 1), 0);
  function card(c) {
    const heart = saved.includes(c.vin),
      picked = comp.includes(c.vin);
    return <article key={c.vin} className={'card' + (picked ? ' picked' : '')} onClick={() => open(c)}>
    <div className="media">
      <Picture c={c} card />
      <Badge c={c} />
      <button aria-label={heartTxt(heart)} className={'circle heart' + (heart ? ' liked' : '')} onClick={e => {
          e.stopPropagation();
          save(c.vin);
        }}>
        <Heart fill={heart ? 'currentColor' : 'none'} />
      </button>
    </div>
    <div className="carText">
      <div className="eyebrow">
        <span>
          {c.condition === 'CPO' ? 'Certified' : c.condition}
        </span>
        <i />
        {mileage(c)}
        {c.audio && <span className="hasAudio" title="Premium audio listed">
          {proof(c) ? <BadgeCheck /> : <AudioLines />}
          {c.audio}
        </span>}
      </div>
      <h3>
        <button onClick={e => {
            e.stopPropagation();
            open(c);
          }}>{name(c)}</button>
      </h3>
      <div className="basic">
        {c.fuel}
        <i />
        {txt(c)}
        {c.color && <>
          <i />
          <span>{c.color}</span>
        </>}
      </div>
      {!live && !!c.opportunities?.length && <div className="opp-tags">{c.opportunities.slice(0,3).map(x=><span key={x.id} className={x.risk?'opp-risk':''} title={x.detail}>{x.label}</span>)}{c.opportunities.length>3 && <span>+{c.opportunities.length-3}</span>}</div>}
      <div className="price">
        <strong>{money(c.price)}</strong>
        {c.rate === 6 ? <span className="flag">{c.risk}</span> : c.median ? <span className={c.rate <= 1 ? 'gain' : c.rate >= 3 ? 'loss' : ''}>{delta(c)}</span> : c.shipping > 0 ? <span>+ {money(c.shipping)} shipping</span> : c.priceChange < 0 ? <span className="gain">Down {money(-c.priceChange)}</span> : live && c.opportunities.length ? <span className={c.opportunities[0].risk ? 'flag' : 'gain'} title={c.opportunities.map(o=>o.label).join(', ')}>{c.opportunities[0].label}{c.opportunities.length > 1 ? ' +' + (c.opportunities.length - 1) : ''}</span> : null}
      </div>
      {(c.dropped || c.added) && <span className="changeMark">
        {c.dropped ? <>
          <TrendingDown />
          {"Down "}
          {money(-c.priceChange)}
        </> : 'Just added'}
      </span>}
      <footer>
        <div>
          <b title={c.seller}>{c.seller}</b>
          <span>
            <MapPin />
            {spot(c)}
            {live ? (c.distanceText && <><i />{c.distanceText}</>) : <><i />{c.distance.toFixed(1)} mi</>}
          </span>
        </div>
        <button className={'compare' + (picked ? ' chosen' : '')} aria-label={picked ? 'Remove from comparison' : 'Add to comparison'} aria-pressed={picked} title={picked ? 'Remove from comparison' : 'Add to comparison'} onClick={e => {
            e.stopPropagation();
            choose(c.vin);
          }}>
          {picked ? <Check /> : <GitCompareArrows />}
        </button>
      </footer>
    </div>
  </article>;
  }
  const pageTitle = tab === 'Inventory' ? 'Vehicle inventory' : tab === 'Saved' ? 'Saved vehicles' : tab === 'Watch' ? 'Market watch' : 'Compare vehicles';
  return <>
    <header className="nav">
      <div className="wrap navbar">
        <button className="brand" onClick={() => tabTo('Inventory')}>
          <svg viewBox="0 0 46 32" width="41" height="31" fill="currentColor" aria-hidden="true">
            <path d="M0 29 14 3h9L9 29zm13 0L27 3h9L22 29zm13 0 11-21 9 21H35l-1-5-3 5z" />
          </svg>
          {"Motorlist"}
        </button>
        <nav>
          {[['Inventory', Car], ['Watch', Activity], ['Saved', Heart], ['Compare', Columns2]].map(([t, Icon]) => <Seg key={t} active={tab === t} onClick={() => tabTo(t)}>
            <Icon />
            {t}
            {t === 'Watch' && tracked.some(w => w.list.some(c => c.added || c.dropped)) && <i className="newPulse" />}
            {t !== 'Inventory' && t !== 'Watch' && <small>
              {t === 'Saved' ? activeSaved.length : cmp.length}
            </small>}
          </Seg>)}
        </nav>
        <button className="loc" onClick={() => setPanel('place')}>
          <MapPin />
          {live ? 'Atlanta, GA' : 'Atlanta · Sample data'}
          <ChevronDown />
        </button>
      </div>
    </header>
    <main className="wrap">
      <div className="heading">
        <div>
          <h1>{pageTitle}</h1>
          <p>
            {tab === 'Watch' ? 'Your searches and local market changes' : tab === 'Compare' ? cmp.length + ' of 4 selected' : <>
              <b>{count(cars.length)}</b>
              {" vehicles "}
              <span>
                {"from "}
                {count(new Set(cars.map(v => v.seller)).size)}
                {" sellers"}
              </span>
              {live && (f.online || tab === 'Saved') ? '' : ' within ' + f.radius + ' miles'}
            </>}
          </p>
        </div>
        <div className="time">
          <span>{live ? fallback && !busy ? 'Snapshot · ' : 'Updated ' : 'Illustrative offers · '}{stamp(updated)}</span>
          {live && <button className="refresh" disabled={busy} title="Reload latest inventory" aria-label="Reload latest inventory"
            onClick={() => { setRefreshNotice(true); refresh() }}><RefreshCw /></button>}
          {tab === 'Inventory' && <button className="guide findMatch" aria-haspopup="dialog" onClick={() => toggleFinder(true)}>
            <Compass/>Find my match
          </button>}
          <button className="guide" onClick={() => setPanel('guide')}>
            <Info />
            {"Deal guide"}
          </button>
        </div>
      </div>
      {issue && <p role="status" className="feedIssue">{issue}</p>}
      {tab === 'Watch' ? <WatchHome live={live} watches={tracked} edit={w => {
        const {
          list,
          ...item
        } = w;
        edit(item);
      }} show={show} open={open} changes={changes} activity={activity} updated={updated} saved={activeSaved} missing={saved.filter(id => !byVin.has(id))} source={() => setPanel('data')} seen={seen === updated ? 'current' : seen ? stamp(seen) : null} read={() => {
        mark(updated);
        persist('baseline', updated);
        msg('Changes marked as seen.');
      }} /> : tab === 'Compare' ? cmp.length ? <>
        <CostLab list={cmp} />
        <Comparison list={cmp} open={open} choose={choose} />
        <button className="link mt" onClick={() => tabTo('Inventory')}>Choose more vehicles</button>
      </> : <Empty title="No cars selected" explain="Use the comparison icon on a car to compare up to four vehicles." go={() => tabTo('Inventory')} /> : tab === 'Saved' && !activeSaved.length ? <Empty title="Your saved list is empty" explain="Select the heart on a car to save it on this device." go={() => tabTo('Inventory')} /> : <div className="workspace">
        <div className="side">{sidebar}</div>
        <div className="browse">
          <div className="bar">
            <div className="search">
              <Search />
              <input value={f.q} onChange={e => field('q', e.target.value)} placeholder="Search model, dealer or VIN" aria-label="Search all listings" />
              {f.q && <button onClick={() => field('q', '')} aria-label="Clear search">
                <X />
              </button>}
              <button className="saveView" onClick={makeWatch} title="Watch search" aria-label="Watch search">
                <BookmarkPlus />
                <span>Watch search</span>
              </button>
            </div>
            <button className="mobileFilter" onClick={() => setPanel('filter')}>
              <SlidersHorizontal />
              {"Filters "}
              {countFilter || ''}
            </button>
            <div className="sort">
              <ArrowUpDown />
              <Choice label="Sort results" v={sort} on={v => {
                setSort(v);
                setLimit(24);
              }} list={sorts.filter(x => live || x !== 'Recently checked').map(x => [x, x])} />
            </div>
            <div className="modes">
              {modes.map(([label, I]) => <Seg key={label} title={label + ' view'} active={view === label} onClick={() => setView(label)}>
                <I />
              </Seg>)}
            </div>
          </div>
          <div className="quick">
            <Seg active={!filters.length} onClick={reset}>All vehicles</Seg>
            {quick('rating', 0, 'Steals', <Flame />)}
            {quick('power', 'Plug-in hybrid', 'Plug-in hybrid', <PlugZap />)}
            {quick('audio', 'JBL', 'JBL', <AudioLines />)}
            {quick('audio', 'Mark Levinson', 'Mark Levinson', <Music2 />)}
            <button className="export" title="Download filtered listings" aria-label="Download filtered listings" onClick={() => csvExport(cars, live)}>
              <Download />
              {"CSV"}
            </button>
          </div>
          {filters.some(([k]) => !['q', 'audio', 'power', 'rating'].includes(k) || k === 'power' && f.power.some(x => x !== 'Plug-in hybrid') || k === 'rating' && f.rating.some(x => x !== 0)) && <div className="chips">
            {filters.flatMap(([key, val]) => (Array.isArray(val) ? val : [val]).map(x => [key, x])).filter(([k, x]) => !['q', 'audio'].includes(k) && !(k === 'rating' && x === 0) && !(k === 'power' && x === 'Plug-in hybrid')).map(([k, x]) => <button key={k + x} onClick={() => field(k, Array.isArray(f[k]) ? check(f[k], x) : defaults[k])}>
              {k === 'opportunities' ? labels[x] : k === 'rating' ? rates[x] : k === 'min' ? 'From ' + money(x) : k === 'max' ? 'To ' + money(x) : k === 'radius' ? x + ' mi' : k === 'odometer' ? 'Up to ' + count(+x) + ' mi' : k === 'online' ? live ? 'All locations' : 'Atlanta pickup' : k === 'photo' ? 'Seller photos' : k === 'recent' ? 'Past 7 days' : k === 'feed' ? feedLabels[x] : k === 'tracker' ? x === 'matches' ? 'Qualified deals' : 'Tracker leads' : k === 'safe' ? 'No warnings' : k === 'proof' ? 'Sticker verified' : k === 'arrivals' ? 'Just added' : k === 'drops' ? 'Price drops' : String(x)}
              <X />
            </button>)}
          </div>}
          {cars.length ? <>
            <div className={'cards ' + (view === 'List' ? 'rows' : '')}>{cars.slice(0, limit).map(card)}</div>
            <div className="more">
              {"Showing "}
              {count(Math.min(limit, cars.length))}
              {" of "}
              {count(cars.length)}
              {cars.length > limit && <button onClick={() => setLimit(limit + 24)}>Show more vehicles</button>}
            </div>
          </> : <Empty title={f.tracker === 'matches' ? 'No qualified deals' : 'No vehicles match'} explain="Try a wider price range, a different model or fewer filters." go={reset} />
          }
          {moreAway > 0 && <button className="link expandArea" onClick={() => field('online',true)}>Show {moreAway} more outside this area</button>}
          <p className="fine">
            {live ? 'Check availability and final pricing with the seller. ' : 'Fictional listings and illustrative vehicles. All filters apply to a fixed sample. '}
            <button className="link" onClick={() => setPanel('data')}>Sources and coverage</button>
          </p>
        </div>
      </div>}
    </main>
    {cmp.length > 0 && tab !== 'Compare' && <div className="tray">
      <Columns2 />
      <b>{cmp.length} of 4 selected</b>
      <button className="primary" onClick={() => tabTo('Compare')}>Compare</button>
      <button aria-label="Clear comparison" onClick={() => {
        setComp([]);
        persist('compare', []);
      }}>
        <X />
      </button>
    </div>}
    {selected && !byVin.has(selected) && <Modal type="smallDialog" close={() => open(null)}>
      <div className="pad">
        <h2>Listing unavailable</h2>
        <p>{live ? 'This VIN is missing from the latest scan.' : 'This vehicle ID is missing from the sample. Try another listing.'}</p>
        <button className="primary" onClick={() => open(null)}>Browse other listings</button>
      </div>
    </Modal>}
    {selected && byVin.has(selected) && <Review key={selected} c={byVin.get(selected)} close={() => open(null)} open={open} updated={updated} save={save} saved={saved.includes(selected)} choose={choose} compared={comp.includes(selected)} />}
    {editing && <Modal type="smallDialog" close={() => edit(null)}>
      <WatchEditor live={live} item={editing} cancel={() => edit(null)} save={item => {
        changeWatches(item.id ? watches.map(w => w.id === item.id ? item : w) : [...watches, {
          ...item,
          id: String(Date.now())
        }]);
        tabTo('Watch');
        msg('Watch saved on this browser.');
      }} remove={() => {
        changeWatches(watches.filter(w => w.id !== editing.id));
        msg('Watch removed.');
      }} />
    </Modal>}
    {panel === 'match' && <MatchFinder live={live} includeRemote={f.online} radius={f.radius} inventory={data} suspended={Boolean(selected)} open={open} close={() => toggleFinder(false)}/>}
    {panel === 'opportunity' && <Modal type="smallDialog" close={()=>setPanel('')}><div className="pad"><h2>Hidden deal opportunities</h2><p>These inventory signals help you find a negotiating angle. They do not establish a bargain, and overlapping tags never multiply estimated savings.</p>{categories.map(([id,label,detail])=><div className="rule" key={id}><b>{label}</b><span>{detail}</span></div>)}<p>Buybacks and other serious history flags cannot earn a bargain badge. Confirm real availability, title, equipment, itemized fees, in-service date and financing conditions.</p></div></Modal>}
    {panel === 'guide' && <Guide live={live} close={() => setPanel('')} />}
    {panel === 'filter' && <Modal type="mobilePanel" close={() => setPanel('')}>
      {sidebar}
      <div className="filterFoot">
        <button className="primary" onClick={() => setPanel('')}>Show {count(cars.length)} vehicles</button>
      </div>
    </Modal>}
    {panel === 'data' && <Modal type="smallDialog" close={() => setPanel('')}>
      <div className="pad">
        <h2>Sources and coverage</h2>
        {live ? <>
          <p>Motorlist checks the latest published scans every five minutes. Each VIN appears once. Prices and availability can change between scans.</p>
          {snapshots.map(({feed, data, fallback}) => <div className="rule" key={feed}>
            <b>{feedLabels[feed]}</b>
            <span>{stamp(data.updatedAt)}{fallback ? ' · Saved copy' : ''}</span>
          </div>)}
          <p>Tracker leads still need confirmation. Qualified deals require a verified price, documented audio, availability and a clean history. A missing photo means a seller image was unavailable.</p>
        </> : <p>These fictional offers illustrate how multiple prices for the same vehicle can coexist. Each ID appears once. Where two offers exist, the dealer price takes precedence.</p>}
        {known(data.flatMap(c => c.sources)).map(s => <div className="rule" key={s}>
          <b>{s}</b>
          <span>
            {count(data.filter(c => c.sources.includes(s)).length)}
            {" VINs"}
          </span>
        </div>)}
        <p>Equipment filters use disclosed features. A missing feature is unconfirmed.</p>
        <p>Recommended rotates between models. It favors short distance, lower relative price, plug-in power and premium audio, and demotes vehicles with history flags. Saved cars, comparisons and watches stay in this browser.</p>
        <button className="link" onClick={() => setPanel('guide')}>How deal badges work</button>
      </div>
    </Modal>}
    {panel === 'place' && <Modal type="smallDialog" close={() => setPanel('')}>
      <div className="pad">
        <h2>Search location</h2>
        <p>{live ? 'Distances are approximate straight-line miles from central Atlanta to the seller’s area. Include out-of-area listings to see all locations, including those with unknown distances.' : 'Filter the sample by simulated distance from Atlanta. The comparison market stays fixed at 150 miles, even as the search radius changes.'}</p>
        <Choice v={f.radius} label="Radius" on={v => setF(i=>({...i, radius:v, online:live ? false : i.online}))} list={[10, 25, 50, 75, 100, 125, 150].map(n => [String(n), 'Within ' + n + ' miles'])} />
        {live && <label className="tick"><input type="checkbox" checked={f.online} onChange={() => field('online',!f.online)} />Include out-of-area listings</label>}
        <button className="primary mt" onClick={() => setPanel('')}>Apply radius</button>
      </div>
    </Modal>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </>;
}

function Empty({
  title,
  explain,
  go
}) {
  return <div className="empty">
    <CarFront />
    <h2>{title}</h2>
    <p>{explain}</p>
    <button className="primary" onClick={go}>Browse all vehicles</button>
  </div>;
}
