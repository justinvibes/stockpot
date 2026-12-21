import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { useStore } from '../lib/store.tsx'
import { useNearbyStores } from '../lib/places.ts'
import { isDark, usePrefs } from '../lib/prefs.ts'
import { CHAIN_BADGE } from '../data/stores.ts'
import type { StoreLocation } from '../data/types.ts'
import { Icon } from '../components/Icon.tsx'
import { PriceTag, ProductThumb, StoreBadge, chainName } from '../components/ui.tsx'
import { directionsUrl, go, km, kmLabel, plural } from '../lib/util.ts'
import type { Row } from './Deals.tsx'

const TORONTO = { lat: 43.6532, lon: -79.3832 }
// CARTO's free basemaps (OpenStreetMap data): quiet styles that keep the pins readable, light and dark.
const TILES = {
  light: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
  dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
}
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'

export function DealMap({ rows }: { rows: Row[] }) {
  const { user, update } = useStore()
  const prefs = usePrefs()
  const { stores, error } = useNearbyStores()
  const [selected, setSelected] = useState<StoreLocation | null>(null)
  const [locState, setLocState] = useState<'idle' | 'asking' | 'denied'>('idle')
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const tiles = useRef<L.TileLayer | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)

  // Foods on sale at each chain.
  const byChain = useMemo(() => {
    const m = new Map<string, Row[]>()
    for (const r of rows) for (const c of new Set(r.deals.map(d => d.chain))) m.set(c, [...(m.get(c) ?? []), r])
    return m
  }, [rows])

  const origin = user.location ?? TORONTO
  const near = useMemo(() => stores.map(s => ({ s, d: km(origin, s), n: byChain.get(s.chain)?.length ?? 0 }))
    .sort((a, b) => a.d - b.d).slice(0, 60), [stores, origin, byChain])

  useEffect(() => {
    if (!el.current || map.current) return
    map.current = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([origin.lat, origin.lon], 13)
    L.control.zoom({ position: 'bottomright' }).addTo(map.current)
    layer.current = L.layerGroup().addTo(map.current)
    map.current.on('click', () => setSelected(null))
    return () => { map.current?.remove(); map.current = null; tiles.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!map.current) return
    tiles.current?.remove()
    tiles.current = L.tileLayer(isDark() ? TILES.dark : TILES.light, { maxZoom: 19, subdomains: 'abcd', attribution: ATTRIBUTION }).addTo(map.current)
  }, [prefs.theme])

  useEffect(() => {
    const g = layer.current
    if (!g || !map.current) return
    g.clearLayers()
    if (user.location) L.marker([user.location.lat, user.location.lon], { icon: L.divIcon({ className: '', html: '<div class="you"></div>', iconSize: [18, 18] }), keyboard: false, interactive: false }).addTo(g)
    for (const { s, n } of near) {
      const b = CHAIN_BADGE[s.chain]
      const html = `<div class="pin${n ? ' has' : ''}${selected === s ? ' on' : ''}" style="--pin:${b?.bg ?? '#5d6c65'};--pin-fg:${b?.fg ?? '#fff'}"><span>${b?.text ?? ''}</span>${n ? `<b>${n}</b>` : ''}</div>`
      L.marker([s.lat, s.lon], { icon: L.divIcon({ className: '', html, iconSize: [34, 34], iconAnchor: [17, 34] }), title: `${s.name}${n ? `, ${n} of your foods on sale` : ''}`, zIndexOffset: n ? 500 : 0 })
        .on('click', () => setSelected(s)).addTo(g)
    }
  }, [near, user.location, selected])

  // Fit the closest stores with deals (or the closest stores) once they arrive.
  const fitted = useRef(false)
  useEffect(() => {
    if (fitted.current || !map.current || !near.length) return
    const withDeals = near.filter(x => x.n).slice(0, 6)
    const pts = (withDeals.length ? withDeals : near.slice(0, 6)).map(x => [x.s.lat, x.s.lon] as [number, number])
    if (user.location) pts.push([user.location.lat, user.location.lon])
    map.current.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 })
    fitted.current = true
  }, [near, user.location])

  const askLocation = () => {
    if (!navigator.geolocation) { setLocState('denied'); return }
    setLocState('asking')
    navigator.geolocation.getCurrentPosition(
      p => { update(u => ({ ...u, location: { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) } })); setLocState('idle'); fitted.current = false },
      () => setLocState('denied'), { timeout: 15000, maximumAge: 600000 })
  }

  const sel = selected ? { s: selected, d: km(origin, selected), foods: byChain.get(selected.chain) ?? [] } : null

  return (
    <div className="map-wrap">
      <div className="map" ref={el} role="region" aria-label="Map of grocery stores near you" />
      {!user.location && (
        <div className="map-note">
          <span>{locState === 'denied' ? 'Location is blocked for this site. Allow it in your browser settings to see stores around you.' : 'Share your location to see the stores closest to you.'}</span>
          <button className="btn btn-primary btn-sm" onClick={askLocation} disabled={locState === 'asking'}><Icon name="locate" size={16} />{locState === 'asking' ? 'Finding you…' : 'Use my location'}</button>
        </div>
      )}
      {error && <div className="map-note"><span>Couldn’t load stores from OpenStreetMap. Try again later.</span></div>}

      {sel && (
        <div className="store-card" role="dialog" aria-label={sel.s.name}>
          <div className="store-card-head">
            <StoreBadge chain={sel.s.chain} size={32} />
            <div className="grow">
              <p className="title">{sel.s.name}</p>
              <p className="meta">{[user.location ? kmLabel(sel.d) : null, sel.s.address].filter(Boolean).join(', ')}</p>
            </div>
            <button className="icon-btn" onClick={() => setSelected(null)} aria-label="Close"><Icon name="close" /></button>
          </div>
          {sel.foods.length ? (
            <div className="store-card-list">
              {sel.foods.map(r => {
                const d = r.deals.find(x => x.chain === sel.s.chain)!
                return (
                  <button key={r.id} className="row link compact" onClick={() => go(`deals/${r.id}`)}>
                    <ProductThumb src={d.image} itemId={r.id} size={36} />
                    <span className="grow"><span className="title">{r.name}</span><span className="meta trunc">{d.name}</span></span>
                    <PriceTag deal={d} size="sm" />
                  </button>
                )
              })}
            </div>
          ) : <p className="meta" style={{ padding: '0 16px 12px' }}>None of your foods are on sale at {chainName(sel.s.chain)} this week.</p>}
          <a className="btn btn-primary btn-block" href={directionsUrl(sel.s.lat, sel.s.lon, sel.s.name)} target="_blank" rel="noreferrer"><Icon name="stores" size={18} />Directions</a>
        </div>
      )}

      <p className="map-legend">
        <span><i className="dot-has" />Has your deals</span><span><i className="dot-none" />Other stores</span>
        {near.length > 0 && <span>{plural(near.filter(x => x.n).length, 'store')} with deals nearby</span>}
      </p>
    </div>
  )
}
