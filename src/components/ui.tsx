import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import type { Deal } from '../data/types.ts'
import { CATALOG, categoryName, customItem, slug, type CatalogItem } from '../data/catalog.ts'
import { normalize } from '../data/match.ts'
import { reducedMotion } from '../lib/prefs.ts'
import { CHAIN_BADGE, CHAIN_BY_ID } from '../data/stores.ts'
import { FoodIcon } from './FoodIcon.tsx'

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
export function Sheet({ title, onClose, children, actions, footer, wide }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const id = useId()
  const close = () => {
    if (closing.current) return
    closing.current = true
    setOpen(false)
    window.setTimeout(onClose, reducedMotion() ? 0 : 220)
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
      <div className={`sheet${wide ? ' wide' : ''}`} data-open={open} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          {actions}
          <button className="icon-btn" onClick={close} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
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

/* ---------- Catalog search: add foods by name ---------- */
export function searchCatalog(q: string, limit = 8): CatalogItem[] {
  const n = normalize(q)
  if (!n) return []
  const words = n.split(' ')
  return CATALOG.map(item => {
    const name = normalize(item.name)
    const hay = name + ' ' + item.queries.join(' ')
    if (!words.every(w => hay.includes(w))) return null
    return { item, score: name.startsWith(n) ? 0 : name.includes(n) ? 1 : 2 }
  }).filter((x): x is { item: CatalogItem; score: number } => !!x)
    .sort((a, b) => a.score - b.score || a.item.name.length - b.item.name.length).slice(0, limit).map(x => x.item)
}

export function CatalogPicker({ selected, onToggle, placeholder = 'Add a food, e.g. chicken thighs', label = 'Add a food' }: {
  selected: Set<string>
  onToggle: (item: CatalogItem, add: boolean) => void
  placeholder?: string
  label?: string
}) {
  const [q, setQ] = useState('')
  const results = useMemo(() => searchCatalog(q), [q])
  const exact = results.some(r => normalize(r.name) === normalize(q))
  const custom = q.trim().length >= 2 && !exact ? customItem(q.trim()) : null

  return (
    <div>
      <div className="search">
        <Icon name="plus" />
        <input className="input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder}
          aria-label={label} autoComplete="off" enterKeyHint="done" />
      </div>
      {q.trim() && (
        <div className="group results">
          {results.map(item => {
            const on = selected.has(item.id)
            return (
              <button key={item.id} className="pick" aria-pressed={on} onClick={() => onToggle(item, !on)}>
                <FoodIcon id={item.id} size={36} />
                <span className="grow"><span className="title">{item.name}</span><br /><span className="cat">{categoryName(item.category)}</span></span>
                <span className="state"><Icon name={on ? 'check' : 'plus'} size={18} /></span>
              </button>
            )
          })}
          {custom && (
            <button className="pick" aria-pressed={selected.has('custom-' + slug(q.trim()))} onClick={() => { onToggle(custom, !selected.has(custom.id)); setQ('') }}>
              <FoodIcon category="other" size={36} />
              <span className="grow"><span className="title">Add “{q.trim()}”</span><br /><span className="cat">Not in the catalog. Stockpot will search flyers for these words.</span></span>
              <span className="state"><Icon name="plus" size={18} /></span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- Store badge: a chain's initials on its colour ---------- */
export function StoreBadge({ chain, size = 20 }: { chain: string; size?: number }) {
  const b = CHAIN_BADGE[chain] ?? { bg: '#5d6c65', fg: '#fff', text: (CHAIN_BY_ID[chain]?.name ?? '?').slice(0, 1) }
  return (
    <span className="store-badge" aria-hidden="true"
      style={{ width: size, height: size, background: b.bg, color: b.fg, fontSize: size * (b.text.length > 2 ? 0.32 : b.text.length > 1 ? 0.4 : 0.5) }}>
      {b.text}
    </span>
  )
}
export const chainName = (chain: string, merchant?: string) => CHAIN_BY_ID[chain]?.name ?? merchant ?? chain

/* ---------- Product photo from the flyer, with the aisle drawing as a fallback ---------- */
export function ProductThumb({ src, itemId, size = 56 }: { src: string | null | undefined; itemId: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <FoodIcon id={itemId} size={size} />
  return (
    <span className="thumb" style={{ width: size, height: size }}>
      <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </span>
  )
}

/* ---------- Segmented control ---------- */
export function Segmented<T extends string>({ value, options, onChange, label, size }: {
  value: T; options: { value: T; label: ReactNode; aria?: string }[]; onChange: (v: T) => void; label: string; size?: 'sm'
}) {
  return (
    <div className={`seg${size === 'sm' ? ' sm' : ''}`} role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.value} aria-pressed={value === o.value} aria-label={o.aria} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

/* ---------- Switch ---------- */
export function Switch({ checked, onChange, label, hint, icon }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; icon?: ReactNode }) {
  const id = useId()
  return (
    <label className="switch-row" htmlFor={id}>
      {icon}
      <span className="grow"><span className="title">{label}</span>{hint && <span className="meta">{hint}</span>}</span>
      <input id={id} type="checkbox" role="switch" className="switch" checked={checked} onChange={e => onChange(e.target.checked)} />
    </label>
  )
}

/* ---------- Check and radio rows ---------- */
export function CheckRow({ checked, onChange, children, meta, lead }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; meta?: ReactNode; lead?: ReactNode }) {
  return (
    <label className="check-row">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span className="box" aria-hidden="true"><Icon name="check" size={14} /></span>
      {lead}
      <span className="grow">{children}</span>
      {meta && <span className="meta">{meta}</span>}
    </label>
  )
}
export function RadioRow({ name, checked, onChange, children, meta }: { name: string; checked: boolean; onChange: () => void; children: ReactNode; meta?: ReactNode }) {
  return (
    <label className="check-row radio">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span className="box" aria-hidden="true" />
      <span className="grow">{children}</span>
      {meta && <span className="meta">{meta}</span>}
    </label>
  )
}

/* ---------- Slider with a readable value ---------- */
export function Slider({ label, value, min, max, step, onChange, format }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string
}) {
  const id = useId()
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="slider">
      <div className="slider-head"><label htmlFor={id}>{label}</label><output htmlFor={id} className="num">{format(value)}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)}
        aria-valuetext={format(value)} style={{ ['--pct' as string]: `${pct}%` }} />
    </div>
  )
}

/* ---------- The Filter button, with a count of active filters ---------- */
export function FilterButton({ count, onClick, label = 'Filter' }: { count: number; onClick: () => void; label?: string }) {
  return (
    <button className="btn btn-secondary btn-sm filter-btn" onClick={onClick} aria-label={count ? `${label}, ${count} active` : label}>
      <Icon name="filter" size={16} />{label}{count > 0 && <span className="badge num">{count}</span>}
    </button>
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
