import { has, amt, estimate, request } from './pricing.js';
import { useEffect, useRef, useState } from 'react';
import { Calculator, Check, ChevronDown, Copy, RotateCcw } from 'lucide-react';
import { money, name } from './market.js';
import './costlab.css';
const signal = 'motorlist-costs-changed';

function read(key) {
  try {
    const d = JSON.parse(localStorage.getItem(key));
    return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  } catch {
    return {};
  }
}
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
});

export function Quote({text, label = 'Preview a quote request'}) {
  const [status, set] = useState('');
  const box = useRef(null);
  useEffect(() => set(''), [text]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      set('copied');
    } catch {
      box.current?.focus();
      box.current?.select();
      set('manual');
    }
  }
  return <details className="cl-letter">
    <summary>
      {label}
      <ChevronDown />
    </summary>
    <textarea ref={box} readOnly aria-label="Dealer quote request" value={text} onFocus={e => e.target.select()} />
    <button type="button" onClick={copy}>
      {status === 'copied' ? <Check /> : <Copy />}
      {status === 'copied' ? 'Copied' : 'Copy message'}
    </button>
    {status === 'manual' && <small role="status">Select and copy the message above.</small>}
  </details>;
}

function Field({
  label,
  id,
  values,
  edit,
  hint,
  unit = '$',
  max = 999999
}) {
  const whole = id === 'term';
  const update = e => {
    const raw = e.target.value.replace(/[$,\s%]/g, '');
    if ((whole ? /^\d*$/ : /^\d*(?:\.\d{0,2})?$/).test(raw) && (raw === '.' || +raw <= max)) {
      edit({
        [id]: raw
      });
    }
  };
  const zero = has(values[id]) && (id === 'price' || whole) && +values[id] === 0;
  return <label>
    {label}
    <span className="cl-input">
      {unit === '$' && <i>$</i>}
      <input aria-label={label} inputMode={whole ? 'numeric' : 'decimal'} autoComplete="off" value={values[id] ?? ''} onChange={update} placeholder={hint || '0'} onBlur={() => {
        if (zero || values[id] === '.') edit({
          [id]: ''
        });
      }} />
      {unit !== '$' && <i>{unit}</i>}
    </span>
  </label>;
}

function CarBudget({
  c,
  x,
  f,
  edit,
  apply,
  compare,
  lowest
}) {
  const complete = !c.live || (has(f.tax) && has(f.fees) && (has(f.shipping) || Number.isFinite(c.shipping)));
  const field = (id, label, hint, unit, max) => <Field {...{
    id,
    label,
    hint,
    unit,
    max,
    values: f,
    edit
  }} />;
  const fields = <>
    {field('price', 'Dealer price', String(c.price))}
    {field('fees', 'Fees & extras', c.live ? 'Enter' : '0')}
    {field('shipping', 'Delivery', c.live && c.shipping == null ? 'Enter' : String(c.shipping || 0))}
    {field('tax', 'Tax rate', c.live ? 'Enter' : '0', '%', 100)}
    {field('down', 'Cash + net trade')}
    {field('apr', 'APR', 'Enter', '%', 100)}
    {field('term', 'Loan term', 'Enter', 'mo', 240)}
  </>;
  return <section className="cl-car" aria-label={'Estimate for ' + c.vin}>
    <div className="cl-label">
      <div>
        {compare && <b>{name(c)}</b>}
        <small>
          {compare ? c.seller + ' · …' + c.vin.slice(-6) + ' · ' : ''}
          {"Listed at "}
          {money(c.price)}
        </small>
      </div>
      {Object.values(f).some(has) && <button type="button" className="cl-action" onClick={() => edit(null)}>
        <RotateCcw />
        {"Reset"}
      </button>}
    </div>
    <div className="cl-fields">{fields}</div>
    {compare && <button className="cl-action cl-apply" type="button" onClick={apply}>Use these tax and loan terms for all</button>}
    <div className="cl-out">
      <div>
        <span>{complete ? 'Estimated out the door' : 'Estimated subtotal'}</span>
        <b>{money(x.total)}</b>
      </div>
      <div>
        <span>Tax included</span>
        <strong>{c.live && !has(f.tax) ? '—' : money(x.tax)}</strong>
      </div>
      <div>
        <span>Amount financed</span>
        <strong>{money(x.principal)}</strong>
      </div>
      <div>
        <span>Monthly payment</span>
        <strong>
          {x.monthly == null ? '—' : usd.format(x.monthly)}
        </strong>
      </div>
      <div>
        <span>Total interest</span>
        <strong>{money(x.interest)}</strong>
      </div>
      {x.monthly === null && <small>Enter both APR and months for loan estimates.</small>}
      {!complete && <small>Estimates omit unknown costs. Enter tax, extra fees and delivery, using 0 if none apply.</small>}
      {amt(f.down) > x.total && <small>Cash and trade cover the entire estimate.</small>}
      {compare && <small className="cl-vs">
        {x.total === lowest ? 'Lowest estimated total' : money(x.total - lowest) + ' above the lowest estimate'}
      </small>}
    </div>
    {x.target != null ? <div className="cl-target">
      <span>STEAL price ceiling</span>
      <strong>{money(x.target)}</strong>
      <small>
        {x.price > x.target ? money(x.price - x.target) + ' off the selling price to reach this target.' : 'This price meets the discount threshold.'}
        {" Before tax and fees, with delivery factored in."}
      </small>
    </div> : <small className="cl-na">
      {"A STEAL target needs a reliable local benchmark"}
      {c.condition === 'New' ? ' and a listed MSRP' : ''}
      {"."}
    </small>}
    <Quote text={request(c, x)} />
  </section>;
}

export default function CostLab({
  list
}) {
  const live = Boolean(list?.[0]?.live);
  const key = live ? 'motorlist-live-costs-v1' : 'motorlist-demo-costs-v1';
  const [book, setBook] = useState({});
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const sync = () => setBook(read(key));
    sync();
    window.addEventListener(signal, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(signal, sync);
      window.removeEventListener('storage', sync);
    };
  }, [key]);
  function update(patch, msg = '') {
    const next = {
      ...book,
      ...patch
    };
    Object.keys(patch).forEach(vin => {
      if (!patch[vin]) delete next[vin];
    });
    setBook(next);
    setNotice(msg);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(signal));
    } catch {
      setNotice('Local storage is unavailable. Inputs will last for this view only.');
    }
  }
  if (!list?.length) return null;
  const rows = list.map(c => {
    const f = book[c.vin] || {};
    return {
      c,
      f,
      x: estimate(c, f)
    };
  });
  const lowest = Math.min(...rows.map(r => r.x.total));
  const compare = rows.length > 1;
  const filled = rows.every(({
    f, c
  }) => has(f.fees) && has(f.tax) && (!live || has(f.shipping) || Number.isFinite(c.shipping)));
  const apply = ({
    tax,
    down,
    term,
    apr
  }) => update(Object.fromEntries(rows.map(({
    c,
    f
  }) => [c.vin, {
    ...f,
    tax,
    down,
    term,
    apr
  }])), 'Tax rate, cash, trade, APR and term applied to all cars.');
  return <details className={'costlab' + (compare ? ' cl-compare' : '')}>
    <summary>
      <Calculator />
      <b>Purchase calculator</b>
      <span>{compare ? 'From ' : ''}{money(lowest)} {filled ? 'est.' : 'subtotal'}</span>
      <ChevronDown />
    </summary>
    <div className="cl-body">
      <div className="cl-note">{live ? 'Blank prices use the advertised amount. Add only charges the seller excluded. Confirm eligibility for any conditional price before calculating payments.' : 'Use the dealer’s selling price before taxes, fees and delivery. Blank prices follow the listing. Enter tax and fees for a fuller estimate.'}</div>
      <div className="cl-cards" style={{
        '--cl-count': rows.length
      }}>
        {rows.map(({
          c,
          f,
          x
        }) => <CarBudget key={c.vin} {...{
          c,
          f,
          x,
          compare,
          lowest
        }} edit={patch => update({
          [c.vin]: patch ? {
            ...f,
            ...patch
          } : null
        })} apply={() => apply(f)} />)}
      </div>
      {notice && <div className="cl-note" role="status">{notice}</div>}
      <div className="cl-note">Estimates use tax on the selling price only, listed delivery if available, and zero for blank fees or taxes. Cash and net trade reduce the loan only. Payments assume a fixed rate. Inputs stay in this browser.</div>
    </div>
  </details>;
}

