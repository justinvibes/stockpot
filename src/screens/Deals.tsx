import { useMemo, useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { usePrefs } from '../lib/prefs.ts'
import { CHAIN_BY_ID } from '../data/stores.ts'
import type { Deal } from '../data/types.ts'
import { hasPicks, picksLabel } from '../data/variants.ts'
import { Icon } from '../components/Icon.tsx'
import { FoodIcon } from '../components/FoodIcon.tsx'
import { CheckRow, FilterButton, PriceTag, ProductThumb, RadioRow, Segmented, Sheet, Skeleton, StoreBadge, chainName, savingText, toast } from '../components/ui.tsx'
import { checkedLabel, endsLabel, go, greeting, itemOf, money, plural } from '../lib/util.ts'
import { startScan } from '../lib/github.ts'
import { ItemSheet } from './ItemSheet.tsx'
import { DealMap } from './DealMap.tsx'
import { LocationSheet } from './Me.tsx'

type Sort = 'az' | 'saving' | 'ending' | 'store'
const SORTS: [Sort, string, string][] = [
  ['az', 'A to Z', 'By food name'],
  ['saving', 'Biggest saving', 'Most off first'],
  ['ending', 'Ending soonest', 'Last days first'],
  ['store', 'By store', 'One trip per store'],
]

interface Filters { sort: Sort; chains: string[] }
const FKEY = 'stockpot.dealFilters'
const loadFilters = (): Filters => { try { return { sort: 'az', chains: [], ...JSON.parse(localStorage.getItem(FKEY) ?? '{}') } } catch { return { sort: 'az', chains: [] } } }

export interface Row { id: string; name: string; deals: Deal[]; similar: boolean }

/** Each food on the list with its best deals (or similar products, if the person asked for those). */
export function useDealRows(chainFilter: string[]) {
  const { user, dealsFor, similarFor } = useStore()
  return useMemo(() => user.watchlist.map(w => {
    const item = itemOf(w)
    let deals = dealsFor(w.id), similar = false
    if (!deals.length) { deals = similarFor(w.id); similar = deals.length > 0 }
    if (chainFilter.length) deals = deals.filter(d => chainFilter.includes(d.chain))
    return { id: w.id, name: item.name, deals, similar }
  }), [user.watchlist, dealsFor, similarFor, chainFilter])
}

export function Deals({ param }: { param?: string }) {
  const { user, deals, loading, loadError, reload, sync } = useStore()
  const prefs = usePrefs()
  const [filters, setFiltersState] = useState<Filters>(loadFilters)
  const [filterOpen, setFilterOpen] = useState(false)
  const [locOpen, setLocOpen] = useState(false)
  const [scanning, setScanning] = useState(false)
  const view = param === 'map' ? 'map' : 'list'
  const itemId = param && param !== 'map' ? param : undefined

  const setFilters = (f: Filters) => { setFiltersState(f); localStorage.setItem(FKEY, JSON.stringify(f)) }
  const activeChains = filters.chains.filter(c => user.chains.length === 0 || user.chains.includes(c))
  const rows = useDealRows(activeChains)
  const allRows = useDealRows([])
  const onSale = rows.filter(r => r.deals.length)
  const notOnSale = allRows.filter(r => !r.deals.length)
  const sorted = sortRows(onSale, filters.sort)
  const savings = allRows.reduce((sum, r) => { const d = r.deals[0]; return sum + (d && !r.similar && d.was && d.price ? d.was - d.price : 0) }, 0)
  const activeCount = (filters.sort !== 'az' ? 1 : 0) + (activeChains.length ? 1 : 0)

  const scanNow = async () => {
    if (!sync) return
    setScanning(true)
    try {
      await startScan(sync)
      toast('Checking flyers now. New deals appear in about 2 minutes.')
      window.setTimeout(() => { reload(); setScanning(false) }, 150000)
    } catch (e) { toast((e as Error).message); setScanning(false) }
  }

  const area = user.postalCode.slice(0, 3)

  return (
    <div className={`page${view === 'map' ? ' wide' : ''}`}>
      <div className="home-top">
        <button className="loc-btn" onClick={() => setLocOpen(true)} aria-label={`Shopping near ${user.postalCode}. Change location`}>
          <Icon name="stores" size={16} /><span>{area}</span><Icon name="down" size={14} />
        </button>
        {sync && (
          <button className="icon-btn" onClick={scanNow} disabled={scanning} aria-label="Check flyers now" title="Check flyers now">
            <Icon name="refresh" className={scanning ? 'spin' : undefined} />
          </button>
        )}
      </div>
      <h1 className="greeting">{greeting()}{prefs.name ? `, ${prefs.name}` : ''}</h1>

      {loadError && <div className="banner" role="alert"><span className="grow">{loadError}</span><button className="linkish" onClick={reload}>Try again</button></div>}
      {deals && !deals.ok && <div className="banner" role="alert"><span className="grow">{deals.message}</span></div>}
      {!loading && !deals && !loadError && (
        <div className="banner info">
          <span className="grow">No deals checked yet. {sync ? 'The first check runs within a few minutes of setup.' : 'Connect GitHub in your profile to start the daily check.'}</span>
          {!sync && <button className="linkish" onClick={() => go('me')}>Open profile</button>}
        </div>
      )}

      {user.watchlist.length === 0 ? (
        <div className="empty">
          <FoodIcon category="other" size={48} />
          <h2>Your list is empty</h2>
          <p>Add the foods you buy regularly. Stockpot checks flyers for those foods only.</p>
          <button className="btn btn-primary" onClick={() => go('list')}><Icon name="plus" size={18} />Add foods</button>
        </div>
      ) : loading && !deals ? <Skeleton /> : (
        <>
          {deals && view === 'list' && (
            <div className="summary">
              <div className="summary-main">
                <p className="big"><span className="num">{allRows.length - notOnSale.length}</span> of <span className="num">{allRows.length}</span> foods on sale</p>
                <p className="small">{savings >= 1 ? `Up to ${money(savings)} off regular prices` : notOnSale.length ? `${plural(notOnSale.length, 'food')} not on sale this week` : 'Everything on your list is on sale somewhere'}</p>
              </div>
              <p className="checked"><Icon name="clock" size={14} />{checkedLabel(deals.scannedAt)}</p>
            </div>
          )}

          <div className="toolbar">
            <Segmented label="View" value={view} onChange={v => go(v === 'map' ? 'deals/map' : 'deals')} options={[
              { value: 'list', label: <><Icon name="rows" size={16} />List</> },
              { value: 'map', label: <><Icon name="map" size={16} />Map</> },
            ]} />
            <FilterButton count={activeCount} onClick={() => setFilterOpen(true)} />
          </div>
          {activeCount > 0 && (
            <p className="filter-note">
              {activeChains.length ? `${activeChains.length === 1 ? chainName(activeChains[0]) : plural(activeChains.length, 'store')} only. ` : ''}
              {filters.sort !== 'az' ? `${SORTS.find(s => s[0] === filters.sort)![1]}.` : ''}
              <button className="linkish" onClick={() => setFilters({ sort: 'az', chains: [] })}>Clear</button>
            </p>
          )}

          {view === 'map' ? <DealMap rows={rows} /> : (
            <>
              {sorted.length === 0 && deals && (
                <div className="empty"><h2>No deals at these stores</h2><p>Try another store, or clear the filter.</p>
                  <button className="btn btn-secondary" onClick={() => setFilters({ ...filters, chains: [] })}>Show all stores</button></div>
              )}
              {filters.sort === 'store' ? <ByStore rows={sorted} /> : sorted.length > 0 && (
                <div className="group">{sorted.map(r => <DealCard key={r.id} row={r} />)}</div>
              )}

              {notOnSale.length > 0 && deals && (
                <section className="section" id="not-on-sale">
                  <h2 className="sub-head">Not on sale this week <span className="count num">{notOnSale.length}</span></h2>
                  <div className="group">
                    {notOnSale.map(r => {
                      const w = user.watchlist.find(x => x.id === r.id)!
                      return (
                        <button className="row link" key={r.id} onClick={() => go(`deals/${r.id}`)}>
                          <FoodIcon id={r.id} size={36} />
                          <span className="grow"><span className="title">{r.name}</span>{hasPicks(w) && <span className="meta">{picksLabel(w)}</span>}</span>
                          <Icon name="chevron" size={18} className="chev" />
                        </button>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}

      {filterOpen && <DealFilters filters={{ ...filters, chains: activeChains }} onApply={f => { setFilters(f); setFilterOpen(false) }} onClose={() => setFilterOpen(false)} />}
      {locOpen && <LocationSheet onClose={() => setLocOpen(false)} />}
      {itemId && <ItemSheet itemId={itemId} onClose={() => go('deals')} />}
    </div>
  )
}

function sortRows(rows: Row[], sort: Sort): Row[] {
  const pct = (d: Deal) => (d.was && d.price ? 1 - d.price / d.was : -1)
  return [...rows].sort((a, b) => {
    const A = a.deals[0], B = b.deals[0]
    if (sort === 'saving') return pct(B) - pct(A) || a.name.localeCompare(b.name)
    if (sort === 'ending') return (Date.parse(A.validTo) || 9e15) - (Date.parse(B.validTo) || 9e15) || a.name.localeCompare(b.name)
    return a.name.localeCompare(b.name)
  })
}

function ByStore({ rows }: { rows: Row[] }) {
  const groups = new Map<string, Row[]>()
  for (const r of rows) { const c = r.deals[0].chain; groups.set(c, [...(groups.get(c) ?? []), r]) }
  const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length)
  return (
    <>
      {ordered.map(([chain, list]) => (
        <section key={chain} className="store-group">
          <h2 className="store-head"><StoreBadge chain={chain} size={24} />{chainName(chain)}<span className="count num">{plural(list.length, 'food')}</span></h2>
          <div className="group">{list.map(r => <DealCard key={r.id} row={r} hideStore />)}</div>
        </section>
      ))}
    </>
  )
}

function DealCard({ row, hideStore }: { row: Row; hideStore?: boolean }) {
  const best = row.deals[0]
  const save = savingText(best)
  const others = row.deals.length - 1
  return (
    <button className="deal-card" onClick={() => go(`deals/${row.id}`)}
      aria-label={`${row.name}, ${best.priceText}${best.unit && best.unit !== 'ea' ? ' ' + best.unit : ''} at ${chainName(best.chain, best.merchant)}${others ? `, ${others} more ${others === 1 ? 'store' : 'stores'}` : ''}`}>
      <ProductThumb src={best.image} itemId={row.id} size={60} />
      <span className="body">
        <span className="name">{row.name}{row.similar && <span className="similar-tag">Similar</span>}</span>
        <span className="product">{best.name}</span>
        <span className="meta">
          {!hideStore && <span className="store"><StoreBadge chain={best.chain} size={16} />{chainName(best.chain, best.merchant)}</span>}
          {save ? <span className="save">{save}</span> : best.validTo ? <span>{endsLabel(best.validTo)}</span> : null}
        </span>
      </span>
      <span className="price-col">
        <PriceTag deal={best} size="sm" />
        {others > 0 && <span className="more num">+{others} {others === 1 ? 'store' : 'stores'}</span>}
      </span>
    </button>
  )
}

function DealFilters({ filters, onApply, onClose }: { filters: Filters; onApply: (f: Filters) => void; onClose: () => void }) {
  const { user } = useStore()
  const [sort, setSort] = useState(filters.sort)
  const [chains, setChains] = useState<string[]>(filters.chains)
  const all = useDealRows([])
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of all) for (const c of new Set(r.deals.map(d => d.chain))) m.set(c, (m.get(c) ?? 0) + 1)
    return m
  }, [all])
  const myChains = (user.chains.length ? user.chains : Object.keys(CHAIN_BY_ID)).filter(c => CHAIN_BY_ID[c])
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || chainName(a).localeCompare(chainName(b)))
  const shown = all.filter(r => r.deals.some(d => chains.length === 0 || chains.includes(d.chain))).length

  return (
    <Sheet title="Filter deals" onClose={onClose} footer={<>
      <button className="btn btn-quiet" onClick={() => { setSort('az'); setChains([]) }}>Reset</button>
      <button className="btn btn-primary grow" onClick={() => onApply({ sort, chains })}>Show {plural(shown, 'food')}</button>
    </>}>
      <fieldset className="fs">
        <legend>Sort by</legend>
        <div className="group">
          {SORTS.map(([k, label, hint]) => <RadioRow key={k} name="sort" checked={sort === k} onChange={() => setSort(k)} meta={hint}>{label}</RadioRow>)}
        </div>
      </fieldset>
      <fieldset className="fs">
        <legend>Stores <span className="legend-hint">{chains.length ? `${chains.length} selected` : 'All stores'}</span></legend>
        <div className="group">
          {myChains.map(c => (
            <CheckRow key={c} checked={chains.includes(c)} onChange={on => setChains(on ? [...chains, c] : chains.filter(x => x !== c))}
              lead={<StoreBadge chain={c} size={26} />} meta={counts.get(c) ? plural(counts.get(c)!, 'food') : 'No deals'}>{chainName(c)}</CheckRow>
          ))}
        </div>
      </fieldset>
    </Sheet>
  )
}
