// Identity is the VIN, even when the latest price came from a different source.
import flags from '../data/history-flags.json' with {type:'json'}

const week = 7 * 86400000
const vinPattern = /^[A-HJ-NPR-Z0-9]{17}$/
const sources = {
  AutoCheck: ['autocheck.com','cars.com','edmunds.com','truecar.com','carmax.com','cargurus.com'],
  CARFAX: ['carfax.com','cars.com'],
}

export function withdrawn(c) {
  const seller = flags[c.vin]?.soldSeller
  return !!seller && seller.toLowerCase() === c.seller?.trim().toLowerCase()
}

export function historyIssue(c) {
  if (flags[c.vin]) return flags[c.vin].reason
  if (c.risk || c.riskReason) return c.riskReason || (typeof c.risk === 'string' ? c.risk : 'History warning')
  if (c.historyFlags?.length) return Array.isArray(c.historyFlags) ? c.historyFlags.join(' · ') : String(c.historyFlags)
  if (c.buyback || c.lemon || c.salvage || c.branded || c.odometerDiscrepancy || c.rebuilt || c.flood || c.totalLoss ||
      /^(?!no issue).*issue reported|salvage|branded|rebuilt|buyback|lemon|flood|total loss|junk|frame damage|odometer discrepancy/i.test(c.title || '')) return 'Title issue reported'
  if (c.frameDamage || c.structuralDamage || c.damageReported || c.accidentReported || c.accidents > 0 ||
      /^(?:[1-9]|accident|damage|frame damage)/i.test(c.accidents || '')) return 'Accident or damage reported'
  if (/^open recalls? reported$/i.test(c.recalls || '')) return 'Open recall'
  if (c.opportunities?.some(x=>x.id==='buyback'||x.id==='damage')) return 'Buyback or damage disclosed'
  if (/^(?:flagged|adverse|damage|accident|salvage|rebuilt|lemon|buyback|branded|total loss)/i.test(c.historyStatus || '')) return 'History warning'
  const e = c.historyEvidence
  if (e?.vin===c.vin && [e.cleanTitle,e.noAccidents,e.noDamage].includes(false)) return 'Conflicting history report'
  return null
}

// A listing's refresh date never extends the age of a separately checked report.
function report(c) {
  const e = c.historyEvidence
  if (c.historyStatus !== 'clean' || !e || !vinPattern.test(c.vin) || e.vin !== c.vin ||
      e.cleanTitle !== true || e.noAccidents !== true || e.noDamage !== true ||
      !Object.hasOwn(sources,e.provider) || typeof e.checkedAt !== 'string' || !Number.isFinite(Date.parse(e.checkedAt))) return
  let url
  try { url = new URL(e.url) } catch { return }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname === '/' ||
      !sources[e.provider].some(h=>url.hostname===h || url.hostname.endsWith('.'+h))) return
  const referenced = (url.pathname + url.search).toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g)
  if (referenced?.some(v=>v!==c.vin)) return
  return e
}

export function verifiedHistory(c, now=Date.now()) {
  if (historyIssue(c)) return false
  const e = report(c)
  const age = now - Date.parse(e?.checkedAt)
  return age >= 0 && age <= week
}

// Warnings from any feed remain attached. Never combine partial reports into proof.
export function mergeHistory(a,b) {
  const issue = historyIssue(a) || historyIssue(b)
  if (issue) return {risk:true,riskReason:issue,historyStatus:'flagged',historyEvidence:null}
  const x=report(a), y=report(b)
  const evidence = x && (!y || Date.parse(x.checkedAt) >= Date.parse(y.checkedAt)) ? x : y
  return evidence ? {historyStatus:'clean',historyEvidence:evidence} : {}
}

export function historyURL(c) {
  return flags[c.vin]?.url || (verifiedHistory(c) ? c.historyEvidence.url : null)
}
