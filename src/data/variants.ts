// Narrowing a food down to what the person actually buys: a kind ("Extra lean") and/or a brand ("Quaker").
// A kind matches when its flyer name contains any `any` phrase and none of its `not` phrases.
import { CATALOG_BY_ID, type CategoryId } from './catalog.ts'
import { hasWords, normalize } from './match.ts'
import type { WatchEntry } from './types.ts'

export interface Variant { label: string; any: string[]; not?: string[] }

const v = (label: string, any?: string[], not?: string[]): Variant => ({ label, any: any ?? [label.toLowerCase()], not })
const ORGANIC = v('Organic')
const HALAL = v('Halal')

const BY_ITEM: Record<string, Variant[]> = {
  'ground-beef': [v('Extra lean'), v('Lean', ['lean'], ['extra lean']), v('Medium'), v('Regular'), v('Grass-fed', ['grass fed', 'grass-fed'])],
  'lean-ground-beef': [v('Extra lean'), v('Lean', ['lean'], ['extra lean'])],
  'ground-chicken': [v('Extra lean'), v('Lean', ['lean'], ['extra lean'])],
  'ground-turkey': [v('Extra lean'), v('Lean', ['lean'], ['extra lean'])],
  'ground-pork': [v('Extra lean'), v('Lean', ['lean'], ['extra lean']), v('Regular')],
  'chicken-breasts': [v('Boneless skinless', ['boneless']), v('Bone-in', ['bone in', 'bone-in']), v('Air-chilled', ['air chilled', 'air-chilled']), v('Raised without antibiotics', ['without antibiotics', 'raised without']), ORGANIC, HALAL],
  'chicken-thighs': [v('Boneless skinless', ['boneless']), v('Bone-in', ['bone in', 'bone-in']), v('Air-chilled', ['air chilled', 'air-chilled']), v('Raised without antibiotics', ['without antibiotics', 'raised without']), ORGANIC, HALAL],
  'chicken-wings': [v('Fresh', ['fresh'], ['frozen']), v('Frozen')],
  'whole-chicken': [v('Air-chilled', ['air chilled', 'air-chilled']), ORGANIC, HALAL],
  'eggs': [v('Large', ['large'], ['extra large']), v('Extra large'), v('Free run', ['free run', 'free-run']), v('Free range', ['free range', 'free-range']), v('Omega-3', ['omega 3', 'omega-3', 'omega']), v('Brown'), ORGANIC],
  'milk': [v('Skim', ['skim', '0%']), v('1%', ['1%']), v('2%', ['2%']), v('Homogenized', ['homogenized', 'homo', '3 25%', 'whole']), v('Ultrafiltered', ['ultrafiltered', 'fine filtered', 'fine-filtered', 'microfiltered']), ORGANIC],
  'greek-yogurt': [v('Plain'), v('Vanilla'), v('Fruit', ['fruit', 'strawberry', 'blueberry', 'peach', 'raspberry', 'mango']), v('0% fat', ['0%', 'fat free']), v('High protein', ['protein', 'pro'])],
  'plain-yogurt': [v('0% fat', ['0%', 'fat free']), v('2%', ['2%']), v('Balkan'), ORGANIC],
  'butter': [v('Salted', ['salted'], ['unsalted']), v('Unsalted')],
  'cheddar-cheese': [v('Mild'), v('Medium'), v('Old', ['old', 'aged', 'sharp']), v('Block', ['block', 'brick']), v('Shredded')],
  'mozzarella': [v('Block', ['block', 'brick']), v('Shredded'), v('Fresh', ['fresh', 'bocconcini', 'fior di latte'])],
  'cream-cheese': [v('Original', ['original', 'plain']), v('Light')],
  'sour-cream': [v('Regular', ['14%', 'regular']), v('Light', ['light', '5%'])],
  'cottage-cheese': [v('1%', ['1%']), v('2%', ['2%']), v('4%', ['4%'])],
  'bacon': [v('Regular', ['regular', 'original']), v('Thick cut', ['thick']), v('Turkey bacon', ['turkey']), v('Centre cut', ['centre cut', 'center cut'])],
  'sausages': [v('Breakfast'), v('Italian'), v('Chicken')],
  'salmon-fillets': [v('Atlantic'), v('Sockeye'), v('Coho'), v('Fresh', ['fresh'], ['frozen']), v('Frozen')],
  'shrimp': [v('Raw', ['raw', 'uncooked']), v('Cooked'), v('Peeled', ['peeled', 'deveined'])],
  'canned-tuna': [v('Flaked'), v('Solid'), v('Chunk', ['chunk']), v('Light', ['light']), v('White', ['white', 'albacore'])],
  'sliced-bread': [v('White'), v('Whole wheat', ['whole wheat', '100% whole']), v('Multigrain', ['multigrain', 'grain']), v('Sourdough')],
  'tortillas': [v('Flour'), v('Corn'), v('Whole wheat', ['whole wheat'])],
  'white-rice': [v('Jasmine'), v('Basmati'), v('Long grain', ['long grain']), v('Calrose', ['calrose', 'sushi'])],
  'pasta-any-short': [v('Whole wheat', ['whole wheat']), v('Gluten-free', ['gluten free', 'gluten-free'])],
  'spaghetti': [v('Whole wheat', ['whole wheat']), v('Gluten-free', ['gluten free', 'gluten-free'])],
  'rice-cakes': [v('Plain', ['plain', 'lightly salted', 'unsalted']), v('Flavoured', ['caramel', 'cheddar', 'chocolate', 'apple', 'white cheddar', 'ketchup', 'bbq', 'sweet chili']), v('Minis', ['mini', 'minis']), v('Dipped')],
  'coffee-ground': [v('Ground', ['ground']), v('Whole bean', ['whole bean', 'beans']), v('Dark roast', ['dark']), v('Medium roast', ['medium']), v('Decaf', ['decaf'])],
  'coffee-pods': [v('Dark roast', ['dark']), v('Medium roast', ['medium']), v('Decaf', ['decaf'])],
  'tea': [v('Black', ['black', 'orange pekoe']), v('Green'), v('Herbal', ['herbal', 'chamomile', 'peppermint'])],
  'orange-juice': [v('No pulp', ['no pulp', 'pulp free']), v('Some pulp', ['some pulp', 'pulp'], ['no pulp'])],
  'potatoes': [v('Russet'), v('Yellow', ['yellow', 'yukon']), v('Red'), v('Mini', ['mini', 'baby', 'creamer'])],
  'apples': [v('Gala'), v('Honeycrisp'), v('McIntosh', ['mcintosh']), v('Ambrosia'), v('Granny Smith', ['granny smith']), v('Fuji'), ORGANIC],
  'tomatoes': [v('On the vine', ['on the vine', 'vine']), v('Roma'), v('Beefsteak'), ORGANIC],
  'bell-peppers': [v('Red'), v('Yellow'), v('Orange'), v('Green'), v('Mini', ['mini', 'snacking'])],
  'onions': [v('Yellow', ['yellow', 'cooking']), v('Sweet', ['sweet', 'vidalia', 'spanish']), v('White')],
  'peanut-butter': [v('Smooth', ['smooth', 'creamy']), v('Crunchy', ['crunchy', 'chunky']), v('Natural', ['natural'])],
  'cereal': [v('Low sugar', ['less sugar', 'no sugar', 'low sugar']), v('Whole grain', ['whole grain'])],
  'firm-tofu': [v('Firm', ['firm'], ['extra firm']), v('Extra firm', ['extra firm']), ORGANIC],
  'potato-chips': [v('Regular', ['original', 'regular', 'plain', 'lightly salted']), v('Kettle', ['kettle']), v('Baked')],
  'sparkling-water': [v('Unflavoured', ['unflavoured', 'plain', 'original']), v('Flavoured', ['lime', 'lemon', 'grapefruit', 'cherry', 'mango', 'flavour'])],
  'olive-oil': [v('Extra virgin', ['extra virgin']), v('Light', ['light'])],
  'frozen-fries': [v('Straight cut', ['straight', 'superfries']), v('Crinkle cut', ['crinkle']), v('Shoestring'), v('Sweet potato', ['sweet potato'])],
  'chicken-broth': [v('Low sodium', ['low sodium', 'reduced sodium', 'no salt', 'less salt']), v('Regular', ['regular', 'original'])],
  'hummus': [v('Original', ['original', 'classic', 'plain']), v('Roasted red pepper', ['red pepper']), v('Garlic')],
  'oat-milk': [v('Original'), v('Unsweetened'), v('Barista')],
  'almond-milk': [v('Original'), v('Unsweetened'), v('Vanilla')],
  'soy-milk': [v('Original'), v('Unsweetened'), v('Vanilla')],
  'bagels': [v('Plain', ['plain', 'original']), v('Everything'), v('Whole wheat', ['whole wheat', 'multigrain']), v('Sesame')],
  'strawberries': [ORGANIC],
  'blueberries': [ORGANIC],
  'bananas': [ORGANIC],
}

const BY_CATEGORY: Partial<Record<CategoryId, Variant[]>> = {
  'produce-veg': [ORGANIC],
  'produce-fruit': [ORGANIC],
  meat: [ORGANIC, HALAL],
  dairy: [ORGANIC, v('Lactose free', ['lactose free', 'lactose-free'])],
}

export function variantsFor(itemId: string): Variant[] {
  const own = BY_ITEM[itemId] ?? []
  const cat = CATALOG_BY_ID[itemId]?.category
  const extra = (cat && BY_CATEGORY[cat]) ?? []
  return [...own, ...extra.filter(e => !own.some(o => o.label === e.label))]
}

/** Brands commonly found in Ontario grocery flyers. `any` holds the spellings flyers use. */
export const BRANDS: { name: string; any: string[] }[] = [
  ['Quaker'], ['Oikos'], ['Danone'], ['Liberté', 'liberte'], ['Astro'], ['Activia'], ['Iögo', 'iogo'], ['Olympic'], ['Chobani'], ['Skotidakis'],
  ['Neilson'], ['Natrel'], ['Lactantia'], ['Sealtest'], ['Beatrice'], ['Gay Lea', 'gaylea'], ['Fairlife'], ['Lactaid'],
  ['Black Diamond'], ['Kraft'], ['Cracker Barrel'], ['Armstrong'], ['Balderson'], ['Philadelphia'], ['Président', 'president'], ['Saputo'], ['Tre Stelle'],
  ['PC', 'pc', "president's choice", 'presidents choice'], ['No Name', 'no name'], ['Compliments'], ['Irresistibles', 'irresistible'], ['Selection'], ['Great Value'], ['Our Finest'], ['Farm Boy'], ["Longo's", 'longos'],
  ['Maple Leaf'], ['Schneiders'], ['Janes'], ['Prime'], ['Burns'], ['Lilydale'], ['Butterball'], ['Sufra'], ['Yorkshire Valley'], ['Mina'],
  ['High Liner'], ['Clover Leaf'], ['Gold Seal'], ['Rio Mare'], ['Ocean\u2019s', "ocean's", 'oceans'],
  ["Dempster's", 'dempsters', "dempster's"], ['Wonder'], ['Villaggio'], ['Ace'], ["Stonemill", 'stonemill'], ['Silver Hills'], ['Country Harvest'], ["Ben's Original", "ben's", 'bens original', "uncle ben's"],
  ['Catelli'], ['Barilla'], ['Primo'], ['Unico'], ['Italpasta'], ['Mr. Noodles', 'mr noodles', 'mr noodle'], ['Nissin'], ['Nongshim'], ['Indomie'],
  ['Heinz'], ["Hellmann's", 'hellmanns', "hellmann's"], ["French's", 'frenchs', "french's"], ['Kikkoman'], ['Lee Kum Kee'], ['VH'], ['Bertolli'], ['Colavita'], ['Mazola'], ['Crisco'],
  ["Kellogg's", 'kelloggs', "kellogg's"], ['General Mills'], ['Cheerios'], ['Post'], ['Nature Valley'], ['Kind'], ['Fibre One', 'fiber one'], ['Special K'], ['Rice Krispies'], ['Nature\u2019s Path', "nature's path", 'natures path'],
  ['Christie'], ['Dare'], ["Lay's", 'lays', "lay's"], ['Ruffles'], ['Doritos'], ['Old Dutch'], ['Tostitos'], ['Kettle Brand', 'kettle brand'], ['Pringles'], ['Ritz'], ['Triscuit'], ['Galil'], ['Kirkland Signature', 'kirkland'],
  ['Coca-Cola', 'coca cola', 'coke'], ['Pepsi'], ['Tropicana'], ['Oasis'], ['Minute Maid'], ['Bubly'], ['Perrier'], ['San Pellegrino', 'pellegrino'], ['Montellier'], ['Eska'],
  ['Nescafé', 'nescafe'], ['Maxwell House'], ['Tim Hortons'], ['Starbucks'], ['Folgers'], ['Kicking Horse'], ['Lavazza'], ['Red Rose'], ['Tetley'], ['Twinings'],
  ['Becel'], ['Imperial'], ['Silk'], ['Alpro'], ['So Good'], ['Earth\u2019s Own', "earth's own", 'earths own'], ['Blue Diamond'], ['Sunrise'], ['Beyond Meat'], ['Yves'],
  ['McCain'], ['Cavendish'], ['Delissio'], ["Dr. Oetker", 'dr oetker'], ['Stouffer\u2019s', "stouffer's", 'stouffers'], ['Swanson'], ['Campbell\u2019s', "campbell's", 'campbells'], ['Prego'], ['Classico'], ['Ragu'], ["Hunt's", 'hunts', "hunt's"], ['Aylmer'], ['Del Monte'], ['Green Giant'],
  ['Dole'], ['Chiquita'], ['Sunkist'], ["Driscoll's", 'driscolls', "driscoll's"], ['Zespri'], ["Mott's", 'motts', "mott's"], ['Burnbrae'], ['Gray Ridge'], ['Naturegg'], ['Golden Valley'],
  ['Lantic'], ['Redpath'], ['Robin Hood'], ['Five Roses'], ['Fleischmann\u2019s', "fleischmann's"], ['Club House', 'clubhouse'], ['Skippy'], ['Kraft Dinner'], ['Smucker\u2019s', "smucker's", 'smuckers'],
  ['Chapman\u2019s', "chapman's", 'chapmans'], ['Häagen-Dazs', 'haagen dazs', 'haagen-dazs'], ['Breyers'], ['Kawartha'], ['Nutella'], ['Lindt'], ['Cadbury'], ['Ferrero'],
].map(([name, ...rest]) => ({ name, any: rest.length ? rest : [name.toLowerCase()] }))

/** The brand printed in a flyer product name, if it's one we know. */
const BY_LENGTH = BRANDS.flatMap(b => b.any.map(a => ({ name: b.name, a }))).sort((x, y) => y.a.length - x.a.length)
export function brandOf(productName: string): string | null {
  const n = normalize(productName)
  return BY_LENGTH.find(x => hasWords(n, x.a))?.name ?? null
}

const brandSpellings = (name: string) => BRANDS.find(b => b.name.toLowerCase() === name.toLowerCase())?.any ?? [name.toLowerCase()]

export const hasPicks = (w: Pick<WatchEntry, 'types' | 'brands'>) => !!(w.types?.length || w.brands?.length)

/** Does this flyer product fit the kinds and brands the person picked? No picks means everything fits. */
export function matchesPicks(productName: string, w: Pick<WatchEntry, 'id' | 'types' | 'brands'>): boolean {
  const n = normalize(productName)
  if (w.types?.length) {
    const vs = variantsFor(w.id).filter(x => w.types!.includes(x.label))
    const ok = vs.some(x => x.any.some(a => hasWords(n, a)) && !(x.not ?? []).some(a => hasWords(n, a)))
    if (vs.length && !ok) return false
  }
  if (w.brands?.length && !w.brands.some(b => brandSpellings(b).some(a => hasWords(n, a)))) return false
  return true
}

/** "Extra lean, Quaker" or "" when nothing is picked. */
export const picksLabel = (w: Pick<WatchEntry, 'types' | 'brands'>) => [...(w.types ?? []), ...(w.brands ?? [])].join(', ')

/** Extra flyer searches for the picks, so the specific product is found even when the plain search returns many others. */
export function pickQueries(w: Pick<WatchEntry, 'id' | 'types' | 'brands'>, base: string): string[] {
  const out: string[] = []
  for (const b of w.brands ?? []) out.push(`${brandSpellings(b)[0]} ${base}`)
  for (const t of w.types ?? []) {
    const x = variantsFor(w.id).find(vv => vv.label === t)
    const phrase = x?.any[0]
    if (phrase && /^[a-z]/.test(phrase) && !base.includes(phrase)) out.push(`${phrase} ${base}`)
  }
  return out
}
