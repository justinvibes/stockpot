import { useMemo } from 'react'
import { useStore } from '../lib/store.tsx'
import { CATEGORIES, CATALOG_BY_ID, type CatalogItem, type CategoryId } from '../data/catalog.ts'
import { CHAIN_BY_ID } from '../data/stores.ts'
import { Icon } from '../components/Icon.tsx'
import { CatalogPicker, toast } from '../components/ui.tsx'
import { go, itemOf, money } from '../lib/util.ts'

function byCategory<T extends { id: string; name?: string }>(entries: T[]) {
  const groups = new Map<CategoryId, { entry: T; item: CatalogItem }[]>()
  for (const e of entries) {
    const item = itemOf(e)
    const g = groups.get(item.category) ?? []
    g.push({ entry: e, item })
    groups.set(item.category, g)
  }
  return CATEGORIES.filter(c => groups.has(c.id)).map(c => ({
    cat: c, rows: groups.get(c.id)!.sort((a, b) => a.item.name.localeCompare(b.item.name)),
  }))
}

export function ListScreen() {
  const { user, update, dealsFor } = useStore()
  const selected = useMemo(() => new Set(user.watchlist.map(w => w.id)), [user.watchlist])
  const lowNotListed = user.pantry.filter(p => p.low && !selected.has(p.id))

  const toggle = (item: CatalogItem, add: boolean) => {
    if (add) {
      update(u => ({ ...u, watchlist: [...u.watchlist, { id: item.id, addedAt: new Date().toISOString(), ...(item.id.startsWith('custom-') ? { name: item.name, queries: item.queries } : {}) }] }))
      toast(`${item.name} added. Deals show after the next scan.`)
    } else remove(item.id, item.name)
  }
  const remove = (id: string, name: string) => {
    const prev = user.watchlist
    update(u => ({ ...u, watchlist: u.watchlist.filter(w => w.id !== id) }))
    toast({ text: `${name} removed`, action: { label: 'Undo', run: () => update(u => ({ ...u, watchlist: prev })) } })
  }

  return (
    <div className="page">
      <header className="ph">
        <div>
          <h1>My list</h1>
          <p className="sub">The foods you buy. Stockpot only checks flyers for these.</p>
        </div>
      </header>

      <CatalogPicker selected={selected} onToggle={toggle} browse={false} />

      {lowNotListed.length > 0 && (
        <div className="banner info" style={{ marginTop: 16 }}>
          <Icon name="low" />
          <span className="grow">Running low in your pantry: {lowNotListed.map(p => itemOf(p).name).join(', ')}.</span>
          <button className="linkish" onClick={() => update(u => ({ ...u, watchlist: [...u.watchlist, ...lowNotListed.map(p => ({ id: p.id, name: p.name, addedAt: new Date().toISOString() }))] }))}>Add to list</button>
        </div>
      )}

      {user.watchlist.length === 0 ? (
        <div className="empty" style={{ marginTop: 24 }}>
          <h2>Nothing on your list yet</h2>
          <p>Search above for things like eggs, chicken thighs or Greek yogurt. You can also browse by aisle below.</p>
        </div>
      ) : (
        byCategory(user.watchlist).map(({ cat, rows }) => (
          <div key={cat.id}>
            <p className="cat-label">{cat.name}</p>
            <div className="group">
              {rows.map(({ entry, item }) => {
                const best = dealsFor(entry.id)[0]
                return (
                  <div className="row" key={entry.id}>
                    <div className="grow">
                      <div className="title">{item.name}</div>
                      <div className="meta">
                        {best ? <button className="linkish" style={{ color: 'var(--basil)' }} onClick={() => go(`deals/${entry.id}`)}>On sale: {best.price ? money(best.price) : best.priceText}{best.unit && best.unit !== 'ea' ? ` ${best.unit}` : ''} at {CHAIN_BY_ID[best.chain]?.name}</button> : 'No deals this week'}
                      </div>
                    </div>
                    <button className="icon-btn" onClick={() => remove(entry.id, item.name)} aria-label={`Remove ${item.name}`}><Icon name="close" size={18} /></button>
                  </div>
                )
              })}
            </div>
          </div>
        ))
      )}

      <section className="section">
        <h2>Browse by aisle</h2>
        <p className="hint">{Object.keys(CATALOG_BY_ID).length} everyday foods sold at Ontario grocery chains.</p>
        <CatalogPicker selected={selected} onToggle={toggle} searchable={false} />
      </section>
    </div>
  )
}

export function PantryScreen() {
  const { user, update } = useStore()
  const selected = useMemo(() => new Set(user.pantry.map(p => p.id)), [user.pantry])
  const staples = useMemo(() => new Set(user.staples), [user.staples])

  const toggle = (item: CatalogItem, add: boolean) => {
    if (add) update(u => ({ ...u, pantry: [...u.pantry, { id: item.id, addedAt: new Date().toISOString(), ...(item.id.startsWith('custom-') ? { name: item.name } : {}) }] }))
    else remove(item.id, item.name)
  }
  const remove = (id: string, name: string) => {
    const prev = user.pantry
    update(u => ({ ...u, pantry: u.pantry.filter(p => p.id !== id) }))
    toast({ text: `${name} used up`, action: { label: 'Undo', run: () => update(u => ({ ...u, pantry: prev })) } })
  }
  const toggleLow = (id: string) => update(u => ({ ...u, pantry: u.pantry.map(p => p.id === id ? { ...p, low: !p.low } : p) }))

  return (
    <div className="page">
      <header className="ph">
        <div>
          <h1>Pantry</h1>
          <p className="sub">What’s in your kitchen right now. Recipes are matched to this.</p>
        </div>
        {user.pantry.length > 0 && <button className="btn btn-secondary btn-sm" onClick={() => go('cook')}><Icon name="cook" size={16} />Find recipes</button>}
      </header>

      <CatalogPicker selected={selected} onToggle={toggle} placeholder="Add what you have, e.g. rice" browse={false} />

      {user.pantry.length === 0 ? (
        <div className="empty" style={{ marginTop: 24 }}>
          <h2>Your pantry is empty</h2>
          <p>Add what you have on hand and Stockpot will show recipes you can make with it. Tap “Bought it” on a deal to add it here.</p>
        </div>
      ) : byCategory(user.pantry).map(({ cat, rows }) => (
        <div key={cat.id}>
          <p className="cat-label">{cat.name}</p>
          <div className="group">
            {rows.map(({ entry, item }) => (
              <div className="row" key={entry.id}>
                <div className="grow">
                  <div className="title">{item.name}</div>
                  {entry.low && <div className="meta" style={{ color: 'var(--warn-ink)' }}>Running low</div>}
                </div>
                <button className="btn btn-quiet btn-sm" aria-pressed={!!entry.low} onClick={() => toggleLow(entry.id)}
                  style={entry.low ? { color: 'var(--warn-ink)', background: 'var(--warn-bg)' } : undefined}>
                  {entry.low ? 'Low' : 'Mark low'}
                </button>
                <button className="icon-btn" onClick={() => remove(entry.id, item.name)} aria-label={`${item.name} used up`}><Icon name="trash" size={18} /></button>
              </div>
            ))}
          </div>
        </div>
      ))}

      <section className="section">
        <h2>Always in your kitchen</h2>
        <p className="hint">Staples like salt and oil. Recipes never count these as missing.</p>
        <div className="tray">
          {['salt', 'black-pepper', 'olive-oil', 'vegetable-canola-oil', 'white-sugar', 'brown-sugar', 'all-purpose-flour', 'soy-sauce', 'garlic', 'onions', 'butter', 'cumin', 'chili-powder', 'dried-oregano', 'cinnamon', 'red-pepper-flakes', 'garlic-powder', 'cornstarch', 'sesame-oil', 'chicken-broth']
            .map(id => {
              const on = staples.has(id)
              return (
                <button key={id} className="ing-chip" aria-pressed={on}
                  onClick={() => update(u => ({ ...u, staples: on ? u.staples.filter(s => s !== id) : [...u.staples, id] }))}>
                  {on && <Icon name="check" size={14} />}{CATALOG_BY_ID[id]?.name ?? id}
                </button>
              )
            })}
        </div>
      </section>

      <section className="section">
        <h2>Browse by aisle</h2>
        <CatalogPicker selected={selected} onToggle={toggle} searchable={false} />
      </section>
    </div>
  )
}
