import { useState } from 'react'
import { useStore } from '../lib/store.tsx'
import { CHAINS } from '../data/stores.ts'
import { Icon } from '../components/Icon.tsx'
import { toast } from '../components/ui.tsx'
import { BUILT_REPO, checkAccess, latestScanRun, startScan, type ScanRun } from '../lib/github.ts'
import { POSTAL_RE, formatPostal, scannedLabel } from '../lib/util.ts'
import type { UserData } from '../data/types.ts'

export function Settings() {
  const { user, update, sync, setSync, syncState, deals, retrySync } = useStore()
  const [postal, setPostal] = useState(user.postalCode)
  const [repo, setRepo] = useState(sync?.repo ?? BUILT_REPO)
  const [token, setToken] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [connectErr, setConnectErr] = useState<string | null>(null)
  const [run, setRun] = useState<ScanRun | null | undefined>(undefined)
  const postalOk = POSTAL_RE.test(postal.trim())

  const savePostal = () => {
    if (!postalOk) return
    update(u => ({ ...u, postalCode: formatPostal(postal) }))
    toast('Postal code saved. The next scan uses it.')
  }

  const connect = async () => {
    setConnecting(true); setConnectErr(null)
    const cfg = { repo: repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), token: token.trim(), branch: 'main' }
    const err = await checkAccess(cfg).catch(() => 'Couldn’t reach GitHub. Check your connection.')
    setConnecting(false)
    if (err) { setConnectErr(err); return }
    setSync(cfg); setToken('')
    toast('Connected. Your list now syncs across devices.')
  }

  const exportData = () => {
    const blob = new Blob([JSON.stringify(user, null, 1)], { type: 'application/json' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'stockpot-list.json' })
    a.click(); URL.revokeObjectURL(a.href)
  }
  const importData = (file: File) => file.text().then(t => {
    const data = JSON.parse(t) as UserData
    if (!Array.isArray(data.watchlist)) throw new Error()
    update(() => data); toast('List imported')
  }).catch(() => toast('That file isn’t a Stockpot export.'))

  const syncText = syncState.kind === 'local' ? 'Saved on this device only'
    : syncState.kind === 'saving' ? 'Saving to GitHub…'
    : syncState.kind === 'saved' ? 'Synced with GitHub' : syncState.message

  return (
    <div className="page">
      <header className="ph"><div><h1>Settings</h1></div></header>

      <section className="section" style={{ marginTop: 0 }}>
        <h2>Location</h2>
        <p className="hint">Flyers are matched to your postal code.</p>
        <div className="form-card">
          <div className="field">
            <label htmlFor="pc">Postal code</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input id="pc" className="input" value={postal} onChange={e => setPostal(formatPostal(e.target.value))} maxLength={7} autoComplete="postal-code" style={{ maxWidth: 200 }} aria-invalid={!postalOk} />
              <button className="btn btn-secondary" onClick={savePostal} disabled={!postalOk || formatPostal(postal) === user.postalCode}>Save</button>
            </div>
            {!postalOk && <p className="err">Enter all six characters, like M5V 2T6.</p>}
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Stores</h2>
        <p className="hint">Only deals from these chains are shown.</p>
        <div className="store-pick">
          {CHAINS.map(c => {
            const on = user.chains.includes(c.id)
            return (
              <button key={c.id} className="store-opt" aria-pressed={on}
                onClick={() => update(u => ({ ...u, chains: on ? u.chains.filter(x => x !== c.id) : [...u.chains, c.id] }))}>
                <span className="box"><Icon name="check" size={16} /></span>{c.name}
              </button>
            )
          })}
        </div>
      </section>

      <section className="section">
        <h2>Sync and daily scan</h2>
        <p className="hint" role={syncState.kind === 'error' ? 'alert' : undefined} style={syncState.kind === 'error' ? { color: 'var(--save)' } : undefined}>{syncText}</p>
        {sync && syncState.kind === 'error' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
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
      </section>

      <section className="section">
        <h2>Your data</h2>
        <p className="hint">Copy your list to another device without syncing.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={exportData}>Export list</button>
          <label className="btn btn-secondary">Import list<input type="file" accept="application/json" className="sr-only" onChange={e => e.target.files?.[0] && importData(e.target.files[0])} /></label>
        </div>
      </section>

      <section className="section">
        <h2>About the data</h2>
        <div className="prose">
          <p>Deals come from the public flyer feed used by most Canadian flyer apps, searched each morning for your postal code. Prices and dates are as printed in the flyer; check in store before you buy.</p>
          <p>Recipes are adapted from established publishers such as RecipeTin Eats, Budget Bytes, The Woks of Life and NYT Cooking, with links to the originals. Ratings appear only where we read them on the source page.</p>
          <p>Calories and macros are estimates per serving, calculated from ingredient weights with USDA FoodData Central and Health Canada nutrient values.</p>
          <p>Maps and store locations © OpenStreetMap contributors.</p>
        </div>
      </section>
    </div>
  )
}
