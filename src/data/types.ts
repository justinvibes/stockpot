// Shapes of the JSON files kept in the repo's data/ folder.

export interface WatchEntry {
  id: string // catalog id, or custom-… for something the user typed
  name?: string // custom items only
  queries?: string[] // custom items only
  addedAt: string
  types?: string[] // only these kinds, e.g. ["Extra lean"] (labels from variants.ts)
  brands?: string[] // only these brands, e.g. ["Quaker"]
  similar?: boolean // when the picks above aren't on sale, still show other matches
}

export interface PantryEntry {
  id: string
  name?: string // custom items only
  addedAt: string
  low?: boolean // running low: suggest it on the list
}

export interface UserData {
  version: 1
  postalCode: string // full code, e.g. "M5V 2T6" (the flyer feed needs all six characters)
  location?: { lat: number; lon: number } // from the phone's location, for the store map
  chains: string[] // chain ids to include
  watchlist: WatchEntry[]
  pantry: PantryEntry[]
  staples: string[] // catalog ids the user always has (salt, oil…), never counted as missing
  savedRecipes: string[]
  hidden?: Record<string, string[]> // per item: flyer product names marked "not this product"
  updatedAt: string
}

export interface Deal {
  key: string // stable id from the flyer feed
  item: string // catalog id it matched
  name: string // product name as printed in the flyer
  chain: string // chain id
  merchant: string // merchant name as printed
  price: number | null // dollars
  priceText: string // e.g. "2 for $5", "$2.99"
  unit: string // e.g. "/lb", "ea", ""
  perLb: number | null // normalized price per lb when sold by weight
  was: number | null // regular price when the flyer gives one
  story: string // "SAVE $2", "Buy 2 get 1" …
  validFrom: string
  validTo: string
  image: string | null
}

export interface DealsFile {
  scannedAt: string | null
  postalCode: string
  ok: boolean
  message?: string
  items: Record<string, Deal[]>
}

export interface PricePoint { d: string; p: number; u: string; c: string }
export type HistoryFile = Record<string, PricePoint[]>

export interface StoreLocation {
  chain: string
  name: string
  lat: number
  lon: number
  address: string
}

export interface StoresFile {
  postalCode: string
  center: { lat: number; lon: number } | null
  updatedAt: string | null
  allChains?: boolean // every chain Stockpot knows, not only the ones picked at the time
  stores: StoreLocation[]
}

export const EMPTY_USER: UserData = {
  version: 1,
  postalCode: '',
  chains: [],
  watchlist: [],
  pantry: [],
  staples: ['salt', 'black-pepper', 'olive-oil', 'vegetable-canola-oil', 'white-sugar', 'all-purpose-flour'],
  savedRecipes: [],
  updatedAt: '',
}
