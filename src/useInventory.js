import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {catalog, reconcile} from './catalog.js'
import {loadFeeds} from './live-feed.js'
import {sample} from './fixtures.js'
import {prepare} from './search.js'
import rx from '../data/rx.json' with {type:'json'}
import fresh from '../data/new.json' with {type:'json'}
import used from '../data/used.json' with {type:'json'}
import other from '../data/other.json' with {type:'json'}

const packaged = Object.entries({rx, new:fresh, used, other}).map(([feed,data])=>({feed, data, fallback:true}))

export function useInventory(live) {
  const [snapshots, setSnapshots] = useState(packaged)
  const [busy, setBusy] = useState(live)
  const [issue,setIssue] = useState('')
  const [now, setNow] = useState(Date.now)
  const loading = useRef(false)
  const seen = useRef(null)
  if (!seen.current) {
    try { seen.current = JSON.parse(localStorage.getItem('motorlist-live-observed')) || {} }
    catch { seen.current = {} }
  }
  const refresh = useCallback(async () => {
    if (loading.current) return
    loading.current = true
    setBusy(true)
    try {
      const next = await loadFeeds()
      setSnapshots(current => reconcile(current, next.snapshots))
      setIssue(next.failed ? 'Some feeds could not be refreshed. Showing the last available listings.' : '')
    } catch {
      setIssue('Could not refresh. Showing the last available listings.')
    } finally {
      setNow(Date.now())
      loading.current = false
      setBusy(false)
    }
  }, [])
  useEffect(() => {
    if (!live) return
    refresh()
    const id = setInterval(refresh, 300000)
    return () => clearInterval(id)
  }, [live, refresh])
  const data = useMemo(() => {
    if (live) return catalog(snapshots, now, seen.current)
    const {cars, updated, activity} = sample()
    return {inventory:prepare(cars, updated), updated, activity}
  }, [live, snapshots, now])
  useEffect(() => {
    if (!live) return
    seen.current = Object.fromEntries(data.inventory.map(c=>[c.vin,c.firstSeen]))
    try { localStorage.setItem('motorlist-live-observed', JSON.stringify(seen.current)) } catch {}
  }, [live, data])
  return {...data, refresh, snapshots, busy, issue, fallback:snapshots.some(x=>x.fallback)}
}
