import { useMemo } from 'react'
import { useStore } from '../lib/store.tsx'
import { CATEGORIES, type CatalogItem, type CategoryId } from '../data/catalog.ts'
import { hasPicks, picksLabel } from '../data/variants.ts'
import type { WatchEntry } from '../data/types.ts'
import { Icon } from '../components/Icon.tsx'
import { FoodIcon } from '../components/FoodIcon.tsx'
import { CatalogPicker, PriceTag, toast } from '../components/ui.tsx'
import { go, itemOf, plural } from '../lib/util.ts'
import { ItemSheet } from './ItemSheet.tsx'

export function byCategory<T extends { id: string; name?: string }>(entries: T[]) {
  const groups = new Map<CategoryId, { entry: T; item: CatalogItem }[]>()
  for (const e of entries) {
    const item = itemOf(e)
    groups.set(item.category, [...(groups.get(item.category) ?? []), { entry: e, item }])
  }
  return CATEGORIES.filter(c => groups.has(c.id)).map(c => ({
    cat: c, rows: groups.get(c.id)!.sort((a, b) => a.item.name.localeCompare(b.item.name)),
  }))
}

export function addToList(item: CatalogItem): (u: { watchlist: WatchEntry[] }) => WatchEntry[] {
  return u => u.watchlist.some(w => w.id === item.id) ? u.watchlist
    : [...u.watchlist, { id: item.id, addedAt: new Date().toISOString(), ...(item.id.startsWith('custom-') ? { name: item.name, queries: item.queries } : {}) }]
}

export function ListScreen({ itemId }: { itemId?: string }) {
  const { user, update, dealsFor, similarFor } = useStore()
  const selected = useMemo(() => new Set(user.watchlist.map(w => w.id)), [user.watchlist])
  const lowNotListed = user.pantry.filter(p => p.low && !selected.has(p.id))
  const groups = byCategory(user.watchlist)

  const toggle = (item: CatalogItem, add: boolean) => {
    if (add) {
      update(u => ({ ...u, watchlist: addToList(item)(u) }))
      toast(`${item.name} added. Tap it to pick a kind or brand.`)
    } else {
      const prev = user.watchlist
      update(u => ({ ...u, watchlist: u.watchlist.filter(w => w.id !== item.id) }))
      toast({ text: `${item.name} removed`, action: { label: 'Undo', run: () => update(u => ({ ...u, watchlist: prev })) } })
    }
  }

  return (
    <div className="page">
      <header className="ph">
        <div>
          <h1>My list</h1>
          <p className="sub">{user.watchlist.length ? `${plural(user.watchlist.length, 'food')}. Stockpot checks flyers for these every morning.` : 'The foods you buy. Stockpot only checks flyers for these.'}</p>
        </div>
      </header>

      <CatalogPicker selected={selected} onToggle={toggle} />
      <button className="btn btn-quiet browse-link" onClick={() => go('search')}><Icon name="search" size={16} />Browse every aisle</button>

      {lowNotListed.length > 0 && (
        <div className="banner info">
          <Icon name="low" />
          <span className="grow">Running low at home: {lowNotListed.map(p => itemOf(p).name).join(', ')}.</span>
          <button className="linkish" onClick={() => update(u => ({ ...u, watchlist: [...u.watchlist, ...lowNotListed.map(p => ({ id: p.id, name: p.name, addedAt: new Date().toISOString() }))] }))}>Add to list</button>
        </div>
      )}

      {user.watchlist.length === 0 ? (
        <div className="empty">
          <FoodIcon category="other" size={48} />
          <h2>Nothing on your list yet</h2>
          <p>Search above, or browse the aisles. Add what you buy every week or two, like milk, eggs or chicken.</p>
        </div>
      ) : groups.map(({ cat, rows }) => (
        <section key={cat.id} className="cat-section">
          <h2 className="cat-label">{cat.name}</h2>
          <div className="group">
            {rows.map(({ entry, item }) => {
              const best = dealsFor(entry.id)[0] ?? similarFor(entry.id)[0]
              return (
                <button key={entry.id} className="row link" onClick={() => go(`list/${entry.id}`)}>
                  <FoodIcon id={entry.id} size={40} />
                  <span className="grow">
                    <span className="title">{item.name}</span>
                    <span className="meta">{hasPicks(entry) ? picksLabel(entry) : 'Any kind or brand'}</span>
                  </span>
                  {best ? <PriceTag deal={best} size="sm" /> : <span className="no-deal">No deal</span>}
                  <Icon name="chevron" size={18} className="chev" />
                </button>
              )
            })}
          </div>
        </section>
      ))}

      {itemId && <ItemSheet itemId={itemId} onClose={() => go('list')} />}
    </div>
  )
}
