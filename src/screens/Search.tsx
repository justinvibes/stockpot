import { useMemo, useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { CATALOG, CATEGORIES, categoryName, customItem, type CatalogItem, type CategoryId } from '../data/catalog.ts'
import { RECIPES } from '../data/recipes.ts'
import { normalize } from '../data/match.ts'
import { macrosPerServing } from '../lib/recipes.ts'
import { Icon } from '../components/Icon.tsx'
import { FoodIcon } from '../components/FoodIcon.tsx'
import { PriceTag, ProductThumb, StoreBadge, chainName, searchCatalog, toast } from '../components/ui.tsx'
import { go, itemOf, plural } from '../lib/util.ts'
import { addToList } from './List.tsx'

/** One search for everything: foods to add, this week's deals, and recipes. With no search, browse by aisle. */
export function Search({ aisle }: { aisle?: string }) {
  const [q, setQ] = useState(() => sessionStorage.getItem('stockpot.q') ?? '')
  const setQuery = (v: string) => { setQ(v); sessionStorage.setItem('stockpot.q', v) }
  const cat = CATEGORIES.find(c => c.id === aisle)

  if (cat) return <Aisle id={cat.id} />

  return (
    <div className="page">
      <header className="ph"><div><h1>Search</h1></div></header>
      <div className="search big">
        <Icon name="search" />
        <input className="input" type="search" value={q} onChange={e => setQuery(e.target.value)} placeholder="Foods, deals or recipes" aria-label="Search foods, deals and recipes" autoComplete="off" enterKeyHint="search" />
      </div>
      {q.trim() ? <Results q={q.trim()} /> : (
        <section className="section">
          <h2 className="sub-head">Browse aisles</h2>
          <div className="aisles">
            {CATEGORIES.filter(c => c.id !== 'other').map(c => (
              <button key={c.id} className="aisle" onClick={() => go(`search/aisle/${c.id}`)}>
                <FoodIcon category={c.id} size={48} />
                <span className="name">{c.name}</span>
                <span className="n num">{CATALOG.filter(i => i.category === c.id).length}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Results({ q }: { q: string }) {
  const { user, dealsFor } = useStore()
  const n = normalize(q)
  const foods = searchCatalog(q, 6)
  const deals = useMemo(() => user.watchlist.flatMap(w => {
    const d = dealsFor(w.id)[0]
    if (!d) return []
    const name = itemOf(w).name
    return normalize(name).includes(n) || normalize(d.name).includes(n) ? [{ id: w.id, name, d }] : []
  }), [user.watchlist, dealsFor, n])
  const recipes = useMemo(() => RECIPES.filter(r => normalize(r.title).includes(n)
    || r.ingredients.some(i => normalize(itemOf({ id: i.id }).name).includes(n))).slice(0, 8), [n])
  // Offer a custom food only when no catalog name already has every word typed ("yogurt" → Plain yogurt).
  const exact = foods.some(f => { const words = normalize(f.name).split(' '); return n.split(' ').every(x => words.includes(x)) })

  return (
    <>
      {deals.length > 0 && (
        <section className="section tight">
          <h2 className="sub-head">On sale now <span className="count num">{deals.length}</span></h2>
          <div className="group">
            {deals.map(({ id, name, d }) => (
              <button key={id} className="row link" onClick={() => go(`deals/${id}`)}>
                <ProductThumb src={d.image} itemId={id} size={40} />
                <span className="grow"><span className="title">{name}</span><span className="meta store-line"><StoreBadge chain={d.chain} size={14} />{chainName(d.chain, d.merchant)}</span></span>
                <PriceTag deal={d} size="sm" />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="section tight">
        <h2 className="sub-head">Foods</h2>
        <div className="group">
          {foods.map(item => <FoodRow key={item.id} item={item} />)}
          {!exact && q.length >= 2 && <FoodRow item={customItem(q)} custom />}
        </div>
      </section>

      {recipes.length > 0 && (
        <section className="section tight">
          <h2 className="sub-head">Recipes <span className="count num">{recipes.length}</span></h2>
          <div className="group">
            {recipes.map(r => {
              const m = macrosPerServing(r)
              return (
                <button key={r.id} className="row link" onClick={() => go(`cook/${r.id}`)}>
                  <span className="recipe-dot"><Icon name="cook" size={18} /></span>
                  <span className="grow"><span className="title">{r.title}</span><span className="meta">{r.minutes} min, {m.kcal} cal, {m.protein} g protein</span></span>
                  <Icon name="chevron" size={18} className="chev" />
                </button>
              )
            })}
          </div>
        </section>
      )}
    </>
  )
}

function Aisle({ id }: { id: CategoryId }) {
  const items = CATALOG.filter(i => i.category === id)
  const [filter, setFilter] = useState('')
  const shown = filter ? items.filter(i => normalize(i.name).includes(normalize(filter))) : items
  return (
    <div className="page">
      <button className="back-link" onClick={() => go('search')}><Icon name="back" size={18} />Search</button>
      <header className="ph aisle-head">
        <FoodIcon category={id} size={56} />
        <div><h1>{categoryName(id)}</h1><p className="sub">{plural(items.length, 'food')}</p></div>
      </header>
      {items.length > 12 && (
        <div className="search" style={{ marginBottom: 12 }}>
          <Icon name="search" />
          <input className="input" type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder={`Filter ${categoryName(id).toLowerCase()}`} aria-label={`Filter ${categoryName(id)}`} />
        </div>
      )}
      <div className="group">{shown.map(item => <FoodRow key={item.id} item={item} />)}</div>
    </div>
  )
}

/** A food with buttons to put it on the shopping list or in the pantry. */
export function FoodRow({ item, custom }: { item: CatalogItem; custom?: boolean }) {
  const { user, update } = useStore()
  const onList = user.watchlist.some(w => w.id === item.id)
  const inPantry = user.pantry.some(p => p.id === item.id)
  const toggleList = () => {
    update(u => ({ ...u, watchlist: onList ? u.watchlist.filter(w => w.id !== item.id) : addToList(item)(u) }))
    toast(onList ? `${item.name} removed from your list` : `${item.name} added to your list`)
  }
  const togglePantry = () => {
    update(u => ({ ...u, pantry: inPantry ? u.pantry.filter(p => p.id !== item.id) : [...u.pantry, { id: item.id, ...(custom ? { name: item.name } : {}), addedAt: new Date().toISOString() }] }))
    toast(inPantry ? `${item.name} removed from your pantry` : `${item.name} added to your pantry`)
  }
  return (
    <div className="row food-row">
      <FoodIcon id={item.id} category={custom ? 'other' : undefined} size={40} />
      <span className="grow"><span className="title">{custom ? `“${item.name}”` : item.name}</span>{custom && <span className="meta">Not in the catalog. Flyers are searched for these words.</span>}</span>
      <div className="row-actions">
        <button className="mini-toggle" aria-pressed={onList} onClick={toggleList} aria-label={`${onList ? 'Remove from' : 'Add to'} list: ${item.name}`}>
          <Icon name={onList ? 'check' : 'plus'} size={14} />List
        </button>
        <button className="mini-toggle" aria-pressed={inPantry} onClick={togglePantry} aria-label={`${inPantry ? 'Remove from' : 'Add to'} pantry: ${item.name}`}>
          <Icon name={inPantry ? 'check' : 'plus'} size={14} />Pantry
        </button>
      </div>
    </div>
  )
}
