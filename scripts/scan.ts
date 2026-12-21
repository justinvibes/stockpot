// Daily flyer scan. Runs in GitHub Actions (node --experimental-strip-types scripts/scan.ts).
//
// Reads data/user.json, searches this week's flyers near the user's postal code for every item on
// their watchlist, keeps only grocery chains they selected and products that really match the item,
// and writes data/deals.json and data/history.json. Store locations are refreshed into
// data/stores.json when the postal code changes or the list is older than 30 days.
//
// Flyer data comes from Flipp's public flyer search, the same feed that powers most Canadian
// flyer apps. It is unofficial and can change; when it does, the scan writes ok:false with a
// message the app shows instead of silently showing stale deals.

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { CATALOG_BY_ID, type CatalogItem } from '../src/data/catalog.ts'
import { matchesItem, tidyName } from '../src/data/match.ts'
import { matchesPicks, pickQueries } from '../src/data/variants.ts'
import { chainForMerchant, CHAINS, DEFAULT_CHAINS } from '../src/data/stores.ts'
import type { Deal, DealsFile, HistoryFile, StoresFile, UserData, WatchEntry } from '../src/data/types.ts'

const DATA = new URL('../data/', import.meta.url)
const UA = 'Stockpot/1.0 (personal grocery deal tracker)'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

const readJson = <T>(name: string, fallback: T): T => {
  const p = new URL(name, DATA)
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : fallback
}
const writeJson = (name: string, value: unknown) =>
  writeFileSync(new URL(name, DATA), JSON.stringify(value, null, 1) + '\n')

const postal = (s: string) => s.replace(/\s+/g, '').toUpperCase()
const POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/

function itemFor(w: WatchEntry): CatalogItem | null {
  if (CATALOG_BY_ID[w.id]) return CATALOG_BY_ID[w.id]
  if (w.queries?.length) return { id: w.id, name: w.name ?? w.id, category: 'other', queries: w.queries, exclude: [] }
  return null
}

// ---- Flyer feed -------------------------------------------------------------------------------

interface FlippItem {
  id?: number | string
  flyer_item_id?: number | string
  name?: string
  merchant_name?: string
  merchant?: string
  current_price?: number | string | null
  price?: number | string | null
  original_price?: number | string | null
  pre_price_text?: string | null
  post_price_text?: string | null
  sale_story?: string | null
  valid_from?: string
  valid_to?: string
  clean_image_url?: string | null
  clipping_image_url?: string | null
}

async function searchFlyers(code: string, query: string): Promise<FlippItem[]> {
  const url = `https://backflipp.wishabi.com/flipp/items/search?locale=en-ca&postal_code=${encodeURIComponent(code)}&q=${encodeURIComponent(query)}`
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`)
      if (!res.ok) throw new Error(`HTTP ${res.status} for "${query}"`)
      const body = (await res.json()) as { items?: FlippItem[] }
      return Array.isArray(body.items) ? body.items : []
    } catch (e) {
      if (attempt === 3) throw e
      await sleep(1500 * attempt)
    }
  }
  return []
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : null
}

function toDeal(raw: FlippItem, itemId: string, chainId: string): Deal | null {
  const name = tidyName(raw.name ?? '')
  if (!name) return null
  const price = num(raw.current_price ?? raw.price)
  // Loyalty-points promos with no shelf price aren't deals on the item itself.
  if (price === null && /\b(pts|points)\b/i.test(raw.sale_story ?? '')) return null
  const pre = (raw.pre_price_text ?? '').trim()
  const post = (raw.post_price_text ?? '').trim()
  const postL = post.toLowerCase()
  let unit = ''
  let perLb: number | null = null
  // Units sit at the start of the text: "/LB", "lb $19.82/kg", "/kg", "/100 g". "/pkg" is not a kilogram.
  if (/^(\/|per\s*)?\s*lb\b/.test(postL)) { unit = '/lb'; perLb = price }
  else if (/^(\/|per\s*)?\s*kg\b/.test(postL)) { unit = '/kg'; perLb = price ? +(price / 2.20462).toFixed(2) : null }
  else if (/^(\/|per\s*)?\s*100\s*g\b/.test(postL)) { unit = '/100 g'; perLb = price ? +(price * 4.53592).toFixed(2) : null }
  else if (/\bea/.test(postL)) unit = 'ea'
  // "2 for $5" style: pre text holds the quantity
  const multi = pre.match(/(\d+)\s*(?:\/|for)/i)
  const priceText = price === null ? (raw.sale_story ?? '').trim() || 'See flyer'
    : multi ? `${multi[1]} for $${price.toFixed(2)}` : `$${price.toFixed(2)}`
  const was = num(raw.original_price)
  return {
    key: String(raw.flyer_item_id ?? raw.id ?? `${chainId}-${name}`),
    item: itemId,
    name,
    chain: chainId,
    merchant: (raw.merchant_name ?? raw.merchant ?? '').trim(),
    price: multi && price ? +(price / Number(multi[1])).toFixed(2) : price,
    priceText,
    unit,
    perLb,
    was: was && price && was > price ? was : null,
    story: (raw.sale_story ?? '').trim(),
    validFrom: raw.valid_from ?? '',
    validTo: raw.valid_to ?? '',
    image: raw.clean_image_url ?? raw.clipping_image_url ?? null,
  }
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

const compareDeals = (a: Deal, b: Deal) => {
  const pa = a.perLb ?? a.price ?? Infinity
  const pb = b.perLb ?? b.price ?? Infinity
  return pa - pb
}

// ---- Store locations (OpenStreetMap) --------------------------------------------------------

async function refreshStores(user: UserData) {
  const existing = readJson<StoresFile>('stores.json', { postalCode: '', center: null, updatedAt: null, stores: [] })
  const fresh = existing.updatedAt && Date.now() - Date.parse(existing.updatedAt) < 30 * 864e5
  const loc = user.location
  const sameSpot = existing.center && loc && Math.abs(existing.center.lat - loc.lat) + Math.abs(existing.center.lon - loc.lon) < 0.01
  if (fresh && sameSpot && existing.stores.length && existing.allChains) return
  try {
    let lat: number, lon: number
    if (loc) ({ lat, lon } = loc)
    else {
      // No saved location: fall back to the postal area. OpenStreetMap knows few full Canadian codes.
      const q = new URLSearchParams({ q: `${postal(user.postalCode).slice(0, 3)}, Ontario, Canada`, format: 'json', limit: '1' })
      const geo = (await (await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'User-Agent': UA } })).json()) as { lat: string; lon: string }[]
      if (!geo[0]) throw new Error('Could not place this postal code on the map. Set your location in the app.')
      lat = +geo[0].lat; lon = +geo[0].lon
    }
    const query = `[out:json][timeout:60];nwr["shop"="supermarket"](around:9000,${lat},${lon});out center tags;`
    let res: Response | null = null
    for (let attempt = 1; attempt <= 3 && !res?.ok; attempt++) {
      try {
        res = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
        })
      } catch { await sleep(5000 * attempt) }
    }
    if (!res?.ok) throw new Error('OpenStreetMap store search is unavailable right now')
    const body = (await res.json()) as { elements: { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] }
    const stores = body.elements.flatMap(el => {
      const t = el.tags ?? {}
      const label = t.brand ?? t.name ?? ''
      const chain = CHAINS.find(c => c.osm.some(o => label.toLowerCase().startsWith(o.toLowerCase())))
      const la = el.lat ?? el.center?.lat, lo = el.lon ?? el.center?.lon
      if (!chain || la === undefined || lo === undefined) return []
      const address = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ')
      return [{ chain: chain.id, name: t.name ?? chain.name, lat: la, lon: lo, address }]
    })
    writeJson('stores.json', { postalCode: user.postalCode, center: { lat, lon }, updatedAt: new Date().toISOString(), allChains: true, stores } satisfies StoresFile)
    console.log(`Stores: ${stores.length} within 9 km`)
  } catch (e) {
    console.warn('Store lookup failed, keeping the previous list:', (e as Error).message)
  }
}

// ---- Main ------------------------------------------------------------------------------------

async function main() {
  const user = readJson<UserData | null>('user.json', null)
  if (!user?.postalCode || !POSTAL_RE.test(postal(user.postalCode))) {
    console.log('No full postal code yet (e.g. M5V 2T6). Finish setup in the app first.')
    return
  }
  const chains = user.chains.length ? user.chains : DEFAULT_CHAINS
  const code = postal(user.postalCode)
  const entries = user.watchlist.map(w => ({ w, item: itemFor(w) })).filter((x): x is { w: WatchEntry; item: CatalogItem } => !!x.item)
  const now = Date.now()
  const out: DealsFile = { scannedAt: new Date().toISOString(), postalCode: user.postalCode, ok: true, items: {} }
  let failures = 0

  for (const { w, item } of entries) {
    const found = new Map<string, Deal>()
    // Searches for the person's picks ("extra lean ground beef", "quaker rice cake") go first.
    const queries = [...new Set([...pickQueries(w, item.queries[0]), ...item.queries.slice(0, 3)])].slice(0, 5)
    for (const q of queries) {
      try {
        const raw = await searchFlyers(code, q)
        for (const r of raw) {
          const chain = chainForMerchant(r.merchant_name ?? r.merchant ?? '')
          if (!chain || !chains.includes(chain.id)) continue
          if (!matchesItem(r.name ?? '', item)) continue
          if (r.valid_to && Date.parse(r.valid_to) < now) continue
          const deal = toDeal(r, item.id, chain.id)
          // The same product often appears in several regional flyers of one chain.
          const dup = deal && `${deal.chain}|${normName(deal.name)}|${deal.price}`
          if (deal && dup && !found.has(dup)) found.set(dup, deal)
        }
      } catch (e) {
        failures++
        console.warn(`Search failed for "${q}":`, (e as Error).message)
      }
      await sleep(350)
    }
    // Keep the cheapest of what they picked, plus a few others for "Also show similar".
    const all = [...found.values()].sort(compareDeals)
    const picked = all.filter(d => matchesPicks(d.name, w))
    const others = all.filter(d => !matchesPicks(d.name, w))
    out.items[item.id] = [...picked.slice(0, 12), ...others.slice(0, picked.length === all.length ? 0 : 8)].sort(compareDeals)
    console.log(`${item.name}: ${out.items[item.id].length} deals`)
  }

  const searches = entries.reduce((n, { w, item }) => n + Math.min(5, new Set([...pickQueries(w, item.queries[0]), ...item.queries.slice(0, 3)]).size), 0)
  if (searches > 0 && failures === searches) {
    // Total failure: keep last week's deals visible but flag them.
    const prev = readJson<DealsFile>('deals.json', out)
    writeJson('deals.json', { ...prev, ok: false, message: 'The flyer feed could not be reached on the last scan. Deals below may be out of date.' })
    process.exitCode = 1
    return
  }
  writeJson('deals.json', out)

  // Price history: best price per item per day, last 26 weeks.
  const history = readJson<HistoryFile>('history.json', {})
  const today = out.scannedAt!.slice(0, 10)
  const cutoff = new Date(now - 182 * 864e5).toISOString().slice(0, 10)
  for (const [id, deals] of Object.entries(out.items)) {
    const w = entries.find(x => x.item.id === id)?.w
    const best = deals.find(d => d.price !== null && (!w || matchesPicks(d.name, w)))
    const list = (history[id] ?? []).filter(p => p.d !== today && p.d >= cutoff)
    if (best) list.push({ d: today, p: best.perLb ?? best.price!, u: best.perLb ? '/lb' : best.unit, c: best.chain })
    history[id] = list
  }
  writeJson('history.json', history)

  await refreshStores(user)
}

main().catch(e => { console.error(e); process.exitCode = 1 })
