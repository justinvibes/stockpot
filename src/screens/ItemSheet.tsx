import { useMemo, useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { nearestStore, useNearbyStores } from '../lib/places.ts'
import type { Deal } from '../data/types.ts'
import { BRANDS, brandOf, hasPicks, variantsFor } from '../data/variants.ts'
import { Icon } from '../components/Icon.tsx'
import { CheckRow, PriceTag, ProductThumb, Sheet, StoreBadge, Switch, chainName, savingText, toast } from '../components/ui.tsx'
import { directionsUrl, endsLabel, historyNote, itemOf, kmLabel, money } from '../lib/util.ts'

/** Everything about one food on the list: where it's on sale, what exactly to look for, and its price history. */
export function ItemSheet({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const { user, update, dealsFor, similarFor, history } = useStore()
  const { stores } = useNearbyStores()
  const w = user.watchlist.find(x => x.id === itemId)
  const item = itemOf(w ?? { id: itemId })
  const list = dealsFor(itemId)
  const similar = similarFor(itemId)
  const best = list[0]
  const points = history[itemId] ?? []
  const inPantry = user.pantry.some(p => p.id === itemId)
  const note = best ? historyNote(points, best.perLb ?? best.price, best.perLb ? '/lb' : best.unit) : null

  const hide = (d: Deal) => {
    update(u => ({ ...u, hidden: { ...u.hidden, [itemId]: [...(u.hidden?.[itemId] ?? []), d.name] } }))
    toast({ text: 'Hidden. It won’t show for this food again.', action: { label: 'Undo', run: () => update(u => ({ ...u, hidden: { ...u.hidden, [itemId]: (u.hidden?.[itemId] ?? []).filter(n => n !== d.name) } })) } })
  }
  const bought = () => {
    if (!inPantry) update(u => ({ ...u, pantry: [...u.pantry, { id: itemId, name: w?.name, addedAt: new Date().toISOString() }] }))
    toast(`${item.name} added to your pantry`)
  }
  const stop = () => {
    const prev = user.watchlist
    update(u => ({ ...u, watchlist: u.watchlist.filter(x => x.id !== itemId) }))
    onClose()
    toast({ text: `${item.name} removed from your list`, action: { label: 'Undo', run: () => update(u => ({ ...u, watchlist: prev })) } })
  }

  return (
    <Sheet title={item.name} onClose={onClose}>
      {best ? (
        <div className="hero">
          <ProductThumb src={best.image} itemId={itemId} size={96} />
          <div className="grow">
            <p className="hero-product">{best.name}</p>
            <p className="hero-store"><StoreBadge chain={best.chain} size={20} />{chainName(best.chain, best.merchant)}</p>
            <p className="hero-meta">
              {best.validTo && <span>{endsLabel(best.validTo)}</span>}
              {savingText(best) && <span className="save">{savingText(best)}</span>}
            </p>
            {note && <span className="note-good"><Icon name="low" size={14} />{note}</span>}
          </div>
          <div className="hero-price">
            <PriceTag deal={best} />
            {best.was && <p className="was">{money(best.was)}</p>}
          </div>
        </div>
      ) : (
        <p className="sheet-lead">
          {w && hasPicks(w) ? 'Nothing matching your picks is on sale this week.' : 'Not on sale this week. Stockpot checks again tomorrow morning.'}
        </p>
      )}

      {list.length > 0 && (
        <section className="section tight">
          <h3 className="sub-head">Where to buy <span className="count num">{list.length}</span></h3>
          <DealList deals={list} itemId={itemId} stores={stores} onHide={hide} />
        </section>
      )}

      {similar.length > 0 && (
        <section className="section tight">
          <h3 className="sub-head">Similar products <span className="count num">{similar.length}</span></h3>
          <p className="hint">Not your picks, but the same food.</p>
          <DealList deals={similar} itemId={itemId} stores={stores} onHide={hide} />
        </section>
      )}

      {w && <Picks itemId={itemId} />}

      {points.length >= 2 && (
        <section className="section tight">
          <h3 className="sub-head">Recent best prices</h3>
          <div className="group">
            {points.slice(-5).reverse().map(p => (
              <div className="row compact" key={p.d}>
                <StoreBadge chain={p.c} size={22} />
                <span className="grow">{new Date(p.d + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</span>
                <span className="num strong">{money(p.p)}{p.u && p.u !== 'ea' ? ` ${p.u}` : ''}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="sheet-actions">
        <button className="btn btn-primary" onClick={bought} disabled={inPantry}><Icon name="check" size={18} />{inPantry ? 'In your pantry' : 'Bought it'}</button>
        {w && <button className="btn btn-secondary" onClick={stop}>Remove from list</button>}
      </div>
    </Sheet>
  )
}

function DealList({ deals, itemId, stores, onHide }: { deals: Deal[]; itemId: string; stores: ReturnType<typeof useNearbyStores>['stores']; onHide: (d: Deal) => void }) {
  const { user } = useStore()
  return (
    <div className="group">
      {deals.map(d => {
        const near = nearestStore(d.chain, stores, user)
        return (
          <div className="where-row" key={d.key}>
            <ProductThumb src={d.image} itemId={itemId} size={44} />
            <div className="grow">
              <p className="store"><StoreBadge chain={d.chain} size={18} />{chainName(d.chain, d.merchant)}</p>
              <p className="product trunc">{d.name}</p>
              <p className="meta">
                {d.validTo && <span>{endsLabel(d.validTo)}</span>}
                {near && <a href={directionsUrl(near.s.lat, near.s.lon, near.s.name)} target="_blank" rel="noreferrer">{kmLabel(near.d)} away<Icon name="external" size={12} /></a>}
              </p>
            </div>
            <div className="where-price">
              <PriceTag deal={d} size="sm" />
              <button className="icon-btn sm" onClick={() => onHide(d)} aria-label={`Not this product: ${d.name}`} title="Not this product"><Icon name="eyeOff" size={16} /></button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Narrow a food to a kind and brand ("Extra lean", "Quaker"). */
function Picks({ itemId }: { itemId: string }) {
  const { user, update, deals, sync } = useStore()
  const w = user.watchlist.find(x => x.id === itemId)!
  const [brandText, setBrandText] = useState('')
  const kinds = variantsFor(itemId)
  const types = w.types ?? []
  const brands = w.brands ?? []
  const seenBrands = useMemo(() => {
    const s = new Set<string>()
    for (const d of deals?.items[itemId] ?? []) { const b = brandOf(d.name); if (b) s.add(b) }
    return [...s].sort((a, b) => a.localeCompare(b))
  }, [deals, itemId])
  const brandOptions = [...new Set([...brands, ...seenBrands])]

  const set = (patch: { types?: string[]; brands?: string[]; similar?: boolean }) =>
    update(u => ({ ...u, watchlist: u.watchlist.map(x => x.id === itemId ? { ...x, ...patch } : x) }))
  const toggle = (arr: string[], v: string, on: boolean) => on ? [...arr, v] : arr.filter(x => x !== v)
  const addBrand = () => {
    const t = brandText.trim()
    if (!t) return
    const known = BRANDS.find(b => b.name.toLowerCase() === t.toLowerCase())?.name ?? t
    if (!brands.includes(known)) set({ brands: [...brands, known] })
    setBrandText('')
  }

  return (
    <section className="section tight" aria-labelledby={`picks-${itemId}`}>
      <h3 className="sub-head" id={`picks-${itemId}`}>What you buy</h3>
      <p className="hint">Pick a kind or brand and only those show as deals. Leave it blank to see everything.</p>

      {kinds.length > 0 && (
        <>
          <p className="label">Kind</p>
          <div className="group">
            {kinds.map(k => <CheckRow key={k.label} checked={types.includes(k.label)} onChange={on => set({ types: toggle(types, k.label, on) })}>{k.label}</CheckRow>)}
          </div>
        </>
      )}

      <p className="label" style={{ marginTop: 16 }}>Brand</p>
      <div className="group">
        {brandOptions.map(b => <CheckRow key={b} checked={brands.includes(b)} onChange={on => set({ brands: toggle(brands, b, on) })} meta={seenBrands.includes(b) ? 'In flyers now' : undefined}>{b}</CheckRow>)}
        <form className="add-brand" onSubmit={e => { e.preventDefault(); addBrand() }}>
          <input className="input" list="brand-list" value={brandText} onChange={e => setBrandText(e.target.value)} placeholder="Another brand, e.g. Quaker" aria-label="Add a brand" autoComplete="off" />
          <datalist id="brand-list">{BRANDS.map(b => <option key={b.name} value={b.name} />)}</datalist>
          <button className="btn btn-secondary btn-sm" disabled={!brandText.trim()}>Add</button>
        </form>
      </div>

      <div className="group" style={{ marginTop: 12 }}>
        <Switch checked={!!w.similar} onChange={v => set({ similar: v })} label="Also show similar products"
          hint={hasPicks(w) ? 'Shown separately, so you can still spot a good deal on another brand.' : 'Only matters once you pick a kind or brand.'} />
      </div>
      {hasPicks(w) && <p className="fine">{sync ? 'Saved. Stockpot searches flyers for your picks in the next couple of minutes.' : 'Saved. The next daily scan also searches flyers for your picks.'}</p>}
    </section>
  )
}
