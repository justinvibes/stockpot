// Grocery chains Stockpot scans in Ontario. `flipp` holds lowercase merchant names as they appear
// in the flyer feed; `osm` holds the brand names used on OpenStreetMap for store locations.
export interface Chain {
  id: string
  name: string
  flipp: string[]
  osm: string[]
  tier: 'discount' | 'regular' | 'specialty'
}

/** A small coloured badge stands in for each chain's logo: its initials on a colour close to its sign. */
export const CHAIN_BADGE: Record<string, { bg: string; fg: string; text: string }> = {
  nofrills: { bg: '#FFD400', fg: '#1A1A1A', text: 'NF' },
  foodbasics: { bg: '#00873E', fg: '#FFFFFF', text: 'FB' },
  freshco: { bg: '#6BB43F', fg: '#10240F', text: 'FC' },
  walmart: { bg: '#0071CE', fg: '#FFFFFF', text: 'W' },
  'giant-tiger': { bg: '#1E1E1E', fg: '#FDB913', text: 'GT' },
  superstore: { bg: '#D6232A', fg: '#FFFFFF', text: 'RC' },
  loblaws: { bg: '#F26B21', fg: '#1A1A1A', text: 'L' },
  metro: { bg: '#B5121B', fg: '#FFFFFF', text: 'M' },
  sobeys: { bg: '#0B6B3A', fg: '#FFFFFF', text: 'S' },
  fortinos: { bg: '#7A1F2B', fg: '#FFFFFF', text: 'Fo' },
  farmboy: { bg: '#F3901D', fg: '#1A1A1A', text: 'Boy' },
  longos: { bg: '#2F6F3E', fg: '#FFFFFF', text: 'Lo' },
  tnt: { bg: '#E60012', fg: '#FFFFFF', text: 'T&T' },
  adonis: { bg: '#00703C', fg: '#FFFFFF', text: 'A' },
  yig: { bg: '#E35205', fg: '#FFFFFF', text: 'YIG' },
  valumart: { bg: '#C8102E', fg: '#FFFFFF', text: 'VM' },
  foodland: { bg: '#D71920', fg: '#FFFFFF', text: 'FL' },
  'wholesale-club': { bg: '#00539B', fg: '#FFFFFF', text: 'WC' },
  'fiesta-farms': { bg: '#F7A21B', fg: '#1A1A1A', text: 'FF' },
  hmart: { bg: '#E4002B', fg: '#FFFFFF', text: 'H' },
  shoppers: { bg: '#CC0000', fg: '#FFFFFF', text: 'SDM' },
  costco: { bg: '#005DAA', fg: '#FFFFFF', text: 'C' },
}

export const CHAINS: Chain[] = [
  { id: 'nofrills', name: 'No Frills', flipp: ['no frills', 'nofrills'], osm: ['No Frills'], tier: 'discount' },
  { id: 'foodbasics', name: 'Food Basics', flipp: ['food basics'], osm: ['Food Basics'], tier: 'discount' },
  { id: 'freshco', name: 'FreshCo', flipp: ['freshco'], osm: ['FreshCo'], tier: 'discount' },
  { id: 'walmart', name: 'Walmart', flipp: ['walmart'], osm: ['Walmart', 'Walmart Supercentre'], tier: 'discount' },
  { id: 'giant-tiger', name: 'Giant Tiger', flipp: ['giant tiger'], osm: ['Giant Tiger'], tier: 'discount' },
  { id: 'superstore', name: 'Real Canadian Superstore', flipp: ['real canadian superstore', 'superstore'], osm: ['Real Canadian Superstore'], tier: 'discount' },
  { id: 'loblaws', name: 'Loblaws', flipp: ['loblaws', 'loblaw'], osm: ['Loblaws'], tier: 'regular' },
  { id: 'metro', name: 'Metro', flipp: ['metro'], osm: ['Metro'], tier: 'regular' },
  { id: 'sobeys', name: 'Sobeys', flipp: ['sobeys'], osm: ['Sobeys'], tier: 'regular' },
  { id: 'fortinos', name: "Fortinos", flipp: ['fortinos'], osm: ['Fortinos'], tier: 'regular' },
  { id: 'farmboy', name: 'Farm Boy', flipp: ['farm boy'], osm: ['Farm Boy'], tier: 'specialty' },
  { id: 'longos', name: "Longo's", flipp: ["longo's", 'longos'], osm: ["Longo's"], tier: 'specialty' },
  { id: 'tnt', name: 'T&T Supermarket', flipp: ['t&t supermarket', 't&t'], osm: ['T&T Supermarket', 'T&T'], tier: 'specialty' },
  { id: 'adonis', name: 'Adonis', flipp: ['adonis'], osm: ['Adonis'], tier: 'specialty' },
  { id: 'yig', name: 'Your Independent Grocer', flipp: ['your independent grocer'], osm: ['Your Independent Grocer'], tier: 'regular' },
  { id: 'valumart', name: 'Valu-Mart', flipp: ['valu-mart', 'valumart'], osm: ['Valu-mart', 'Valu-Mart'], tier: 'regular' },
  { id: 'foodland', name: 'Foodland', flipp: ['foodland'], osm: ['Foodland'], tier: 'regular' },
  { id: 'wholesale-club', name: 'Wholesale Club', flipp: ['wholesale club', 'wholesale club and club entrepôt'], osm: ['Wholesale Club'], tier: 'discount' },
  { id: 'fiesta-farms', name: 'Fiesta Farms', flipp: ['fiesta farms'], osm: ['Fiesta Farms'], tier: 'specialty' },
  { id: 'hmart', name: 'H Mart', flipp: ['h mart'], osm: ['H Mart'], tier: 'specialty' },
  { id: 'shoppers', name: 'Shoppers Drug Mart', flipp: ['shoppers drug mart'], osm: ['Shoppers Drug Mart'], tier: 'regular' },
  { id: 'costco', name: 'Costco', flipp: ['costco'], osm: ['Costco'], tier: 'regular' },
]

export const DEFAULT_CHAINS = ['nofrills', 'foodbasics', 'freshco', 'walmart', 'loblaws', 'metro', 'superstore', 'sobeys', 'yig', 'longos', 'farmboy', 'tnt', 'adonis']

export const CHAIN_BY_ID: Record<string, Chain> = Object.fromEntries(CHAINS.map(c => [c.id, c]))

/** Map a flyer merchant name to one of our chains, or null if it isn't a grocery chain we track. */
export function chainForMerchant(merchant: string): Chain | null {
  const m = merchant.toLowerCase().replace(/\s+/g, ' ').trim()
  // Exact names first, then a whole-word match ("Chalo FreshCo" is a FreshCo store).
  for (const c of CHAINS) if (c.flipp.includes(m)) return c
  for (const c of CHAINS)
    if (c.flipp.some(f => new RegExp(`(^|\\s)${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(m))) return c
  return null
}
