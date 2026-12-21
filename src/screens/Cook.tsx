import { useMemo, useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { RECIPES, RECIPE_BY_ID } from '../data/recipes.ts'
import { CHAIN_BY_ID } from '../data/stores.ts'
import { fitRecipe, type RecipeFit } from '../lib/recipes.ts'
import { Icon } from '../components/Icon.tsx'
import { PriceTag, Sheet, toast } from '../components/ui.tsx'
import { go, itemName, itemOf } from '../lib/util.ts'
import type { Deal } from '../data/types.ts'

const FILTERS = [
  ['all', 'All'], ['saved', 'Saved'], ['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'],
  ['high-protein', 'High protein'], ['vegetarian', 'Vegetarian'], ['quick', 'Under 30 min'],
] as const
type Filter = typeof FILTERS[number][0]

/** The cheapest current deal for each missing ingredient, from the user's tracked items. */
function useSaleLookup() {
  const { user, dealsFor } = useStore()
  return useMemo(() => {
    const m = new Map<string, Deal>()
    for (const w of user.watchlist) { const d = dealsFor(w.id)[0]; if (d) m.set(w.id, d) }
    return m
  }, [user.watchlist, dealsFor])
}

export function Cook({ recipeId }: { recipeId?: string }) {
  const { user } = useStore()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState<Filter>('all')
  const sale = useSaleLookup()
  const pantry = useMemo(() => new Set(user.pantry.map(p => p.id)), [user.pantry])
  const staples = useMemo(() => new Set(user.staples), [user.staples])
  const usedInRecipes = useMemo(() => new Set(RECIPES.flatMap(r => r.ingredients.map(i => i.id))), [])
  const trayItems = user.pantry.filter(p => usedInRecipes.has(p.id))

  const fits = useMemo(() => RECIPES
    .filter(r => [...picked].every(id => r.ingredients.some(i => i.id === id)))
    .filter(r => {
      if (filter === 'all') return true
      if (filter === 'saved') return user.savedRecipes.includes(r.id)
      if (filter === 'quick') return r.minutes <= 30
      if (filter === 'breakfast' || filter === 'lunch' || filter === 'dinner') return r.meal === filter
      return r.tags.includes(filter)
    })
    .map(r => fitRecipe(r, pantry, staples))
    .sort((a, b) => a.missing.length - b.missing.length || b.haveCount / b.needCount - a.haveCount / a.needCount),
  [picked, filter, pantry, staples, user.savedRecipes])

  const ready = fits.filter(f => f.missing.length === 0)
  const close = fits.filter(f => f.missing.length > 0 && f.missing.length <= 2)
  const rest = fits.filter(f => f.missing.length > 2)
  const open = recipeId ? RECIPE_BY_ID[recipeId] : undefined

  return (
    <div className="page wide">
      <header className="ph">
        <div>
          <h1>Cook</h1>
          <p className="sub">Recipes from trusted cooks, matched to what’s in your pantry.</p>
        </div>
      </header>

      <section aria-labelledby="combine">
        <div className="section-head" style={{ marginBottom: 8 }}>
          <h2 id="combine" style={{ fontSize: 'var(--t-16)' }}>Combine ingredients</h2>
          {picked.size > 0 && <button className="btn btn-quiet btn-sm" onClick={() => setPicked(new Set())}>Clear</button>}
        </div>
        {trayItems.length === 0 ? (
          <p style={{ color: 'var(--ink-3)', fontSize: 'var(--t-15)' }}>
            Add food to your <button className="linkish" style={{ color: 'var(--basil)' }} onClick={() => go('pantry')}>pantry</button>, then pick a few here to see what they make together.
          </p>
        ) : (
          <div className="tray" role="group" aria-label="Pantry ingredients">
            {trayItems.map(p => {
              const on = picked.has(p.id)
              return (
                <button key={p.id} className="ing-chip" aria-pressed={on}
                  onClick={() => setPicked(prev => { const n = new Set(prev); if (on) n.delete(p.id); else n.add(p.id); return n })}>
                  {on && <Icon name="check" size={14} />}{itemOf(p).name}
                </button>
              )
            })}
          </div>
        )}
      </section>

      <div className="chips" role="group" aria-label="Filter recipes" style={{ margin: '24px 0 4px' }}>
        {FILTERS.map(([k, label]) => <button key={k} className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>)}
      </div>

      {fits.length === 0 && (
        <div className="empty" style={{ marginTop: 20 }}>
          <h2>No recipes use all of those</h2>
          <p>Try picking fewer ingredients, or a different filter.</p>
          <button className="btn btn-secondary" onClick={() => { setPicked(new Set()); setFilter('all') }}>Show all recipes</button>
        </div>
      )}
      <RecipeGroup title="Ready to cook" hint="You have everything, apart from staples." fits={ready} sale={sale} />
      <RecipeGroup title="Almost there" hint="Missing one or two things." fits={close} sale={sale} />
      <RecipeGroup title={ready.length + close.length ? 'Needs a shop' : 'All recipes'} hint="" fits={rest} sale={sale} />

      <p style={{ color: 'var(--ink-3)', fontSize: 'var(--t-13)', marginTop: 40, maxWidth: '70ch' }}>
        Recipes are adapted from the linked publishers. Follow the link for their full method and reader reviews. Macros are estimated per serving from ingredient weights using USDA and Health Canada nutrient data.
      </p>

      {open && <RecipeSheet fit={fitRecipe(open, pantry, staples)} sale={sale} onClose={() => go('cook')} />}
    </div>
  )
}

function RecipeGroup({ title, hint, fits, sale }: { title: string; hint: string; fits: RecipeFit[]; sale: Map<string, Deal> }) {
  if (!fits.length) return null
  return (
    <section className="section">
      <h2>{title} <span style={{ color: 'var(--ink-3)', fontWeight: 500 }} className="num">{fits.length}</span></h2>
      {hint && <p className="hint">{hint}</p>}
      <div className="recipes" style={{ marginTop: hint ? 0 : 12 }}>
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
  return (
    <button className="rcard" onClick={() => go(`cook/${r.id}`)}>
      <div>
        <h3>{r.title}</h3>
        <p className="src">{r.source.name}{r.source.rating ? `, rated ${r.source.rating} by ${r.source.votes} cooks` : ''}</p>
      </div>
      <div className="facts">
        <span><Icon name="clock" size={15} />{r.minutes} min</span>
        <span><Icon name="people" size={15} />Serves {r.serves}</span>
      </div>
      <div>
        <Meter fit={fit} sale={sale} />
        <p className="meter-label">
          <span><strong className="num">{fit.haveCount} of {fit.needCount}</strong> ingredients</span>
          {missingOnSale.length > 0 && <span style={{ color: 'var(--warn-ink)' }}>{missingOnSale.length} on sale</span>}
        </p>
        <p style={{ fontSize: 'var(--t-13)', color: 'var(--ink-3)', marginTop: 2 }} className="trunc">{label}</p>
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
                    {st === 'have' ? 'In your pantry' : st === 'staple' ? 'Staple' : st === 'optional' ? 'Optional' : 'You need this'}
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
              <div className="tray">
                {pantryUsed.map(id => {
                  const on = useUp.has(id)
                  return <button key={id} className="ing-chip" aria-pressed={on} onClick={() => setUseUp(p => { const n = new Set(p); if (on) n.delete(id); else n.add(id); return n })}>{on && <Icon name="check" size={14} />}{itemName(id)}</button>
                })}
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
