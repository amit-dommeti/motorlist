import {cost, money, name, rating, threshold} from './market.js'

export const maxFees = 6000

// Accept whole-dollar amounts only. A shared example belongs to one vehicle.
export function readFees(href, vin) {
  const url = new URL(href)
  const value = url.searchParams.get('fees')
  if (url.hash !== '#' + vin || !/^\d{1,4}$/.test(value)) return 0
  return Number(value) <= maxFees ? Number(value) : 0
}

// Preserve inventory filters when changing a scenario, switching cars or closing the dialog.
export function listingUrl(href, vin, fees = 0) {
  const url = new URL(href)
  url.hash = vin || ''
  if (vin && fees > 0 && fees <= maxFees && Number.isInteger(fees)) {
    url.searchParams.set('fees', String(fees))
  } else {
    url.searchParams.delete('fees')
  }
  return url.pathname + url.search + url.hash
}

export function offerWithFees(car, fees) {
  const original = cost(car)
  const total = original + fees
  // Price is already inclusive of delivery here. Ask for the ceiling before deducting delivery.
  const ceiling = threshold(car, 0)
  const margin = ceiling == null ? null : ceiling - total
  const cut = margin == null ? 0 : Math.max(0, -margin)
  const counter = cut > 0 && cut < car.price ? car.price - cut : null
  return {original, total, fees, ceiling, margin, cut, counter, rate: rating(car, fees)}
}

export function feeRequest(car, offer) {
  if (offer.counter == null) return ''
  const charges = [
    ...(offer.fees ? [money(offer.fees) + ' in dealer fees'] : []),
    ...(car.shipping ? [money(car.shipping) + ' for delivery'] : []),
  ]
  return [
    'Hi, I’m interested in the ' + name(car) + ' (' + car.vin + ').',
    'Could you reduce the selling price by ' + money(offer.cut) + ' to ' + money(offer.counter) + '?',
    'That would bring the subtotal to ' + money(offer.ceiling)
      + (charges.length ? ', including ' + charges.join(' and ') : '') + '.',
    'Please send an itemized quote with tax, title and registration listed separately. Thank you!',
  ].join(' ')
}
