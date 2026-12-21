import { money, name, threshold } from './market.js';

export const has = v => v !== '' && v != null && v !== '.';

export const amt = (v, fallback = 0) => has(v) && Number.isFinite(+v) && +v >= 0 ? +v : fallback;
const cents = n => Math.round((n + Number.EPSILON) * 100) / 100;

export function estimate(c, f) {
  const price = amt(f.price) || c.price;
  const shipping = amt(f.shipping, +c.shipping || 0);
  const tax = cents(price * amt(f.tax) / 100);
  const total = cents(price + tax + amt(f.fees) + shipping);
  const principal = cents(Math.max(0, total - amt(f.down)));
  const n = amt(f.term),
    r = amt(f.apr) / 1200;
  const financed = has(f.apr) && n >= 1 && Number.isInteger(n);
  const monthly = !principal ? 0 : !financed ? null : r === 0 ? principal / n : principal * r / -Math.expm1(-n * Math.log1p(r));
  const interest = monthly == null ? null : Math.max(0, cents(monthly * n - principal));
  return {
    price,
    shipping,
    tax,
    total,
    principal,
    monthly,
    interest,
    target: threshold(c, shipping)
  };
}

export function request(c, x) {
  const brand = c.audio || (c.model === 'RAV4' ? 'JBL' : 'Mark Levinson');
  const other = (c.links || []).filter(l => l.price > 0 && l.price < c.price).sort((a, b) => a.price - b.price)[0];
  const best = Math.min(x.price, c.price, other?.price ?? Infinity);
  const ask = x.target && x.target < best ? x.target : best;
  const proof = c.sticker && c.audio ? 'Could you confirm the factory ' + brand + ' system shown on the window sticker?' : 'Could you send the original window sticker or build sheet for this VIN so I can check for factory ' + brand + ' audio?';
  const source = c.live ? c.url : c.source === 'Dealer' ? 'your website' : c.source;
  const terms = c.live ? ' including all required dealer charges, before tax, title and registration' : ' before taxes and fees';
  return [
    'Hi, is the ' + name(c) + ' (' + [c.fuel, 'VIN ' + c.vin].filter(Boolean).join(', ') + ') still available at ' + c.seller + '?',
    'I saw it listed for ' + money(c.price) + (source ? ' on ' + source : '') + '.'
      + (other ? ' I also saw ' + money(other.price) + ' on ' + other.label + ' for the same VIN.' : '')
      + ' Could you do ' + money(ask) + terms + ', without a trade or required financing?',
    'Please send your written out-the-door total for Atlanta, GA, showing the selling price, taxes, title, registration, dealer fees, delivery and any required add-ons separately. Please flag any conditional rebates and the quote expiration date.',
    proof + (c.condition === 'New' ? '' : ' Please also share the vehicle history report and any certification details.') + ' Thank you!'
  ].join('\n\n');
}

