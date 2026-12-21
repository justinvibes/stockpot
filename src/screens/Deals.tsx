import { useMemo, useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { CHAIN_BY_ID } from '../data/stores.ts'
import type { Deal, StoreLocation, UserData } from '../data/types.ts'
import { Icon } from '../components/Icon.tsx'
import { PriceTag, Sheet, Skeleton, savingText, toast } from '../components/ui.tsx'
import { directionsUrl, endsLabel, go, historyNote, itemOf, km, kmLabel, money, scannedLabel } from '../lib/util.ts'
import { startScan } from '../lib/github.ts'

type Sort = 'price' | 'saving' | 'ending'

export function nearestStore(chain: string, stores: StoreLocation[] | undefined, user: UserData) {
  if (!stores?.length || !user.location) return null
  let best: { s: StoreLocation; d: number } | null = null
  for (const s of stores) if (s.chain === chain) {
    const d = km(user.location, s)
    if (!best || d < best.d) best = { s, d }
  }
  return best
}

export function Deals({ itemId }: { itemId?: string }) {
  const { user, deals, dealsFor, loading, loadError, reload, sync, stores, history } = useStore()
  const [chain, setChain] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('price')
  const [scanning, setScanning] = useState(false)

  const rows = useMemo(() => user.watchlist.map(w => {
    const item = itemOf(w)
    let list = dealsFor(w.id)
    if (chain) list = list.filter(d => d.chain === chain)
    return { item, list }
  }), [user.watchlist, dealsFor, chain])

  const onSale = rows.filter(r => r.list.length)
  const notOnSale = rows.filter(r => !r.list.length)
  const sorted = [...onSale].sort((a, b) => {
    const A = a.list[0], B = b.list[0]
    if (sort === 'saving') return (pct(B) ?? -1) - (pct(A) ?? -1)
    if (sort === 'ending') return (Date.parse(A.validTo) || 9e15) - (Date.parse(B.validTo) || 9e15)
    return a.item.name.localeCompare(b.item.name)
  })

  const chainCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const w of user.watchlist) for (const c of new Set(dealsFor(w.id).map(d => d.chain))) m.set(c, (m.get(c) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [user.watchlist, dealsFor])

  const scanNow = async () => {
    if (!sync) return
    setScanning(true)
    try {
      await startScan(sync)
      toast('Scan started. New deals appear in about 2 minutes.')
      window.setTimeout(() => { reload(); setScanning(false) }, 150000)
    } catch (e) {
      toast((e as Error).message); setScanning(false)
    }
  }

  const sheetItem = itemId ? user.watchlist.find(w => w.id === itemId) : undefined

  return (
    <div className="page">
      <header className="ph">
        <div>
          <h1>This week’s deals</h1>
          <p className="sub">Near {user.postalCode}. {loading ? 'Loading…' : scannedLabel(deals?.scannedAt ?? null)}</p>
        </div>
        {sync && <button className="icon-btn" onClick={scanNow} disabled={scanning} aria-label="Scan flyers now" title="Scan flyers now"><Icon name="refresh" /></button>}
      </header>

      {loadError && <div className="banner" role="alert"><span className="grow">{loadError}</span><button className="linkish" onClick={reload}>Try again</button></div>}
      {deals && !deals.ok && <div className="banner" role="alert"><span className="grow">{deals.message}</span></div>}
      {!loading && !deals && !loadError && (
        <div className="banner info">
          <span className="grow">No scan results yet. {sync ? 'The first scan runs within a few minutes of setup.' : 'Connect GitHub in Settings to start the daily scan.'}</span>
          {!sync && <button className="linkish" onClick={() => go('settings')}>Open Settings</button>}
        </div>
      )}

      {user.watchlist.length === 0 ? (
        <div className="empty">
          <h2>Your list is empty</h2>
          <p>Add the foods you buy regularly. Stockpot checks flyers for those items only.</p>
          <button className="btn btn-primary" onClick={() => go('list')}><Icon name="plus" size={18} />Add foods</button>
        </div>
      ) : loading && !deals ? <Skeleton /> : (
        <>
          {deals && (
            <div className="summary">
              <span className="big num">{onSale.length} of {rows.length} items on sale</span>
              <span className="small">
                {notOnSale.length > 0 ? <>Not on sale: <button onClick={() => document.getElementById('not-on-sale')?.scrollIntoView({ behavior: 'smooth' })}>{notOnSale.length} items</button></> : 'Everything on your list is on sale somewhere.'}
              </span>
            </div>
          )}

          {chainCounts.length > 1 && (
            <div className="chips" role="group" aria-label="Filter by store" style={{ marginBottom: 10 }}>
              <button className="chip" aria-pressed={chain === null} onClick={() => setChain(null)}>All stores</button>
              {chainCounts.map(([c, n]) => (
                <button key={c} className="chip" aria-pressed={chain === c} onClick={() => setChain(chain === c ? null : c)}>
                  {CHAIN_BY_ID[c]?.name ?? c} <span className="count">{n}</span>
                </button>
              ))}
            </div>
          )}
          {onSale.length > 1 && (
            <div className="chips" role="group" aria-label="Sort" style={{ marginBottom: 16 }}>
              {([['price', 'A to Z'], ['saving', 'Biggest saving'], ['ending', 'Ending soonest']] as const).map(([k, label]) => (
                <button key={k} className="chip" aria-pressed={sort === k} onClick={() => setSort(k)}>{label}</button>
              ))}
            </div>
          )}

          {sorted.length > 0 && (
            <div className="group">
              {sorted.map(({ item, list }) => {
                const best = list[0]
                const near = nearestStore(best.chain, stores?.stores, user)
                const note = historyNote(history[item.id], best.perLb ?? best.price, best.perLb ? '/lb' : best.unit)
                const others = list.slice(1, 3)
                return (
                  <div className="deal" key={item.id}>
                    <button className="deal-link" onClick={() => go(`deals/${item.id}`)} aria-label={`${item.name}: compare ${list.length} deals`}>
                      <div className="deal-main">
                        <div className="grow">
                          <h3>{item.name}</h3>
                          <p className="product">{best.name}</p>
                          <p className="where">
                            <span><strong>{CHAIN_BY_ID[best.chain]?.name ?? best.merchant}</strong>{near ? `, ${kmLabel(near.d)}` : ''}</span>
                            {best.validTo && <span>{endsLabel(best.validTo)}</span>}
                            {savingText(best) && <span className="save">{savingText(best)}</span>}
                          </p>
                          {note && <span className="note-good"><Icon name="low" size={14} />{note}</span>}
                          {others.length > 0 && (
                            <p className="where" style={{ marginTop: 6 }}>
                              <span>Also {others.map(o => `${CHAIN_BY_ID[o.chain]?.name ?? o.merchant} ${o.price ? money(o.price) : ''}`).join(', ')}{list.length > 3 ? `, and ${list.length - 3} more` : ''}</span>
                            </p>
                          )}
                        </div>
                        <div>
                          <PriceTag deal={best} />
                          {best.was && <p className="was">{money(best.was)}</p>}
                        </div>
                      </div>
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {notOnSale.length > 0 && deals && (
            <section className="section" id="not-on-sale">
              <h2>Not on sale this week</h2>
              <p className="hint">Stockpot checks again tomorrow morning.</p>
              <div className="group">
                {notOnSale.map(({ item }) => (
                  <div className="row" key={item.id}><span className="grow">{item.name}</span></div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {sheetItem && <ItemSheet itemId={sheetItem.id} onClose={() => go('deals')} />}
    </div>
  )
}

const pct = (d: Deal) => (d.was && d.price ? 1 - d.price / d.was : null)

function ItemSheet({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const { user, update, dealsFor, stores, history } = useStore()
  const w = user.watchlist.find(x => x.id === itemId)!
  const item = itemOf(w)
  const list = dealsFor(itemId)
  const points = history[itemId] ?? []
  const inPantry = user.pantry.some(p => p.id === itemId)

  const hide = (d: Deal) => {
    update(u => ({ ...u, hidden: { ...u.hidden, [itemId]: [...(u.hidden?.[itemId] ?? []), d.name] } }))
    toast({ text: 'Hidden from this item', action: { label: 'Undo', run: () => update(u => ({ ...u, hidden: { ...u.hidden, [itemId]: (u.hidden?.[itemId] ?? []).filter(n => n !== d.name) } })) } })
  }
  const bought = () => {
    if (!inPantry) update(u => ({ ...u, pantry: [...u.pantry, { id: itemId, name: w.name, addedAt: new Date().toISOString() }] }))
    toast(`${item.name} added to your pantry`)
  }

  return (
    <Sheet title={item.name} onClose={onClose}>
      <p style={{ color: 'var(--ink-3)', fontSize: 'var(--t-15)', marginBottom: 12 }}>
        {list.length === 0 ? 'No deals this week.' : `${list.length} ${list.length === 1 ? 'deal' : 'deals'} this week, lowest price first.`}
      </p>
      {list.length > 0 && (
        <div className="group">
          {list.map(d => {
            const near = nearestStore(d.chain, stores?.stores, user)
            return (
              <div className="deal" key={d.key}>
                <div className="deal-main">
                  <div className="grow">
                    <h3 style={{ fontSize: 'var(--t-15)' }}>{CHAIN_BY_ID[d.chain]?.name ?? d.merchant}</h3>
                    <p className="product">{d.name}</p>
                    <p className="where">
                      {d.validTo && <span>{endsLabel(d.validTo)}</span>}
                      {savingText(d) && <span className="save">{savingText(d)}</span>}
                      {d.story && !savingText(d) && <span>{d.story}</span>}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8, marginLeft: -10 }}>
                      {near && (
                        <a className="btn btn-quiet btn-sm" href={directionsUrl(near.s.lat, near.s.lon, near.s.name)} target="_blank" rel="noreferrer">
                          <Icon name="stores" size={16} />{kmLabel(near.d)} away{near.s.address ? `, ${near.s.address}` : ''}
                        </a>
                      )}
                      <button className="btn btn-quiet btn-sm" onClick={() => hide(d)} style={{ color: 'var(--ink-3)' }}>
                        <Icon name="eyeOff" size={16} />Not this product
                      </button>
                    </div>
                  </div>
                  <div>
                    <PriceTag deal={d} size="sm" />
                    {d.was && <p className="was">{money(d.was)}</p>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {points.length >= 2 && (
        <section className="section">
          <h2>Recent best prices</h2>
          <p className="hint">Lowest flyer price Stockpot found on each scan.</p>
          <div className="group">
            {points.slice(-6).reverse().map(p => (
              <div className="row" key={p.d}>
                <span className="grow">{new Date(p.d + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}<span className="meta" style={{ display: 'block' }}>{CHAIN_BY_ID[p.c]?.name}</span></span>
                <span className="num" style={{ fontWeight: 700, paddingRight: 8 }}>{money(p.p)}{p.u && p.u !== 'ea' ? ` ${p.u}` : ''}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 24, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={bought} disabled={inPantry}><Icon name="check" size={18} />{inPantry ? 'In your pantry' : 'Bought it'}</button>
        <button className="btn btn-secondary" onClick={() => { update(u => ({ ...u, watchlist: u.watchlist.filter(x => x.id !== itemId) })); onClose(); toast(`${item.name} removed from your list`) }}>Stop tracking</button>
      </div>
    </Sheet>
  )
}
