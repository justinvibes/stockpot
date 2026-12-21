// Store locations: the list the daily scan saves (from OpenStreetMap), or a live lookup from the
// browser when that list is missing or was made for somewhere else.
import { useEffect, useMemo, useState } from 'react'
import { CHAINS } from '../data/stores.ts'
import type { StoreLocation, UserData } from '../data/types.ts'
import { useStore } from './store.tsx'
import { km } from './util.ts'

async function liveStores(lat: number, lon: number): Promise<StoreLocation[]> {
  const q = `[out:json][timeout:25];nwr["shop"="supermarket"](around:9000,${lat},${lon});out center tags;`
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
  if (!res.ok) throw new Error('OpenStreetMap is busy')
  const body = await res.json() as { elements: { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] }
  return body.elements.flatMap(el => {
    const t = el.tags ?? {}
    const label = (t.brand ?? t.name ?? '').toLowerCase()
    const chain = CHAINS.find(c => c.osm.some(o => label.startsWith(o.toLowerCase())))
    const la = el.lat ?? el.center?.lat, lo = el.lon ?? el.center?.lon
    if (!chain || la === undefined || lo === undefined) return []
    return [{ chain: chain.id, name: t.name ?? chain.name, lat: la, lon: lo, address: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ') }]
  })
}

/** Stores near the person at the chains they shop, with a status for the map's empty states. */
export function useNearbyStores() {
  const { user, stores } = useStore()
  const [live, setLive] = useState<{ at: string; list: StoreLocation[] } | null>(null)
  const [error, setError] = useState(false)
  const loc = user.location
  const savedFits = !!(stores?.stores.length && loc && stores.center && km(stores.center, loc) < 3)
  const key = loc ? `${loc.lat},${loc.lon}` : ''

  useEffect(() => {
    if (!loc || savedFits || live?.at === key) return
    let off = false
    liveStores(loc.lat, loc.lon).then(list => !off && setLive({ at: key, list })).catch(() => !off && setError(true))
    return () => { off = true }
  }, [key, savedFits, loc, live?.at])

  const list = useMemo(() => {
    const all = savedFits ? stores!.stores : live?.at === key ? live.list : (stores?.stores ?? [])
    return all.filter(s => user.chains.length === 0 || user.chains.includes(s.chain))
  }, [savedFits, stores, live, key, user.chains])

  return { stores: list, error: error && !list.length }
}

export function nearestStore(chain: string, stores: StoreLocation[], user: UserData) {
  if (!user.location) return null
  let best: { s: StoreLocation; d: number } | null = null
  for (const s of stores) if (s.chain === chain) {
    const d = km(user.location, s)
    if (!best || d < best.d) best = { s, d }
  }
  return best
}
