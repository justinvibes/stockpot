import type { CatalogItem } from './catalog.ts'

const GLOBAL_EXCLUDE = ['dog', 'cat food', 'cat treat', 'pet', 'kibble', 'litter', 'seed packet', 'shampoo', 'soap', 'candle', 'air freshener', 'lip balm']

export const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/[^a-z0-9'&%\- ]+/g, ' ').replace(/\s+/g, ' ').trim()

function tokenMatches(token: string, word: string) {
  if (token === word) return true
  if (token === word + 's' || token === word + 'es') return true
  if (word.endsWith('y') && token === word.slice(0, -1) + 'ies') return true
  if (word.endsWith('s') && token === word.slice(0, -1)) return true
  // Stems like "strawberr" or "blueberr" written deliberately in the catalog.
  if (word.length >= 5 && token.startsWith(word)) return true
  return false
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Whole-word (plural-tolerant) phrase test, so "dr" never matches "dried". */
export const hasWords = (n: string, phrase: string) => new RegExp(`(^| )${esc(normalize(phrase))}(s|es)?( |$)`).test(n)

function containsPhrase(tokens: string[], phrase: string) {
  const words = phrase.split(' ').filter(Boolean)
  return words.every(w => tokens.some(t => tokenMatches(t, w)))
}

/** Does a flyer product name describe this catalog item? */
export function matchesItem(flyerName: string, item: Pick<CatalogItem, 'queries' | 'exclude'>): boolean {
  const n = normalize(flyerName)
  const tokens = n.split(' ')
  if (GLOBAL_EXCLUDE.some(x => hasWords(n, x))) return false
  if (item.exclude.some(x => hasWords(n, x))) return false
  return item.queries.some(q => containsPhrase(tokens, normalize(q)))
}

const SMALL = new Set(['a', 'an', 'and', 'or', 'of', 'with', 'for', 'in', 'on', 'the', 'to', 'per'])
/** Flyers often shout ("FRESH ATLANTIC SALMON"). Turn shouted names into title case and leave the rest alone. */
export function tidyName(s: string): string {
  const t = s.replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim()
  const letters = t.replace(/[^A-Za-z]/g, '')
  const upper = letters.replace(/[^A-Z]/g, '').length
  if (letters.length < 4 || upper / letters.length < 0.7) return t
  return t.toLowerCase().replace(/[a-z][a-z'’]*/g, (w, i: number) =>
    i > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))
}
