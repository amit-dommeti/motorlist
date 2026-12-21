import {useState} from 'react'
import {BadgeCheck, ChevronDown, ChevronRight, MapPin} from 'lucide-react'
import {Badge, Modal, Picture, delta} from './Details'
import {cost, money, name} from './market.js'
import {proof} from './search.js'
import {findMatches, initialMatch, initialLiveMatch} from './match.js'
import './match.css'

const fields = [
  ['fuel', 'Powertrain', [['', 'Any powertrain'], ['Plug-in hybrid', 'Plug-in hybrid'], ['Hybrid', 'Hybrid'], ['Gas', 'Gas']]],
  ['audio', 'Premium audio', [['verified', 'Sticker verified'], ['listed', 'Any listing claim'], ['any', 'No preference']]],
]
const priorities = [['price', 'Lowest price'], ['distance', 'Nearest'], ['discount', 'Most below median']]

function reason(matches, priority, minimum, fallback) {
  const [winner, next] = matches
  if (fallback) return 'No match is below a known median. Showing lowest prices first.'
  if (priority === 'distance' && !Number.isFinite(winner.distance)) return 'Distances are unavailable. Showing lowest prices first.'
  if (!next) return 'Only one offer meets all your requirements.'
  if (priority === 'price') {
    const difference = cost(next) - cost(winner)
    return difference ? money(difference) + ' less than the next match.' : 'Tied for the lowest price.'
  }
  const premium = cost(winner) - minimum
  const lead = priority === 'distance' ? 'Nearest known seller' : 'Largest dollar gap below its median'
  return lead + (premium > 0 ? ' for ' + money(premium) + ' above the lowest price.' : ' at the lowest price.')
}

function Pick({car, budget, open, first}) {
  const audio = !car.audio ? 'Audio unconfirmed' : car.audio + (proof(car) ? ' verified' : ' listed')
  return <button type="button" className={'matchRow' + (first ? ' winner' : '')} onClick={() => open(car)}>
    <Picture c={car}/>
    <div className="matchDetails">
      <div className="matchTitle">{name(car)}</div>
      <span>{[car.condition, car.fuel, car.color].filter(Boolean).join(' · ')}</span>
      <div className="matchMeta">
        <span><MapPin/>{car.live ? car.distanceText || [car.city, car.state].filter(Boolean).join(', ') || 'Distance unknown' : car.distance.toFixed(1) + ' mi'}</span>
        <span>{proof(car) && <BadgeCheck/>}{audio}</span>
      </div>
      {car.live && <span>{car.availability || 'Confirm availability'}</span>}
    </div>
    <div className="matchNumbers">
      <strong>{money(cost(car))}</strong>
      <span>{delta(car) || 'No reliable median'}</span>
      {first && budget !== '' && <b>{cost(car) === Number(budget) ? 'At budget' : money(budget - cost(car)) + ' under budget'}</b>}
    </div>
    <ChevronRight className="matchOpen"/>
  </button>
}

// Keep choices in memory while a buyer inspects an offer. No budget goes into a shared URL.
export default function MatchFinder({inventory, open, close, suspended, live = false, includeRemote = false, radius = 150}) {
  const [prefs, setPrefs] = useState(() => live ? {...initialLiveMatch, live, radius, includeRemote} : initialMatch)
  const [expanded, setExpanded] = useState(false)
  if (suspended) return null
  const {matches, minimum, gap, invalid, fallback} = findMatches(inventory, prefs)
  const [first, ...others] = matches
  const update = (key, value) => {
    setPrefs(current => ({...current, [key]:value}))
    setExpanded(false)
  }
  return <Modal type="matchDialog" close={close}>
    <div className="matchBody">
      <h2>Find my match</h2>
      <p>{live ? 'Offers from the past week without known price conditions or history flags. Prices include known delivery charges. Confirm availability, fees and taxes with the seller.' : 'Search the full sample of local cars without history flags. Prices include delivery and exclude tax and dealer fees.'}</p>
      <div className="matchFields">
        <label>Budget
          <span className="matchBudget">$<input inputMode="numeric" aria-label="Budget in dollars"
            value={prefs.budget} aria-invalid={Boolean(invalid)} placeholder={live ? 'No limit' : 'Enter a limit'}
            onChange={e => {
              const raw = e.target.value.replace(/[$,\s]/g, '')
              if (/^\d{0,6}$/.test(raw)) update('budget', raw)
            }}/></span>
        </label>
        {fields.map(([key, label, options]) => <label key={key}>{label}
          <span className="select">
            <select value={prefs[key]} onChange={e => update(key, e.target.value)}>
              {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select><ChevronDown/>
          </span>
        </label>)}
      </div>
      {live && <label className="tick">
        <input type="checkbox" checked={prefs.includeRemote} onChange={e => update('includeRemote', e.target.checked)}/>
        Include sellers beyond {prefs.radius} miles of Atlanta or with unknown distance
      </label>}
      <div className="matchPriorities" role="group" aria-label="Choose a priority">
        {priorities.map(([key,label]) => <button key={key} type="button"
          aria-pressed={prefs.priority === key} onClick={() => update('priority', key)}>{label}</button>)}
      </div>
      <div role="status" className="matchStatus">
        {invalid ? 'Enter a budget from $1 to $999,999.' : first ? <>
          <span className="matchCount">{matches.length} {matches.length === 1 ? 'match' : 'matches'} · Top pick</span>
          <Badge c={first}/>
          <span>{reason(matches, prefs.priority, minimum, fallback)}</span>
        </> : minimum == null ? live ? 'No recent offers fit. Try changing your distance, powertrain or audio settings.' : 'No local cars meet these requirements. Try a different powertrain or audio option.' :
          <span>Nothing fits yet. The lowest qualifying price is <b>{money(gap)} over budget</b>.</span>}
      </div>
      {gap > 0 && <button type="button" className="primary" onClick={() => update('budget', String(minimum))}>
        Set budget to {money(minimum)}
      </button>}
      {first && <>
        <Pick car={first} open={open} budget={prefs.budget} first/>
        {others.slice(0, expanded ? others.length : 2).map(car => <Pick key={car.vin} car={car} open={open}/>)}
        {others.length > 2 && <button type="button" className="link matchMore" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show top three' : 'Show all ' + matches.length + ' matches'}
        </button>}
      </>}
    </div>
  </Modal>
}

