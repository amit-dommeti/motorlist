import {cost} from './market.js'
import {proof} from './search.js'

export const initialMatch = {budget: '45000', fuel: '', audio: 'verified', priority: 'price'}

const eligibleAudio = {
  any: () => true,
  listed: car => Boolean(car.audio),
  verified: proof,
}

// Use the full market benchmark carried by each car, even with a very narrow shortlist.
// Cars without a positive, documented gap never win a "below median" ranking.
function discount(car) {
  return car.median && car.diff > 0 ? car.diff : 0
}

const priorities = {
  price: (a, b) => cost(a) - cost(b),
  distance: (a, b) => a.distance - b.distance,
  discount: (a, b) => discount(b) - discount(a),
}

export function findMatches(inventory, preferences) {
  const {budget, fuel, audio, priority} = {...initialMatch, ...preferences}
  if (!/^\d{1,6}$/.test(budget) || Number(budget) < 1) return {invalid: true, matches: []}

  const candidates = inventory.filter(car =>
    !car.risk && !car.pickupOnly && car.distance <= 150
    && (!fuel || car.fuel === fuel) && eligibleAudio[audio](car)
  )
  const minimum = candidates.reduce((best, car) => Math.min(best, cost(car)), Infinity)
  const matches = candidates.filter(car => cost(car) <= Number(budget))
  matches.sort((a, b) =>
    priorities[priority](a, b) || priorities.price(a, b) ||
    priorities.distance(a, b) || a.vin.localeCompare(b.vin)
  )

  return {
    matches,
    minimum: candidates.length ? minimum : null,
    gap: candidates.length ? Math.max(0, minimum - Number(budget)) : null,
    // When none of these cars beats its own benchmark, the price tie-breaker takes over.
    fallback: priority === 'discount' && matches.length > 0 && !discount(matches[0]),
  }
}
