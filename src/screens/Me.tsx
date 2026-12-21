import { useState, type ReactNode } from 'react'
import { useStore } from '../lib/store.tsx'
import { CHAINS } from '../data/stores.ts'
import { Icon, type IconName } from '../components/Icon.tsx'
import { CheckRow, Segmented, Sheet, StoreBadge, Switch, toast } from '../components/ui.tsx'
import { BUILT_REPO, checkAccess, latestScanRun, startScan, type ScanRun } from '../lib/github.ts'
import { setPrefs, usePrefs } from '../lib/prefs.ts'
import { POSTAL_RE, formatPostal, go, plural, scannedLabel } from '../lib/util.ts'
import type { UserData } from '../data/types.ts'

type Panel = 'location' | 'stores' | 'sync' | 'about' | null

export function Me() {
  const { user, update, syncState, sync } = useStore()
  const prefs = usePrefs()
  const [panel, setPanel] = useState<Panel>(null)
  const [name, setName] = useState(prefs.name)

  const syncText = !sync ? 'Only on this device' : syncState.kind === 'error' ? 'Needs attention'
    : syncState.kind === 'saving' ? 'Saving…' : 'On'

  const exportData = () => {
    const blob = new Blob([JSON.stringify(user, null, 1)], { type: 'application/json' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'stockpot-list.json' })
    a.click(); URL.revokeObjectURL(a.href)
  }
  const importData = (file: File) => file.text().then(t => {
    const data = JSON.parse(t) as UserData
    if (!Array.isArray(data.watchlist) || !Array.isArray(data.pantry)) throw new Error()
    update(() => data); toast('List imported')
  }).catch(() => toast('That file isn’t a Stockpot export.'))

  return (
    <div className="page">
      <header className="ph"><div><h1>Me</h1></div></header>

      <section className="profile-card">
        <span className="avatar lg" aria-hidden="true">{(prefs.name.trim()[0] ?? '').toUpperCase() || <Icon name="user" size={26} />}</span>
        <div className="grow field">
          <label htmlFor="nm">Your first name</label>
          <input id="nm" className="input" value={name} maxLength={30} autoComplete="given-name" placeholder="For the greeting on Deals"
            onChange={e => setName(e.target.value)} onBlur={() => setPrefs({ name: name.trim() })}
            onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
          <p className="fine">Kept on this device only. It never goes to GitHub.</p>
        </div>
      </section>

      <SettingsGroup title="Shopping">
        <NavRow icon="locate" label="Location" value={user.postalCode || 'Not set'} onClick={() => setPanel('location')} />
        <NavRow icon="stores" label="Stores" value={`${user.chains.length} of ${CHAINS.length}`} onClick={() => setPanel('stores')} />
        <NavRow icon="pantry" label="Pantry and kitchen basics" onClick={() => go('cook/pantry')} />
      </SettingsGroup>

      <section className="section">
        <h2 className="sub-head">Appearance and accessibility</h2>
        <div className="group settings">
          <div className="setting">
            <span className="setting-label"><Icon name={prefs.theme === 'dark' ? 'moon' : 'sun'} />Theme</span>
            <Segmented label="Theme" value={prefs.theme} onChange={v => setPrefs({ theme: v })} options={[
              { value: 'system', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
          </div>
          <div className="setting">
            <span className="setting-label"><Icon name="text" />Text size</span>
            <Segmented label="Text size" value={prefs.textSize} onChange={v => setPrefs({ textSize: v })} options={[
              { value: 'default', label: <span style={{ fontSize: 14 }}>Aa</span> },
              { value: 'large', label: <span style={{ fontSize: 17 }}>Aa</span> },
              { value: 'larger', label: <span style={{ fontSize: 20 }}>Aa</span> }]} />
          </div>
          <Switch icon={<Icon name="motion" />} label="Reduce motion" hint="Sheets and pages appear without sliding"
            checked={prefs.motion === 'reduce'} onChange={v => setPrefs({ motion: v ? 'reduce' : 'system' })} />
          <Switch icon={<Icon name="contrast" />} label="Higher contrast" hint="Darker text and stronger borders"
            checked={prefs.contrast === 'more'} onChange={v => setPrefs({ contrast: v ? 'more' : 'default' })} />
        </div>
        <p className="fine">Auto follows your phone’s settings. These stay on this device.</p>
      </section>

      <SettingsGroup title="Sync and daily scan">
        <NavRow icon="sync" label="Sync across devices" value={syncText} alert={syncState.kind === 'error'} onClick={() => setPanel('sync')} />
      </SettingsGroup>

      <section className="section">
        <h2 className="sub-head">Your data</h2>
        <div className="group">
          <button className="row link" onClick={exportData}><Icon name="download" /><span className="grow title">Export my list</span></button>
          <label className="row link"><Icon name="upload" /><span className="grow title">Import a list</span>
            <input type="file" accept="application/json" className="sr-only" onChange={e => e.target.files?.[0] && importData(e.target.files[0])} /></label>
        </div>
        <p className="fine">Move your list to another device without syncing.</p>
      </section>

      <SettingsGroup title="About">
        <NavRow icon="info" label="Where the data comes from" onClick={() => setPanel('about')} />
      </SettingsGroup>

      {panel === 'location' && <LocationSheet onClose={() => setPanel(null)} />}
      {panel === 'stores' && <StoresSheet onClose={() => setPanel(null)} />}
      {panel === 'sync' && <SyncSheet onClose={() => setPanel(null)} />}
      {panel === 'about' && <AboutSheet onClose={() => setPanel(null)} />}
    </div>
  )
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2 className="sub-head">{title}</h2>
      <div className="group">{children}</div>
    </section>
  )
}

function NavRow({ icon, label, value, onClick, alert }: { icon: IconName; label: string; value?: string; onClick: () => void; alert?: boolean }) {
  return (
    <button className="row link" onClick={onClick}>
      <Icon name={icon} />
      <span className="grow title">{label}</span>
      {value && <span className={`row-value${alert ? ' alert' : ''}`}>{value}</span>}
      <Icon name="chevron" size={18} className="chev" />
    </button>
  )
}

/** Postal code for flyers, plus the phone's location for the store map. Also opened from the Deals header. */
export function LocationSheet({ onClose }: { onClose: () => void }) {
  const { user, update } = useStore()
  const [postal, setPostal] = useState(user.postalCode)
  const [locState, setLocState] = useState<'idle' | 'asking' | 'denied'>('idle')
  const ok = POSTAL_RE.test(postal.trim())
  const changed = formatPostal(postal) !== user.postalCode

  const save = () => {
    if (!ok) return
    if (changed) { update(u => ({ ...u, postalCode: formatPostal(postal) })); toast('Postal code saved. Deals update after the next scan.') }
    onClose()
  }
  const askLocation = () => {
    if (!navigator.geolocation) { setLocState('denied'); return }
    setLocState('asking')
    navigator.geolocation.getCurrentPosition(
      p => { update(u => ({ ...u, location: { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) } })); setLocState('idle'); toast('Location updated') },
      () => setLocState('denied'), { timeout: 15000, maximumAge: 600000 })
  }

  return (
    <Sheet title="Location" onClose={onClose} footer={<>
      <button className="btn btn-quiet" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary grow" onClick={save} disabled={!ok}>{changed ? 'Save' : 'Done'}</button>
    </>}>
      <div className="field">
        <label htmlFor="pc">Postal code</label>
        <input id="pc" className="input" value={postal} onChange={e => setPostal(formatPostal(e.target.value))} maxLength={7}
          autoComplete="postal-code" aria-invalid={!ok} aria-describedby="pc-hint" onKeyDown={e => e.key === 'Enter' && save()} />
        <p id="pc-hint" className={ok ? 'fine' : 'err'}>{ok ? 'Flyers are searched for this postal code each morning.' : 'Enter all six characters, like M5V 2T6.'}</p>
      </div>

      <div className="section tight">
        <h3 className="sub-head">Store map</h3>
        <p className="fine" style={{ marginBottom: 10 }}>
          {user.location ? 'Distances on the map use your saved location, rounded to about 100 m.' : 'Share your location to see the closest stores and distances.'}
          {locState === 'denied' && ' Location is blocked for this site. Allow it in your browser settings.'}
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={askLocation} disabled={locState === 'asking'}>
            <Icon name="locate" size={18} />{locState === 'asking' ? 'Finding you…' : user.location ? 'Update my location' : 'Use my location'}
          </button>
          {user.location && <button className="btn btn-quiet" onClick={() => update(u => { const { location: _drop, ...rest } = u; void _drop; return rest })}>Forget it</button>}
        </div>
      </div>
    </Sheet>
  )
}

function StoresSheet({ onClose }: { onClose: () => void }) {
  const { user, update } = useStore()
  return (
    <Sheet title="Stores" onClose={onClose} footer={<button className="btn btn-primary grow" onClick={onClose} disabled={!user.chains.length}>{user.chains.length ? `Done, ${plural(user.chains.length, 'store')}` : 'Pick at least one'}</button>}>
      <p className="sheet-lead">Deals and map pins only come from these chains.</p>
      <div className="group">
        {CHAINS.map(c => (
          <CheckRow key={c.id} checked={user.chains.includes(c.id)} lead={<StoreBadge chain={c.id} size={32} />}
            onChange={on => update(u => ({ ...u, chains: on ? [...u.chains, c.id] : u.chains.filter(x => x !== c.id) }))}>
            {c.name}
          </CheckRow>
        ))}
      </div>
    </Sheet>
  )
}

function SyncSheet({ onClose }: { onClose: () => void }) {
  const { sync, setSync, syncState, deals, retrySync } = useStore()
  const [repo, setRepo] = useState(sync?.repo ?? BUILT_REPO)
  const [token, setToken] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [connectErr, setConnectErr] = useState<string | null>(null)
  const [run, setRun] = useState<ScanRun | null | undefined>(undefined)

  const connect = async () => {
    setConnecting(true); setConnectErr(null)
    const cfg = { repo: repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), token: token.trim(), branch: 'main' }
    const err = await checkAccess(cfg).catch(() => 'Couldn’t reach GitHub. Check your connection.')
    setConnecting(false)
    if (err) { setConnectErr(err); return }
    setSync(cfg); setToken('')
    toast('Connected. Your list now syncs across devices.')
  }
  const syncText = syncState.kind === 'local' ? 'Saved on this device only'
    : syncState.kind === 'saving' ? 'Saving to GitHub…'
    : syncState.kind === 'saved' ? 'Synced with GitHub' : syncState.message

  return (
    <Sheet title="Sync and daily scan" onClose={onClose}>
      <p className="sheet-lead" role={syncState.kind === 'error' ? 'alert' : undefined} style={syncState.kind === 'error' ? { color: 'var(--save)' } : undefined}>{syncText}</p>
      {sync && syncState.kind === 'error' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <button className="btn btn-primary btn-sm" onClick={retrySync}><Icon name="refresh" size={16} />Try again</button>
          <a className="btn btn-secondary btn-sm" href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noreferrer">Open token settings<Icon name="external" size={16} /></a>
        </div>
      )}
      {sync ? (
        <div className="group">
          <div className="kv">
            <div className="grow"><div className="k">Repository</div><div className="v">{sync.repo}</div></div>
            <button className="btn btn-quiet btn-sm" onClick={() => { setSync(null); toast('Disconnected. Your list stays on this device.') }}>Disconnect</button>
          </div>
          <div className="kv">
            <div className="grow">
              <div className="k">Last scan</div>
              <div className="v">{scannedLabel(deals?.scannedAt ?? null)}{run ? `. Latest run: ${run.status === 'completed' ? run.conclusion : run.status}` : ''}</div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={async () => {
              try { await startScan(sync); toast('Scan started. Deals update in about 2 minutes.'); setRun(await latestScanRun(sync)) }
              catch (e) { toast((e as Error).message) }
            }}><Icon name="refresh" size={16} />Scan now</button>
          </div>
        </div>
      ) : (
        <div className="form-card">
          <ol className="steps-help">
            <li>On GitHub, open Settings, then Developer settings, then Fine-grained tokens, and generate a new token.</li>
            <li>Limit it to your Stockpot repository. Under permissions, set Contents and Actions to read and write.</li>
            <li>Paste it below. It’s stored only in this browser.</li>
          </ol>
          <div className="field">
            <label htmlFor="repo">Repository</label>
            <input id="repo" className="input" value={repo} onChange={e => setRepo(e.target.value)} placeholder="your-name/stockpot" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </div>
          <div className="field">
            <label htmlFor="tok">Access token</label>
            <input id="tok" className="input" type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="github_pat_…" autoComplete="off" spellCheck={false} />
            {connectErr && <p className="err" role="alert">{connectErr}</p>}
          </div>
          <div><button className="btn btn-primary" onClick={connect} disabled={!repo.includes('/') || token.trim().length < 20 || connecting}>{connecting ? 'Checking…' : 'Connect'}</button></div>
        </div>
      )}
      <p className="fine" style={{ marginTop: 16 }}>Your list, pantry and postal code are saved to the repository so the morning scan knows what to look for. Your name and display settings are not.</p>
    </Sheet>
  )
}

function AboutSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Where the data comes from" onClose={onClose}>
      <div className="prose">
        <p>Deals come from the public flyer feed used by most Canadian flyer apps, searched each morning for your postal code. Prices, photos and dates are as printed in the flyer; check in store before you buy.</p>
        <p>Recipes are adapted from established publishers such as RecipeTin Eats, Budget Bytes, The Woks of Life and NYT Cooking, with links to the originals. Ratings appear only where we read them on the source page.</p>
        <p>Calories and macros are estimates per serving, calculated from ingredient weights with USDA FoodData Central and Health Canada nutrient values.</p>
        <p>Store locations © OpenStreetMap contributors. Map tiles © CARTO. Directions open in Apple Maps or Google Maps.</p>
        <p>Store colours are only a guide. Stockpot isn’t affiliated with any grocery chain.</p>
      </div>
    </Sheet>
  )
}
