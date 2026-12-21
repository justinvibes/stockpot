import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import type { Deal } from '../data/types.ts'
import { CATALOG, CATEGORIES, categoryName, customItem, slug, type CatalogItem } from '../data/catalog.ts'
import { normalize } from '../data/match.ts'

/* ---------- Price tag ---------- */
export function PriceTag({ deal, size = 'md' }: { deal: Pick<Deal, 'price' | 'priceText' | 'unit' | 'was'>; size?: 'md' | 'sm' }) {
  const multi = deal.priceText.match(/^(\d+) for \$(\d+)\.(\d\d)$/)
  const single = deal.priceText.match(/^\$(\d+)\.(\d\d)$/)
  let body: ReactNode
  let label: string
  if (multi) {
    body = <>{multi[1]}/<span className="dollar">$</span>{multi[2]}{multi[3] !== '00' && <span className="cents">{multi[3]}</span>}</>
    label = `${multi[1]} for ${multi[2]} dollars ${multi[3]}`
  } else if (single) {
    body = <><span className="dollar">$</span>{single[1]}<span className="cents">{single[2]}</span></>
    label = `${single[1]} dollars ${single[2]}`
  } else {
    body = <span style={{ fontSize: '0.6em' }}>{deal.priceText}</span>
    label = deal.priceText
  }
  const unit = deal.unit === 'ea' ? 'each' : deal.unit.replace('/', 'per ')
  return (
    <div className={`tag ${size === 'sm' ? 'sm' : ''}`} role="img" aria-label={`${label}${unit ? ' ' + unit : ''}${deal.was ? `, regular ${deal.was.toFixed(2)}` : ''}`}>
      <span className="price">{body}</span>
      {deal.unit && deal.unit !== 'ea' && <span className="unit">{deal.unit}</span>}
    </div>
  )
}

export const savingText = (d: Pick<Deal, 'price' | 'was'>) =>
  d.was && d.price ? `Save ${Math.round((1 - d.price / d.was) * 100)}%` : null

/* ---------- Sheet ---------- */
export function Sheet({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const id = useId()
  const close = () => {
    if (closing.current) return
    closing.current = true
    setOpen(false)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(onClose, reduced ? 0 : 220)
  }
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    requestAnimationFrame(() => { setOpen(true); ref.current?.focus() })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      <div className="sheet-backdrop" data-open={open} onClick={close} />
      <div className="sheet" data-open={open} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          {actions}
          <button className="icon-btn" onClick={close} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  )
}

/* ---------- Toast ---------- */
export interface ToastMsg { text: string; action?: { label: string; run: () => void } }
let pushToast: (t: ToastMsg) => void = () => {}
export const toast = (t: ToastMsg | string) => pushToast(typeof t === 'string' ? { text: t } : t)
export function ToastHost() {
  const [msg, setMsg] = useState<ToastMsg | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    pushToast = t => { setMsg(t); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setMsg(null), t.action ? 5000 : 2600) }
  }, [])
  return (
    <div aria-live="polite" role="status">
      {msg && (
        <div className="toast" key={msg.text + Date.now()}>
          <span>{msg.text}</span>
          {msg.action && <button onClick={() => { msg.action!.run(); setMsg(null) }}>{msg.action.label}</button>}
        </div>
      )}
    </div>
  )
}

/* ---------- Catalog picker: search, or browse by aisle ---------- */
export function CatalogPicker({ selected, onToggle, placeholder = 'Search foods, e.g. chicken thighs', browse = true, searchable = true }: {
  selected: Set<string>
  onToggle: (item: CatalogItem, add: boolean) => void
  placeholder?: string
  browse?: boolean
  searchable?: boolean
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const results = useMemo(() => {
    const n = normalize(q)
    if (!n) return []
    const words = n.split(' ')
    const scored = CATALOG.map(item => {
      const name = normalize(item.name)
      const hay = name + ' ' + item.queries.join(' ')
      if (!words.every(w => hay.includes(w))) return null
      const score = name.startsWith(n) ? 0 : name.includes(n) ? 1 : 2
      return { item, score }
    }).filter((x): x is { item: CatalogItem; score: number } => !!x)
    return scored.sort((a, b) => a.score - b.score || a.item.name.length - b.item.name.length).slice(0, 8).map(x => x.item)
  }, [q])
  const exact = results.some(r => normalize(r.name) === normalize(q))
  const custom = q.trim().length >= 2 && !exact ? customItem(q.trim()) : null

  return (
    <div>
      {searchable && <div className="search">
        <Icon name="search" />
        <input className="input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder}
          aria-label="Search the food catalog" autoComplete="off" enterKeyHint="search" />
      </div>}
      {q.trim() && (
        <div className="group results">
          {results.map(item => {
            const on = selected.has(item.id)
            return (
              <button key={item.id} className="pick" aria-pressed={on} onClick={() => onToggle(item, !on)}>
                <span className="grow"><span className="title">{item.name}</span><br /><span className="cat">{categoryName(item.category)}</span></span>
                <span className="state"><Icon name={on ? 'check' : 'plus'} size={18} /></span>
              </button>
            )
          })}
          {custom && (
            <button className="pick" aria-pressed={selected.has('custom-' + slug(q.trim()))} onClick={() => { onToggle(custom, !selected.has(custom.id)); setQ('') }}>
              <span className="grow"><span className="title">Add “{q.trim()}”</span><br /><span className="cat">Not in the catalog. Stockpot will search flyers for these words.</span></span>
              <span className="state"><Icon name="plus" size={18} /></span>
            </button>
          )}
        </div>
      )}
      {browse && !q.trim() && (
        <div className="group" style={{ marginTop: searchable ? 12 : 0 }}>
          {CATEGORIES.filter(c => c.id !== 'other').map(c => {
            const items = CATALOG.filter(i => i.category === c.id)
            const count = items.filter(i => selected.has(i.id)).length
            const isOpen = open === c.id
            return (
              <div key={c.id} className="cat-block">
                <button className="cat-toggle" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)}>
                  <span className="grow">{c.name}</span>
                  {count > 0 && <span className="n">{count} added</span>}
                  <Icon name="chevron" size={18} />
                </button>
                {isOpen && (
                  <div className="cat-items">
                    {items.map(item => {
                      const on = selected.has(item.id)
                      return (
                        <button key={item.id} className="ing-chip" aria-pressed={on} onClick={() => onToggle(item, !on)}>
                          {on && <Icon name="check" size={14} />}{item.name}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="group" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div className="deal" key={i} style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div className="sk" style={{ height: 16, width: '40%' }} />
            <div className="sk" style={{ height: 14, width: '75%', marginTop: 8 }} />
            <div className="sk" style={{ height: 12, width: '30%', marginTop: 12 }} />
          </div>
          <div className="sk" style={{ width: 84, height: 44 }} />
        </div>
      ))}
    </div>
  )
}
