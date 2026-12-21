import { useMemo, useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { RECIPES, RECIPE_BY_ID } from '../data/recipes.ts'
import { CHAIN_BY_ID } from '../data/stores.ts'
import { fitRecipe, type RecipeFit } from '../lib/recipes.ts'
import { Icon } from '../components/Icon.tsx'
import { CheckRow, FilterButton, PriceTag, RadioRow, Segmented, Sheet, Slider, Switch, toast } from '../components/ui.tsx'
import { FoodIcon } from '../components/FoodIcon.tsx'
import { PantryView } from './Pantry.tsx'
import { go, itemName, itemOf } from '../lib/util.ts'
import type { Deal } from '../data/types.ts'

interface CookFilters {
  sort: 'match' | 'quick' | 'protein' | 'light'
  meal: 'any' | 'breakfast' | 'lunch' | 'dinner'
  vegetarian: boolean
  saved: boolean
  maxTime: number
  maxKcal: number
  minProtein: number
  maxCarbs: number
  maxFat: number
}
// The top of each slider means "any".
const LIMITS = { maxTime: [5, 60, 5], maxKcal: [200, 800, 50], minProtein: [0, 50, 5], maxCarbs: [10, 100, 10], maxFat: [10, 50, 5] } as const
const DEFAULT_FILTERS: CookFilters = { sort: 'match', meal: 'any', vegetarian: false, saved: false, maxTime: 60, maxKcal: 800, minProtein: 0, maxCarbs: 100, maxFat: 50 }
const SORTS: [CookFilters['sort'], string, string][] = [
  ['match', 'Best match', 'Uses your pantry'],
  ['quick', 'Quickest', 'Shortest first'],
  ['protein', 'Most protein', 'Per serving'],
  ['light', 'Fewest calories', 'Per serving'],
]
const FKEY = 'stockpot.cookFilters'
const loadFilters = (): CookFilters => { try { return { ...DEFAULT_FILTERS, ...JSON.parse(localStorage.getItem(FKEY) ?? '{}') } } catch { return DEFAULT_FILTERS } }

function activeFilterCount(f: CookFilters) {
  return (f.sort !== 'match' ? 1 : 0) + (f.meal !== 'any' ? 1 : 0) + (f.vegetarian ? 1 : 0) + (f.saved ? 1 : 0)
    + (f.maxTime < LIMITS.maxTime[1] ? 1 : 0) + (f.maxKcal < LIMITS.maxKcal[1] ? 1 : 0) + (f.minProtein > 0 ? 1 : 0)
    + (f.maxCarbs < LIMITS.maxCarbs[1] ? 1 : 0) + (f.maxFat < LIMITS.maxFat[1] ? 1 : 0)
}

function applyFilters(fits: RecipeFit[], f: CookFilters, saved: string[]) {
  const out = fits.filter(({ recipe: r, macros: m }) =>
    (f.meal === 'any' || r.meal === f.meal) && (!f.vegetarian || r.tags.includes('vegetarian')) && (!f.saved || saved.includes(r.id))
    && (f.maxTime >= LIMITS.maxTime[1] || r.minutes <= f.maxTime) && (f.maxKcal >= LIMITS.maxKcal[1] || m.kcal <= f.maxKcal)
    && m.protein >= f.minProtein && (f.maxCarbs >= LIMITS.maxCarbs[1] || m.carbs <= f.maxCarbs) && (f.maxFat >= LIMITS.maxFat[1] || m.fat <= f.maxFat))
  const byMatch = (a: RecipeFit, b: RecipeFit) => a.missing.length - b.missing.length || b.haveCount / b.needCount - a.haveCount / a.needCount
  return out.sort((a, b) => f.sort === 'quick' ? a.recipe.minutes - b.recipe.minutes || byMatch(a, b)
    : f.sort === 'protein' ? b.macros.protein - a.macros.protein
    : f.sort === 'light' ? a.macros.kcal - b.macros.kcal
    : byMatch(a, b))
}

/** The cheapest current deal for each missing ingredient, from the user's tracked items. */
function useSaleLookup() {
  const { user, dealsFor } = useStore()
  return useMemo(() => {
    const m = new Map<string, Deal>()
    for (const w of user.watchlist) { const d = dealsFor(w.id)[0]; if (d) m.set(w.id, d) }
    return m
  }, [user.watchlist, dealsFor])
}

export function Cook({ param }: { param?: string }) {
  const { user } = useStore()
  const tab = param === 'pantry' ? 'pantry' : 'recipes'
  const recipeId = param && param !== 'pantry' ? param : undefined
  const [picked, setPicked] = useState<Set<string>>(() => new Set(JSON.parse(sessionStorage.getItem('stockpot.picked') ?? '[]') as string[]))
  const [filters, setFiltersState] = useState<CookFilters>(loadFilters)
  const [filterOpen, setFilterOpen] = useState(false)
  const sale = useSaleLookup()
  const pantry = useMemo(() => new Set(user.pantry.map(p => p.id)), [user.pantry])
  const staples = useMemo(() => new Set(user.staples), [user.staples])
  const usedInRecipes = useMemo(() => new Set(RECIPES.flatMap(r => r.ingredients.map(i => i.id))), [])
  const trayItems = user.pantry.filter(p => usedInRecipes.has(p.id))

  const setFilters = (f: CookFilters) => { setFiltersState(f); localStorage.setItem(FKEY, JSON.stringify(f)) }
  const pick = (id: string) => setPicked(prev => {
    const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id)
    sessionStorage.setItem('stockpot.picked', JSON.stringify([...n])); return n
  })
  const clearPicked = () => { setPicked(new Set()); sessionStorage.removeItem('stockpot.picked') }

  const allFits = useMemo(() => RECIPES
    .filter(r => [...picked].every(id => r.ingredients.some(i => i.id === id)))
    .map(r => fitRecipe(r, pantry, staples)), [picked, pantry, staples])
  const fits = applyFilters(allFits, filters, user.savedRecipes)
  const active = activeFilterCount(filters)
  const ready = fits.filter(f => f.missing.length === 0)
  const close = fits.filter(f => f.missing.length > 0 && f.missing.length <= 2)
  const rest = fits.filter(f => f.missing.length > 2)
  const open = recipeId ? RECIPE_BY_ID[recipeId] : undefined

  return (
    <div className={`page${tab === 'recipes' ? ' wide' : ''}`}>
      <header className="ph">
        <div><h1>Cook</h1></div>
      </header>
      <Segmented label="Cook" value={tab} onChange={v => go(v === 'pantry' ? 'cook/pantry' : 'cook')} options={[
        { value: 'recipes', label: 'Recipes' },
        { value: 'pantry', label: <>Pantry <span className="seg-n num">{user.pantry.length}</span></> },
      ]} />

      {tab === 'pantry' ? <PantryView onFindRecipes={id => { setPicked(new Set([id])); sessionStorage.setItem('stockpot.picked', JSON.stringify([id])); go('cook') }} /> : (
        <>
          <section className="combine" aria-labelledby="combine">
            <div className="section-head">
              <h2 id="combine" className="sub-head">What can I make with…</h2>
              {picked.size > 0 && <button className="btn btn-quiet btn-sm" onClick={clearPicked}>Clear</button>}
            </div>
            {trayItems.length === 0 ? (
              <p className="hint">Add food to your <button className="linkish" onClick={() => go('cook/pantry')}>pantry</button>, then pick a few here to see what they make together.</p>
            ) : (
              <div className="ing-scroller" role="group" aria-label="Pantry ingredients">
                {trayItems.map(p => (
                  <button key={p.id} className="ing-tile" aria-pressed={picked.has(p.id)} onClick={() => pick(p.id)}>
                    <FoodIcon id={p.id} size={44} />
                    <span>{itemOf(p).name}</span>
                    <span className="tick" aria-hidden="true"><Icon name="check" size={12} /></span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <div className="toolbar">
            <p className="result-count"><span className="num">{fits.length}</span> {fits.length === 1 ? 'recipe' : 'recipes'}{picked.size ? ` with ${[...picked].map(id => itemOf({ id }).name.toLowerCase()).join(' and ')}` : ''}</p>
            <FilterButton count={active} onClick={() => setFilterOpen(true)} />
          </div>

          {fits.length === 0 && (
            <div className="empty">
              <h2>No recipes match</h2>
              <p>Try picking fewer ingredients, or loosen the filters.</p>
              <button className="btn btn-secondary" onClick={() => { clearPicked(); setFilters(DEFAULT_FILTERS) }}>Show all recipes</button>
            </div>
          )}
          {filters.sort === 'match' ? (
            <>
              <RecipeGroup title="Ready to cook" hint="You have everything, apart from kitchen basics." fits={ready} sale={sale} />
              <RecipeGroup title="Almost there" hint="Missing one or two things." fits={close} sale={sale} />
              <RecipeGroup title={ready.length + close.length ? 'Needs a shop' : 'All recipes'} hint="" fits={rest} sale={sale} />
            </>
          ) : <RecipeGroup title="" hint="" fits={fits} sale={sale} />}

          <p className="fine" style={{ marginTop: 40, maxWidth: '70ch' }}>
            Recipes are adapted from the linked publishers. Follow the link for their full method and reader reviews. Macros are estimated per serving from ingredient weights using USDA and Health Canada nutrient data.
          </p>
        </>
      )}

      {filterOpen && <CookFilterSheet filters={filters} allFits={allFits} saved={user.savedRecipes} onApply={f => { setFilters(f); setFilterOpen(false) }} onClose={() => setFilterOpen(false)} />}
      {open && <RecipeSheet fit={fitRecipe(open, pantry, staples)} sale={sale} onClose={() => go(tab === 'pantry' ? 'cook/pantry' : 'cook')} />}
    </div>
  )
}

function CookFilterSheet({ filters, allFits, saved, onApply, onClose }: { filters: CookFilters; allFits: RecipeFit[]; saved: string[]; onApply: (f: CookFilters) => void; onClose: () => void }) {
  const [f, setF] = useState(filters)
  const set = (patch: Partial<CookFilters>) => setF(prev => ({ ...prev, ...patch }))
  const count = applyFilters(allFits, f, saved).length
  const any = (v: number, top: number, text: string) => v >= top ? 'Any' : text
  return (
    <Sheet title="Filter recipes" onClose={onClose} footer={<>
      <button className="btn btn-quiet" onClick={() => setF(DEFAULT_FILTERS)}>Reset</button>
      <button className="btn btn-primary grow" onClick={() => onApply(f)} disabled={count === 0}>{count ? `Show ${count} ${count === 1 ? 'recipe' : 'recipes'}` : 'No recipes match'}</button>
    </>}>
      <fieldset className="fs">
        <legend>Sort by</legend>
        <div className="group">{SORTS.map(([k, label, hint]) => <RadioRow key={k} name="rsort" checked={f.sort === k} onChange={() => set({ sort: k })} meta={hint}>{label}</RadioRow>)}</div>
      </fieldset>
      <fieldset className="fs">
        <legend>Meal</legend>
        <Segmented label="Meal" value={f.meal} onChange={v => set({ meal: v })} options={[
          { value: 'any', label: 'Any' }, { value: 'breakfast', label: 'Breakfast' }, { value: 'lunch', label: 'Lunch' }, { value: 'dinner', label: 'Dinner' }]} />
      </fieldset>
      <fieldset className="fs">
        <legend>Time and nutrition <span className="legend-hint">per serving</span></legend>
        <div className="group sliders">
          <Slider label="Ready in" value={f.maxTime} min={LIMITS.maxTime[0]} max={LIMITS.maxTime[1]} step={LIMITS.maxTime[2]} onChange={v => set({ maxTime: v })} format={v => any(v, LIMITS.maxTime[1], `${v} min or less`)} />
          <Slider label="Calories" value={f.maxKcal} min={LIMITS.maxKcal[0]} max={LIMITS.maxKcal[1]} step={LIMITS.maxKcal[2]} onChange={v => set({ maxKcal: v })} format={v => any(v, LIMITS.maxKcal[1], `Up to ${v}`)} />
          <Slider label="Protein" value={f.minProtein} min={LIMITS.minProtein[0]} max={LIMITS.minProtein[1]} step={LIMITS.minProtein[2]} onChange={v => set({ minProtein: v })} format={v => v === 0 ? 'Any' : `At least ${v} g`} />
          <Slider label="Carbs" value={f.maxCarbs} min={LIMITS.maxCarbs[0]} max={LIMITS.maxCarbs[1]} step={LIMITS.maxCarbs[2]} onChange={v => set({ maxCarbs: v })} format={v => any(v, LIMITS.maxCarbs[1], `Up to ${v} g`)} />
          <Slider label="Fat" value={f.maxFat} min={LIMITS.maxFat[0]} max={LIMITS.maxFat[1]} step={LIMITS.maxFat[2]} onChange={v => set({ maxFat: v })} format={v => any(v, LIMITS.maxFat[1], `Up to ${v} g`)} />
        </div>
      </fieldset>
      <fieldset className="fs">
        <legend>More</legend>
        <div className="group">
          <Switch checked={f.vegetarian} onChange={v => set({ vegetarian: v })} label="Vegetarian" icon={<Icon name="leaf" />} />
          <Switch checked={f.saved} onChange={v => set({ saved: v })} label="Saved recipes only" icon={<Icon name="bookmark" />} />
        </div>
      </fieldset>
    </Sheet>
  )
}

function RecipeGroup({ title, hint, fits, sale }: { title: string; hint: string; fits: RecipeFit[]; sale: Map<string, Deal> }) {
  if (!fits.length) return null
  return (
    <section className="section">
      {title && <h2 className="sub-head">{title} <span className="count num">{fits.length}</span></h2>}
      {hint && <p className="hint">{hint}</p>}
      <div className="recipes">
        {fits.map(f => <RecipeCard key={f.recipe.id} fit={f} sale={sale} />)}
      </div>
    </section>
  )
}

function Meter({ fit, sale }: { fit: RecipeFit; sale: Map<string, Deal> }) {
  const req = fit.recipe.ingredients.map((ing, k) => ({ ing, st: fit.states[k] })).filter(x => x.st !== 'optional')
  return (
    <div className="meter" aria-hidden="true">
      {req.map(({ ing, st }, k) => <i key={k} className={st === 'missing' && sale.has(ing.id) ? 'sale' : st === 'missing' ? '' : st} />)}
    </div>
  )
}

function RecipeCard({ fit, sale }: { fit: RecipeFit; sale: Map<string, Deal> }) {
  const r = fit.recipe
  const missingOnSale = fit.missing.filter(id => sale.has(id))
  const label = fit.missing.length === 0 ? 'You have everything'
    : `Missing ${fit.missing.slice(0, 3).map(id => itemName(id).toLowerCase()).join(', ')}${fit.missing.length > 3 ? ` and ${fit.missing.length - 3} more` : ''}`
  const icons = [...new Set(r.ingredients.filter(i => !i.optional).map(i => i.id))].slice(0, 5)
  return (
    <button className="rcard" onClick={() => go(`cook/${r.id}`)}>
      <div className="rcard-top">
        <div className="rcard-icons" aria-hidden="true">{icons.map(id => <FoodIcon key={id} id={id} size={30} />)}</div>
        <span className="time-badge"><Icon name="clock" size={14} />{r.minutes} min</span>
      </div>
      <div>
        <h3>{r.title}</h3>
        <p className="src">{r.source.name}{r.source.rating ? `, rated ${r.source.rating} by ${r.source.votes} cooks` : ''}. Serves {r.serves}.</p>
      </div>
      <div>
        <Meter fit={fit} sale={sale} />
        <p className="meter-label">
          <span><strong className="num">{fit.haveCount} of {fit.needCount}</strong> ingredients</span>
          {missingOnSale.length > 0 && <span className="on-sale">{missingOnSale.length} on sale</span>}
        </p>
        <p className="fine trunc">{label}</p>
      </div>
      <Macros m={fit.macros} />
    </button>
  )
}

function Macros({ m }: { m: RecipeFit['macros'] }) {
  return (
    <div className="macros">
      <div><b>{m.kcal}</b><small>Calories</small></div>
      <div><b>{m.protein}g</b><small>Protein</small></div>
      <div><b>{m.carbs}g</b><small>Carbs</small></div>
      <div><b>{m.fat}g</b><small>Fat</small></div>
    </div>
  )
}

function RecipeSheet({ fit, sale, onClose }: { fit: RecipeFit; sale: Map<string, Deal>; onClose: () => void }) {
  const { user, update } = useStore()
  const r = fit.recipe
  const m = fit.macros
  const saved = user.savedRecipes.includes(r.id)
  const [cooking, setCooking] = useState(false)
  const pantryUsed = r.ingredients.filter((_, k) => fit.states[k] === 'have').map(i => i.id)
  const [useUp, setUseUp] = useState<Set<string>>(new Set())
  const kcalP = m.protein * 4, kcalC = m.carbs * 4, kcalF = m.fat * 9
  const total = kcalP + kcalC + kcalF || 1
  const notListed = fit.missing.filter(id => !user.watchlist.some(w => w.id === id))

  const addMissing = () => {
    update(u => ({ ...u, watchlist: [...u.watchlist, ...notListed.map(id => ({ id, addedAt: new Date().toISOString() }))] }))
    toast(`Added ${notListed.length} ${notListed.length === 1 ? 'item' : 'items'} to your list`)
  }
  const finishCooking = () => {
    update(u => ({ ...u, pantry: u.pantry.filter(p => !useUp.has(p.id)) }))
    setCooking(false)
    toast(useUp.size ? `Nice. Removed ${useUp.size} used-up ${useUp.size === 1 ? 'item' : 'items'} from your pantry.` : 'Nice. Enjoy!')
  }

  return (
    <Sheet title={r.title} onClose={onClose} actions={
      <button className="icon-btn" aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save recipe'}
        onClick={() => update(u => ({ ...u, savedRecipes: saved ? u.savedRecipes.filter(x => x !== r.id) : [...u.savedRecipes, r.id] }))}
        style={saved ? { color: 'var(--basil)' } : undefined}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true"><path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1Z" /></svg>
      </button>
    }>
      <p style={{ color: 'var(--ink-2)', maxWidth: '60ch' }}>{r.blurb}</p>
      <div className="facts" style={{ margin: '12px 0 16px' }}>
        <span><Icon name="clock" size={15} />{r.minutes} min</span>
        <span><Icon name="people" size={15} />Serves {r.serves}</span>
        <a href={r.source.url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
          {r.source.name}{r.source.rating ? ` (${r.source.rating}, ${r.source.votes} ratings)` : ''}<Icon name="external" size={14} />
        </a>
      </div>

      <div className="macro-panel">
        <p className="label" style={{ marginBottom: 10 }}>Per serving</p>
        <Macros m={m} />
        <div className="energy" role="img" aria-label={`Energy from protein ${Math.round(kcalP / total * 100)}%, carbs ${Math.round(kcalC / total * 100)}%, fat ${Math.round(kcalF / total * 100)}%`}>
          <span className="p" style={{ width: `${kcalP / total * 100}%` }} />
          <span className="c" style={{ width: `${kcalC / total * 100}%` }} />
          <span className="f" style={{ width: `${kcalF / total * 100}%` }} />
        </div>
        <p className="legend">
          <span><i style={{ background: 'var(--basil)' }} />Protein {Math.round(kcalP / total * 100)}%</span>
          <span><i style={{ background: '#8fb9a3' }} />Carbs {Math.round(kcalC / total * 100)}%</span>
          <span><i style={{ background: 'var(--tag-edge)' }} />Fat {Math.round(kcalF / total * 100)}%</span>
          <span>of calories. Estimated, excludes optional items.</span>
        </p>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Ingredients</h2>
          <span style={{ fontSize: 'var(--t-13)', color: 'var(--ink-3)' }} className="num">{fit.haveCount} of {fit.needCount} on hand</span>
        </div>
        <ul className="ings">
          {r.ingredients.map((ing, k) => {
            const st = fit.states[k]
            const d = st === 'missing' || st === 'optional' ? sale.get(ing.id) : undefined
            return (
              <li key={k} className={st}>
                <span className="dot"><Icon name="check" size={14} /></span>
                <div className="grow">
                  <div>{ing.text}</div>
                  <div className="status">
                    {st === 'have' ? 'In your pantry' : st === 'staple' ? 'Kitchen basic' : st === 'optional' ? 'Optional' : 'You need this'}
                    {d && <>, on sale at {CHAIN_BY_ID[d.chain]?.name}</>}
                  </div>
                </div>
                {d && <PriceTag deal={d} size="sm" />}
              </li>
            )
          })}
        </ul>
        {notListed.length > 0 && (
          <button className="btn btn-secondary" style={{ marginTop: 8 }} onClick={addMissing}><Icon name="plus" size={18} />Add {notListed.length} missing to my list</button>
        )}
      </section>

      <section className="section">
        <h2>Method</h2>
        <ol className="steps">{r.steps.map((s, k) => <li key={k}><span>{s}</span></li>)}</ol>
        <p style={{ fontSize: 'var(--t-13)', color: 'var(--ink-3)' }}>
          Summarized from <a href={r.source.url} target="_blank" rel="noreferrer">{r.source.name}</a>{r.source.note ? ` (${r.source.note.toLowerCase()})` : ''}. The original has photos, tips and reviews.
        </p>
      </section>

      <section className="section">
        {!cooking ? (
          <button className="btn btn-primary btn-block" onClick={() => { setUseUp(new Set()); setCooking(true) }}><Icon name="cook" size={18} />I cooked this</button>
        ) : (
          <div className="form-card">
            <div>
              <h3 style={{ fontSize: 'var(--t-16)', fontWeight: 700 }}>Anything used up?</h3>
              <p style={{ color: 'var(--ink-3)', fontSize: 'var(--t-15)' }}>Pick what’s gone so your pantry stays accurate.</p>
            </div>
            {pantryUsed.length === 0 ? <p style={{ color: 'var(--ink-3)' }}>None of these came from your pantry.</p> : (
              <div className="group">
                {pantryUsed.map(id => (
                  <CheckRow key={id} checked={useUp.has(id)} lead={<FoodIcon id={id} size={32} />}
                    onChange={on => setUseUp(p => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n })}>{itemName(id)}</CheckRow>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" onClick={finishCooking}>Done</button>
              <button className="btn btn-secondary" onClick={() => setCooking(false)}>Cancel</button>
            </div>
          </div>
        )}
      </section>
    </Sheet>
  )
}
