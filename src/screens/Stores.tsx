import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { useStore } from '../lib/store.tsx'
import { CHAINS, CHAIN_BY_ID } from '../data/stores.ts'
import type { StoreLocation } from '../data/types.ts'
import { Icon } from '../components/Icon.tsx'
import { directionsUrl, km, kmLabel } from '../lib/util.ts'

const TORONTO = { lat: 43.6532, lon: -79.3832 }

/** Supermarkets near a point, straight from OpenStreetMap (used until the daily scan has saved a list). */
async function liveStores(lat: number, lon: number, chains: string[]): Promise<StoreLocation[]> {
  const q = `[out:json][timeout:25];nwr["shop"="supermarket"](around:6000,${lat},${lon});out center tags;`
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
  if (!res.ok) throw new Error('OpenStreetMap is busy')
  const body = await res.json() as { elements: { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] }
  return body.elements.flatMap(el => {
    const t = el.tags ?? {}
    const label = (t.brand ?? t.name ?? '').toLowerCase()
    const chain = CHAINS.find(c => c.osm.some(o => label.startsWith(o.toLowerCase())))
    const la = el.lat ?? el.center?.lat, lo = el.lon ?? el.center?.lon
    if (!chain || (chains.length && !chains.includes(chain.id)) || la === undefined || lo === undefined) return []
    return [{ chain: chain.id, name: t.name ?? chain.name, lat: la, lon: lo, address: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ') }]
  })
}

export function Stores() {
  const { user, update, stores, dealsFor } = useStore()
  const [live, setLive] = useState<StoreLocation[] | null>(null)
  const [liveErr, setLiveErr] = useState<string | null>(null)
  const [onlyDeals, setOnlyDeals] = useState(true)
  const [locState, setLocState] = useState<'idle' | 'asking' | 'denied'>('idle')
  const mapEl = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)

  const all = useMemo(() => {
    const saved = stores?.stores ?? []
    const usable = saved.length && user.location && stores?.center && km(stores.center, user.location) < 3 ? saved : (live ?? saved)
    return usable.filter(s => user.chains.length === 0 || user.chains.includes(s.chain))
  }, [stores, live, user.location, user.chains])

  // Fetch live if the saved list is missing or from somewhere else.
  useEffect(() => {
    const loc = user.location
    if (!loc) return
    const savedOk = stores?.stores.length && stores.center && km(stores.center, loc) < 3
    if (savedOk || live) return
    liveStores(loc.lat, loc.lon, user.chains).then(setLive).catch(() => setLiveErr('Couldn’t load stores from OpenStreetMap. Try again later.'))
  }, [user.location, stores, live, user.chains])

  const dealCount = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const w of user.watchlist) for (const d of dealsFor(w.id)) {
      const list = m.get(d.chain) ?? []
      if (!list.includes(w.id)) list.push(w.id)
      m.set(d.chain, list)
    }
    return m
  }, [user.watchlist, dealsFor])

  const origin = user.location ?? TORONTO
  const rows = all
    .map(s => ({ s, d: km(origin, s), deals: dealCount.get(s.chain)?.length ?? 0 }))
    .filter(r => !onlyDeals || r.deals > 0)
    .sort((a, b) => a.d - b.d)
    .slice(0, 40)

  useEffect(() => {
    if (!mapEl.current || map.current) return
    map.current = L.map(mapEl.current, { zoomControl: true, attributionControl: true }).setView([origin.lat, origin.lon], 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current)
    layer.current = L.layerGroup().addTo(map.current)
    return () => { map.current?.remove(); map.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const g = layer.current
    if (!g || !map.current) return
    g.clearLayers()
    if (user.location) L.marker([user.location.lat, user.location.lon], { icon: L.divIcon({ className: '', html: '<div class="you"></div>', iconSize: [16, 16] }), keyboard: false, title: 'You' }).addTo(g)
    for (const { s, deals } of rows) {
      const initials = (CHAIN_BY_ID[s.chain]?.name ?? s.name).split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
      const m = L.marker([s.lat, s.lon], {
        icon: L.divIcon({ className: '', html: `<div class="pin ${deals ? 'deal' : ''}"><span>${initials}</span></div>`, iconSize: [30, 30], iconAnchor: [15, 36], popupAnchor: [0, -34] }),
        title: s.name,
      })
      m.bindPopup(`<strong>${escapeHtml(s.name)}</strong><br>${s.address ? escapeHtml(s.address) + '<br>' : ''}${deals ? `${deals} of your items on sale` : 'No deals on your list'}`)
      m.addTo(g)
    }
    if (rows.length) {
      const b = L.latLngBounds(rows.slice(0, 8).map(r => [r.s.lat, r.s.lon] as [number, number]))
      if (user.location) b.extend([user.location.lat, user.location.lon])
      map.current.fitBounds(b, { padding: [32, 32], maxZoom: 15 })
    }
  }, [rows, user.location])

  const askLocation = () => {
    if (!navigator.geolocation) { setLocState('denied'); return }
    setLocState('asking')
    navigator.geolocation.getCurrentPosition(
      p => { update(u => ({ ...u, location: { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) } })); setLive(null); setLocState('idle') },
      () => setLocState('denied'), { timeout: 15000, maximumAge: 600000 })
  }

  return (
    <div className="page wide">
      <header className="ph">
        <div>
          <h1>Stores near you</h1>
          <p className="sub">Darker pins have deals on your list this week.</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={askLocation} disabled={locState === 'asking'}>
          <Icon name="locate" size={16} />{locState === 'asking' ? 'Finding you…' : user.location ? 'Update location' : 'Use my location'}
        </button>
      </header>

      {!user.location && (
        <div className="banner info">
          <span className="grow">{locState === 'denied' ? 'Location is blocked for this site. Allow it in your browser settings to see distances.' : 'Share your location to see the closest stores and distances. It’s saved only to your list.'}</span>
        </div>
      )}
      {liveErr && <div className="banner">{liveErr}</div>}

      <div className="map" ref={mapEl} role="region" aria-label="Map of grocery stores" />

      <div className="section-head" style={{ marginTop: 24 }}>
        <h2>{onlyDeals ? 'Stores with your deals' : 'All nearby stores'}</h2>
        <div className="chips">
          <button className="chip" aria-pressed={onlyDeals} onClick={() => setOnlyDeals(true)}>With deals</button>
          <button className="chip" aria-pressed={!onlyDeals} onClick={() => setOnlyDeals(false)}>All</button>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="empty"><h2>No stores to show yet</h2><p>{user.location ? 'Store locations load after the next daily scan.' : 'Share your location to find stores around you.'}</p></div>
      ) : (
        <div className="group">
          {rows.map(({ s, d, deals }) => (
            <div className="row" key={`${s.lat},${s.lon}`}>
              <div className="grow">
                <div className="title">{s.name}</div>
                <div className="meta">{[user.location ? kmLabel(d) : null, s.address].filter(Boolean).join(', ')}</div>
                {deals > 0 && <div className="meta" style={{ color: 'var(--basil-ink)', fontWeight: 600 }}>{deals} of your items on sale</div>}
              </div>
              <a className="btn btn-secondary btn-sm" href={directionsUrl(s.lat, s.lon, s.name)} target="_blank" rel="noreferrer">Directions</a>
            </div>
          ))}
        </div>
      )}
      <p style={{ color: 'var(--ink-3)', fontSize: 'var(--t-13)', marginTop: 16 }}>Store locations from OpenStreetMap contributors.</p>
    </div>
  )
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
