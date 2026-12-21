import { useMemo, useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { CATALOG_BY_ID, type CatalogItem } from '../data/catalog.ts'
import type { PantryEntry } from '../data/types.ts'
import { Icon } from '../components/Icon.tsx'
import { FoodIcon } from '../components/FoodIcon.tsx'
import { CatalogPicker, CheckRow, Sheet, toast } from '../components/ui.tsx'
import { go, itemOf, plural } from '../lib/util.ts'
import { addToList, byCategory } from './List.tsx'

const BASICS = ['salt', 'black-pepper', 'olive-oil', 'vegetable-canola-oil', 'white-sugar', 'brown-sugar', 'all-purpose-flour', 'soy-sauce',
  'garlic', 'onions', 'butter', 'cumin', 'chili-powder', 'dried-oregano', 'cinnamon', 'red-pepper-flakes', 'garlic-powder', 'cornstarch',
  'sesame-oil', 'chicken-broth'].filter(id => CATALOG_BY_ID[id])

/** The pantry, shown inside Cook. Tiles you tap for actions, not a wall of buttons. */
export function PantryView({ onFindRecipes }: { onFindRecipes: (id: string) => void }) {
  const { user, update } = useStore()
  const selected = useMemo(() => new Set(user.pantry.map(p => p.id)), [user.pantry])
  const [openId, setOpenId] = useState<string | null>(null)
  const [basicsOpen, setBasicsOpen] = useState(false)
  const low = user.pantry.filter(p => p.low)
  const lowNotListed = low.filter(p => !user.watchlist.some(w => w.id === p.id))
  const open = openId ? user.pantry.find(p => p.id === openId) : undefined

  const add = (item: CatalogItem) => update(u => u.pantry.some(p => p.id === item.id) ? u
    : { ...u, pantry: [...u.pantry, { id: item.id, addedAt: new Date().toISOString(), ...(item.id.startsWith('custom-') ? { name: item.name } : {}) }] })
  const remove = (id: string) => {
    const prev = user.pantry
    const name = itemOf(user.pantry.find(p => p.id === id) ?? { id }).name
    update(u => ({ ...u, pantry: u.pantry.filter(p => p.id !== id) }))
    toast({ text: `${name} used up`, action: { label: 'Undo', run: () => update(u => ({ ...u, pantry: prev })) } })
  }

  return (
    <>
      <CatalogPicker selected={selected} label="Add to pantry" placeholder="Add what you have, e.g. rice"
        onToggle={(item, on) => on ? add(item) : remove(item.id)} />
      <button className="btn btn-quiet browse-link" onClick={() => go('search')}><Icon name="search" size={16} />Browse every aisle</button>

      {lowNotListed.length > 0 && (
        <div className="banner info">
          <Icon name="low" />
          <span className="grow">Running low: {lowNotListed.map(p => itemOf(p).name).join(', ')}.</span>
          <button className="linkish" onClick={() => {
            update(u => ({ ...u, watchlist: lowNotListed.reduce((wl, p) => addToList(itemOf(p))({ watchlist: wl }), u.watchlist) }))
            toast(`Added ${plural(lowNotListed.length, 'item')} to your list`)
          }}>Add to list</button>
        </div>
      )}

      {user.pantry.length === 0 ? (
        <div className="empty">
          <FoodIcon category="canned" size={48} />
          <h2>Your pantry is empty</h2>
          <p>Add what you have at home and Recipes will show what you can make. Tapping “Bought it” on a deal adds it here too.</p>
        </div>
      ) : byCategory(user.pantry).map(({ cat, rows }) => (
        <section key={cat.id} className="cat-section">
          <h2 className="cat-label">{cat.name}</h2>
          <div className="tiles">
            {rows.map(({ entry, item }) => (
              <button key={entry.id} className={`tile${entry.low ? ' low' : ''}`} onClick={() => setOpenId(entry.id)}
                aria-label={`${item.name}${entry.low ? ', running low' : ''}`}>
                <FoodIcon id={entry.id} size={44} />
                <span className="tile-name">{item.name}</span>
                {entry.low && <span className="low-badge">Low</span>}
              </button>
            ))}
          </div>
        </section>
      ))}

      <section className="section">
        <div className="section-head">
          <h2 className="sub-head">Kitchen basics <span className="count num">{user.staples.length}</span></h2>
          <button className="btn btn-quiet btn-sm" onClick={() => setBasicsOpen(true)}>Edit</button>
        </div>
        <p className="hint">{user.staples.length
          ? `${user.staples.slice(0, 6).map(id => CATALOG_BY_ID[id]?.name ?? id).join(', ')}${user.staples.length > 6 ? ` and ${user.staples.length - 6} more` : ''}. Recipes never count these as missing.`
          : 'Things like salt and oil that you always have. Recipes never count these as missing.'}</p>
      </section>

      {open && <PantryItemSheet entry={open} onClose={() => setOpenId(null)} onRemove={() => { remove(open.id); setOpenId(null) }}
        onFindRecipes={() => { setOpenId(null); onFindRecipes(open.id) }} />}
      {basicsOpen && <BasicsSheet onClose={() => setBasicsOpen(false)} />}
    </>
  )
}

function PantryItemSheet({ entry, onClose, onRemove, onFindRecipes }: { entry: PantryEntry; onClose: () => void; onRemove: () => void; onFindRecipes: () => void }) {
  const { user, update } = useStore()
  const item = itemOf(entry)
  const listed = user.watchlist.some(w => w.id === entry.id)
  const toggleLow = () => update(u => ({ ...u, pantry: u.pantry.map(p => p.id === entry.id ? { ...p, low: !p.low } : p) }))
  return (
    <Sheet title={item.name} onClose={onClose}>
      <div className="pantry-hero">
        <FoodIcon id={entry.id} size={64} />
        <p className="fine">In your pantry since {new Date(entry.addedAt).toLocaleDateString('en-CA', { month: 'long', day: 'numeric' })}.</p>
      </div>
      <div className="group">
        <button className="row link" onClick={toggleLow} aria-pressed={!!entry.low}>
          <Icon name="low" /><span className="grow"><span className="title">{entry.low ? 'Running low' : 'Mark as running low'}</span>
            <span className="meta">{entry.low ? 'Tap to mark as stocked' : 'You’ll get a reminder to add it to your list'}</span></span>
          {entry.low && <Icon name="check" size={18} />}
        </button>
        <button className="row link" onClick={onFindRecipes}>
          <Icon name="cook" /><span className="grow"><span className="title">Find recipes with it</span></span><Icon name="chevron" size={18} className="chev" />
        </button>
        <button className="row link" disabled={listed} onClick={() => { update(u => ({ ...u, watchlist: addToList(item)(u) })); toast(`${item.name} added to your list`) }}>
          <Icon name="list" /><span className="grow"><span className="title">{listed ? 'On your list' : 'Add to my list'}</span>
            <span className="meta">{listed ? 'Stockpot is watching flyers for it' : 'Watch flyers for a deal'}</span></span>
        </button>
        <button className="row link danger" onClick={onRemove}>
          <Icon name="trash" /><span className="grow"><span className="title">Used it up</span></span>
        </button>
      </div>
    </Sheet>
  )
}

function BasicsSheet({ onClose }: { onClose: () => void }) {
  const { user, update } = useStore()
  const on = new Set(user.staples)
  const extra = user.staples.filter(id => !BASICS.includes(id))
  return (
    <Sheet title="Kitchen basics" onClose={onClose} footer={<button className="btn btn-primary grow" onClick={onClose}>Done</button>}>
      <p className="sheet-lead">Tick what you always have. Recipes treat these as on hand.</p>
      <div className="group">
        {[...BASICS, ...extra].map(id => (
          <CheckRow key={id} checked={on.has(id)} lead={<FoodIcon id={id} size={32} />}
            onChange={v => update(u => ({ ...u, staples: v ? [...u.staples, id] : u.staples.filter(s => s !== id) }))}>
            {CATALOG_BY_ID[id]?.name ?? id}
          </CheckRow>
        ))}
      </div>
    </Sheet>
  )
}
