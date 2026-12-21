import { useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { CHAINS, DEFAULT_CHAINS } from '../data/stores.ts'
import { CATALOG_BY_ID } from '../data/catalog.ts'
import { Icon } from '../components/Icon.tsx'
import { CatalogPicker, CheckRow, StoreBadge } from '../components/ui.tsx'
import { FoodIcon } from '../components/FoodIcon.tsx'
import { getPrefs, setPrefs } from '../lib/prefs.ts'
import { POSTAL_RE, formatPostal } from '../lib/util.ts'
import type { WatchEntry } from '../data/types.ts'

const STARTERS = ['chicken-breasts', 'chicken-thighs', 'ground-beef', 'salmon-fillets', 'eggs', 'milk', 'greek-yogurt', 'butter',
  'cheddar-cheese', 'bananas', 'apples', 'strawberries', 'broccoli', 'baby-spinach', 'potatoes', 'onions', 'tomatoes',
  'bell-peppers', 'white-rice', 'spaghetti', 'sliced-bread', 'rolled-oats', 'coffee-ground', 'olive-oil']

const TIER = { discount: 'Discount', regular: 'Supermarket', specialty: 'Specialty' } as const

export function Onboarding() {
  const { update } = useStore()
  const [step, setStep] = useState(0)
  const [postal, setPostal] = useState('')
  const [name, setName] = useState(getPrefs().name)
  const [touched, setTouched] = useState(false)
  const [chains, setChains] = useState<Set<string>>(new Set(DEFAULT_CHAINS))
  const [items, setItems] = useState<Map<string, WatchEntry>>(new Map())
  const [loc, setLoc] = useState<{ lat: number; lon: number } | null>(null)
  const [locState, setLocState] = useState<'idle' | 'asking' | 'denied'>('idle')

  const postalOk = POSTAL_RE.test(postal.trim())
  const toggleItem = (id: string, name: string, add: boolean, queries?: string[]) => setItems(prev => {
    const next = new Map(prev)
    if (add) next.set(id, { id, addedAt: new Date().toISOString(), ...(id.startsWith('custom-') ? { name, queries } : {}) })
    else next.delete(id)
    return next
  })

  const askLocation = () => {
    if (!navigator.geolocation) { setLocState('denied'); return }
    setLocState('asking')
    navigator.geolocation.getCurrentPosition(
      p => { setLoc({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }); setLocState('idle') },
      () => setLocState('denied'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    )
  }

  const finish = () => { setPrefs({ name: name.trim() }); update(u => ({
    ...u,
    postalCode: formatPostal(postal),
    location: loc ?? u.location,
    chains: [...chains],
    watchlist: [...items.values()],
  })) }

  return (
    <div className="onb">
      <div className="onb-top">
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
        <strong style={{ fontSize: 'var(--t-19)', letterSpacing: '-0.02em' }}>Stockpot</strong>
        <div className="onb-steps" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map(i => <i key={i} className={i <= step ? 'on' : ''} />)}
        </div>
      </div>

      {step === 0 && (
        <form onSubmit={e => { e.preventDefault(); setTouched(true); if (postalOk) setStep(1) }} style={{ display: 'contents' }}>
          <h1>Where do you shop?</h1>
          <p className="lead">Stockpot checks this week’s grocery flyers near you every morning, but only for the food you actually buy.</p>
          <div className="field" style={{ marginBottom: 16 }}>
            <label htmlFor="name">First name <span className="optional">optional</span></label>
            <input id="name" className="input" value={name} onChange={e => setName(e.target.value)} maxLength={30} autoComplete="given-name"
              aria-describedby="name-help" style={{ maxWidth: 260 }} />
            <p className="help" id="name-help">For a hello on the Deals page. It stays on this device.</p>
          </div>
          <div className="field">
            <label htmlFor="postal">Postal code</label>
            <input id="postal" className="input" value={postal} onChange={e => setPostal(formatPostal(e.target.value))} onBlur={() => setTouched(true)}
              placeholder="M5V 2T6" autoComplete="postal-code" inputMode="text" autoCapitalize="characters" maxLength={7}
              aria-invalid={touched && !postalOk} aria-describedby="postal-help" style={{ maxWidth: 220, letterSpacing: '0.04em' }} />
            {touched && !postalOk
              ? <p className="err" id="postal-help">Enter all six characters, like M5V 2T6. Flyers are matched to your exact area.</p>
              : <p className="help" id="postal-help">Flyers are regional, so all six characters matter.</p>}
          </div>
          <div style={{ marginTop: 24 }}>
            <p className="label">Nearest stores on the map</p>
            {loc
              ? <p className="banner info" style={{ marginBottom: 0 }}><Icon name="check" /> <span>Location saved. The map will show stores around you.</span></p>
              : <>
                  <button type="button" className="btn btn-secondary" onClick={askLocation} disabled={locState === 'asking'}>
                    <Icon name="locate" size={18} />{locState === 'asking' ? 'Finding you…' : 'Use my location'}
                  </button>
                  <p className="help" style={{ fontSize: 'var(--t-13)', color: 'var(--ink-3)', marginTop: 6 }}>
                    {locState === 'denied' ? 'Location is off for this site. You can turn it on later under Me.' : 'Optional. Used only to find stores near you.'}
                  </p>
                </>}
          </div>
          <div className="onb-foot"><button className="btn btn-primary" type="submit">Continue</button></div>
        </form>
      )}

      {step === 1 && (
        <>
          <h1>Pick your stores</h1>
          <p className="lead">Deals from these chains will show up. You can change this any time.</p>
          <div className="group onb-stores">
            {CHAINS.map(c => (
              <CheckRow key={c.id} checked={chains.has(c.id)} lead={<StoreBadge chain={c.id} size={32} />} meta={TIER[c.tier]}
                onChange={on => setChains(prev => { const n = new Set(prev); if (on) n.add(c.id); else n.delete(c.id); return n })}>{c.name}</CheckRow>
            ))}
          </div>
          <div className="onb-foot">
            <button className="btn btn-secondary" onClick={() => setStep(0)}>Back</button>
            <button className="btn btn-primary" disabled={chains.size === 0} onClick={() => setStep(2)}>
              {chains.size === 0 ? 'Pick at least one store' : `Continue with ${chains.size} stores`}
            </button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h1>What do you usually buy?</h1>
          <p className="lead">Add the foods you buy regularly. Stockpot only looks for these, so you won’t see deals you don’t care about.</p>
          <p className="label">Common picks</p>
          <div className="tiles pick-tiles" style={{ marginBottom: 24 }}>
            {STARTERS.map(id => {
              const it = CATALOG_BY_ID[id]
              if (!it) return null
              const on = items.has(id)
              return (
                <button key={id} className="tile" aria-pressed={on} onClick={() => toggleItem(id, it.name, !on)}>
                  <FoodIcon id={id} size={40} />
                  <span className="tile-name">{it.name}</span>
                  <span className="tick" aria-hidden="true"><Icon name="check" size={12} /></span>
                </button>
              )
            })}
          </div>
          <p className="label">Something else</p>
          <CatalogPicker selected={new Set(items.keys())} onToggle={(it, add) => toggleItem(it.id, it.name, add, it.queries)} />
          <div className="onb-foot">
            <button className="btn btn-secondary" onClick={() => setStep(1)}>Back</button>
            <button className="btn btn-primary" disabled={items.size === 0} onClick={finish}>
              {items.size === 0 ? 'Add at least one food' : `Start with ${items.size} ${items.size === 1 ? 'item' : 'items'}`}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
