// Opportunity signals are independent of deal grades. Evidence is structured, not inferred from keywords.
export const categories = [
  ['loaner','Retired service loaner','Confirm prior service use and first in-service date.'],
  ['demo','Executive / dealer demo','Confirm title, prior use and warranty start.'],
  ['program','Manufacturer program car','Check the original program and title history.'],
  ['clearance','Model-year clearance','Compare against actual equivalent new offers.'],
  ['cpo','Factory CPO','Confirm manufacturer certification and coverage.'],
  ['aged','90+ days in inventory','Require a documented listing/stock date; first seen is not lot age.'],
  ['lease','Off-lease return','Check service history, mileage and wear.'],
  ['trade','Incoming trade-in','Confirm availability after reconditioning.'],
  ['cancel','Cancelled order / unwind','Check title and genuine availability.'],
  ['transfer','Dealer-group transfer','Include transfer and pickup costs.'],
  ['damage','Disclosed cosmetic damage','Inspect and price repairs; history flags still override.'],
  ['buyback','Manufacturer buyback · risk','Avoid as a bargain; history warning overrides.'],
  ['finance','Promotional financing','Verify eligibility, expiry, term and cash alternative.'],
  ['drop','Recorded price drop','Compare VIN observations; not proof of a bargain.'],
]
export const labels = Object.fromEntries(categories.map(([id,label])=>[id,label]))
export function lotAge(c, asOf) {
  const start = Date.parse(c.stockedAt), end = Date.parse(asOf)
  return Number.isFinite(start) && Number.isFinite(end) && start <= end ? Math.floor((end-start)/86400000) : null
}
export function opportunities(c, asOf) {
  const result = new Map()
  // Only explicit per-vehicle evidence; do not infer a demo from low mileage.
  for (const row of c.opportunityEvidence || []) {
    if (labels[row.id] && !['aged','cpo','drop'].includes(row.id) && typeof row.detail === 'string' && row.detail.trim()) result.set(row.id,row.detail)
  }
  if (c.condition === 'CPO' && c.certification === 'Factory') result.set('cpo','Manufacturer certification recorded.')
  const age = lotAge(c,asOf)
  if (age !== null && age >= 90) result.set('aged',age+' documented days in inventory as of sample snapshot.')
  if (c.priceChange < 0 && (c.priceHistory?.length || 0) > 1) result.set('drop','A lower asking price appears in the recorded VIN history.')
  return [...result].map(([id,detail])=>({id,label:labels[id],detail,risk:['damage','buyback'].includes(id)}))
}
export function opportunityRisk(c) {
  return (c.opportunityEvidence || []).some(x=>x.id==='buyback' && x.detail?.trim()) ? 'Manufacturer buyback' : ''
}
