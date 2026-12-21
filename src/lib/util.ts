import { useEffect, useState } from 'react'
import { CATALOG_BY_ID, type CatalogItem } from '../data/catalog.ts'
import type { PricePoint, WatchEntry } from '../data/types.ts'

export const money = (n: number) => `$${n.toFixed(2)}`

const DAY = 864e5
const weekday = new Intl.DateTimeFormat('en-CA', { weekday: 'long' })
const shortDate = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' })
const time = new Intl.DateTimeFormat('en-CA', { hour: 'numeric', minute: '2-digit' })

/** "Ends today", "Ends Thursday", "Ends Jan 4" */
export function endsLabel(iso: string): string {
  if (!iso) return ''
  const end = new Date(iso)
  const now = new Date()
  const days = Math.floor((startOfDay(end) - startOfDay(now)) / DAY)
  if (days < 0) return 'Ended'
  if (days === 0) return 'Ends today'
  if (days === 1) return 'Ends tomorrow'
  if (days < 7) return `Ends ${weekday.format(end)}`
  return `Ends ${shortDate.format(end)}`
}
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

export function scannedLabel(iso: string | null): string {
  if (!iso) return 'Not scanned yet'
  const d = new Date(iso)
  const days = Math.floor((startOfDay(new Date()) - startOfDay(d)) / DAY)
  if (days === 0) return `Updated today at ${time.format(d)}`
  if (days === 1) return `Updated yesterday at ${time.format(d)}`
  return `Updated ${shortDate.format(d)}`
}

export function itemOf(w: WatchEntry | { id: string; name?: string }): CatalogItem {
  return CATALOG_BY_ID[w.id] ?? { id: w.id, name: w.name ?? w.id, category: 'other', queries: [], exclude: [] }
}
export const itemName = (id: string, fallback?: string) => CATALOG_BY_ID[id]?.name ?? fallback ?? id

/** Distance in km between two points. */
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371, r = Math.PI / 180
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}
export const kmLabel = (d: number) => d < 1 ? `${Math.round(d * 1000 / 50) * 50} m` : `${d.toFixed(1)} km`

/** Compares a price with the item's recent history: is this the lowest we've seen? */
export function historyNote(points: PricePoint[] | undefined, current: number | null, unit: string): string | null {
  if (!points || current === null) return null
  const same = points.filter(p => p.u === unit)
  if (same.length < 4) return null
  const weeks = Math.round((Date.now() - Date.parse(same[0].d)) / (7 * DAY))
  const min = Math.min(...same.map(p => p.p))
  if (current <= min) return `Lowest price in ${weeks} weeks`
  return null
}

export function useHashRoute(): string[] {
  const read = () => (location.hash.replace(/^#\/?/, '') || 'deals').split('/')
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
export const go = (path: string) => { location.hash = '/' + path }

export const POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i
export const formatPostal = (s: string) => {
  const c = s.replace(/\s+/g, '').toUpperCase()
  return c.length > 3 ? `${c.slice(0, 3)} ${c.slice(3, 6)}` : c
}

const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /Macintosh/.test(navigator.userAgent)

/** Directions open in Apple Maps on Apple devices and Google Maps everywhere else. */
export function directionsUrl(lat: number, lon: number, label: string) {
  if (isApple()) return `https://maps.apple.com/?daddr=${lat},${lon}&q=${encodeURIComponent(label)}&dirflg=d`
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`
}

/** "Good morning", "Good afternoon" or "Good evening" for the current hour. */
export function greeting(d = new Date()): string {
  const h = d.getHours()
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** "Checked today at 6:02 a.m." */
export function checkedLabel(iso: string | null): string {
  if (!iso) return 'Not checked yet'
  return scannedLabel(iso).replace(/^Updated/, 'Checked')
}

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
