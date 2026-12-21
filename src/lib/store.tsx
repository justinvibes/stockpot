import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Deal, DealsFile, HistoryFile, StoresFile, UserData } from '../data/types.ts'
import { EMPTY_USER } from '../data/types.ts'
import { BUILT_REPO, loadSync, readFile, saveSync, writeFile, SyncError, type SyncConfig } from './github.ts'
import { hasWords, normalize } from '../data/match.ts'
import { CATALOG_BY_ID } from '../data/catalog.ts'
import { hasPicks, matchesPicks } from '../data/variants.ts'

const USER_KEY = 'stockpot.user'

export type SyncState =
  | { kind: 'local' } // not connected
  | { kind: 'saving' }
  | { kind: 'saved'; at: number }
  | { kind: 'error'; message: string }

interface Ctx {
  user: UserData
  update: (fn: (u: UserData) => UserData) => void
  deals: DealsFile | null
  history: HistoryFile
  stores: StoresFile | null
  loading: boolean
  loadError: string | null
  reload: () => Promise<void>
  sync: SyncConfig | null
  setSync: (c: SyncConfig | null) => void
  syncState: SyncState
  dealsFor: (itemId: string) => Deal[]
  similarFor: (itemId: string) => Deal[]
  /** False while a new device checks the repo for an existing list. */
  ready: boolean
  /** Save the list to GitHub again after an error. */
  retrySync: () => void
}

const StoreCtx = createContext<Ctx | null>(null)

function loadLocalUser(): UserData {
  try {
    const u = JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as UserData | null
    return u ? { ...EMPTY_USER, ...u } : EMPTY_USER
  } catch { return EMPTY_USER }
}

async function fetchJson<T>(name: string, sync: SyncConfig | null): Promise<T | null> {
  if (sync) return (await readFile<T>(sync, `data/${name}`))?.data ?? null
  const urls = [
    ...(BUILT_REPO ? [`https://raw.githubusercontent.com/${BUILT_REPO}/main/data/${name}?t=${Date.now()}`] : []),
    `${import.meta.env.BASE_URL}data/${name}`,
  ]
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (res.ok) return await res.json() as T
    } catch { /* try the next source */ }
  }
  return null
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserData>(loadLocalUser)
  const [deals, setDeals] = useState<DealsFile | null>(null)
  const [history, setHistory] = useState<HistoryFile>({})
  const [stores, setStores] = useState<StoresFile | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sync, setSyncState] = useState<SyncConfig | null>(loadSync)
  const [syncState, setSyncStatus] = useState<SyncState>(sync ? { kind: 'saved', at: Date.now() } : { kind: 'local' })
  const sha = useRef<string | undefined>(undefined)
  const pushTimer = useRef<number | undefined>(undefined)
  const latest = useRef(user)
  latest.current = user

  const reload = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [d, h, s] = await Promise.all([
        fetchJson<DealsFile>('deals.json', sync),
        fetchJson<HistoryFile>('history.json', sync),
        fetchJson<StoresFile>('stores.json', sync),
      ])
      setDeals(d); setHistory(h ?? {}); setStores(s)
    } catch (e) {
      setLoadError(e instanceof SyncError ? e.message : 'Couldn’t load this week’s deals. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [sync])

  // Pull the synced list once on start (or when sync is connected), keeping whichever copy is newer.
  useEffect(() => {
    if (!sync) return
    let cancelled = false
    readFile<UserData>(sync, 'data/user.json').then(remote => {
      if (cancelled) return
      sha.current = remote?.sha
      const local = latest.current
      if (remote && (!local.updatedAt || remote.data.updatedAt > local.updatedAt)) {
        const merged = { ...EMPTY_USER, ...remote.data }
        setUser(merged)
        localStorage.setItem(USER_KEY, JSON.stringify(merged))
      } else if (local.updatedAt) {
        schedulePush(0)
      }
      setSyncStatus({ kind: 'saved', at: Date.now() })
    }).catch(e => !cancelled && setSyncStatus({ kind: 'error', message: e instanceof SyncError ? e.message : 'Couldn’t reach GitHub.' }))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync])

  useEffect(() => { reload() }, [reload])

  // A new phone or laptop with nothing saved: pick up the list already in the repo instead of starting over.
  const [ready, setReady] = useState(() => !!user.postalCode || !!sync)
  useEffect(() => {
    if (ready) return
    fetchJson<UserData>('user.json', null).then(remote => {
      if (remote?.postalCode && !latest.current.postalCode) {
        const merged = { ...EMPTY_USER, ...remote }
        setUser(merged)
        localStorage.setItem(USER_KEY, JSON.stringify(merged))
      }
    }).catch(() => {}).finally(() => setReady(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const push = useCallback(async () => {
    if (!sync) return
    setSyncStatus({ kind: 'saving' })
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        sha.current = await writeFile(sync, 'data/user.json', latest.current, sha.current, 'Update list from the Stockpot app')
        setSyncStatus({ kind: 'saved', at: Date.now() })
        return
      } catch (e) {
        if (e instanceof SyncError && e.message === 'conflict' && attempt === 0) {
          // Someone (another device or the scanner) changed it: take the new sha, keep our edit.
          sha.current = (await readFile<UserData>(sync, 'data/user.json'))?.sha
          continue
        }
        setSyncStatus({ kind: 'error', message: e instanceof SyncError ? e.message : 'Couldn’t save to GitHub. Your changes are kept on this device.' })
        return
      }
    }
  }, [sync])

  const schedulePush = useCallback((delay = 1200) => {
    window.clearTimeout(pushTimer.current)
    pushTimer.current = window.setTimeout(push, delay)
  }, [push])

  const update = useCallback((fn: (u: UserData) => UserData) => {
    setUser(prev => {
      const next = { ...fn(prev), updatedAt: new Date().toISOString() }
      localStorage.setItem(USER_KEY, JSON.stringify(next))
      return next
    })
    if (sync) { setSyncStatus({ kind: 'saving' }); schedulePush() }
  }, [sync, schedulePush])

  const setSync = useCallback((c: SyncConfig | null) => {
    saveSync(c)
    sha.current = undefined
    setSyncState(c)
    setSyncStatus(c ? { kind: 'saving' } : { kind: 'local' })
  }, [])

  // Deals for an item at the person's stores, minus products they hid. dealsFor keeps only their picks
  // (kind and brand); similarFor gives the rest, when they asked to see similar products too.
  const visible = useCallback((itemId: string) => {
    const hidden = new Set((user.hidden?.[itemId] ?? []).map(normalize))
    // Apply the catalog's exclusions here too, so a fix (bananas, not plantains) shows before the next scan.
    const exclude = CATALOG_BY_ID[itemId]?.exclude ?? []
    return (deals?.items[itemId] ?? []).filter(d => user.chains.length === 0 || user.chains.includes(d.chain))
      .filter(d => { const n = normalize(d.name); return !hidden.has(n) && !exclude.some(x => hasWords(n, x)) })
  }, [deals, user.hidden, user.chains])
  const dealsFor = useCallback((itemId: string) => {
    const w = user.watchlist.find(x => x.id === itemId)
    const all = visible(itemId)
    return w && hasPicks(w) ? all.filter(d => matchesPicks(d.name, w)) : all
  }, [visible, user.watchlist])
  const similarFor = useCallback((itemId: string) => {
    const w = user.watchlist.find(x => x.id === itemId)
    if (!w || !hasPicks(w) || !w.similar) return []
    return visible(itemId).filter(d => !matchesPicks(d.name, w))
  }, [visible, user.watchlist])

  const value = useMemo<Ctx>(() => ({ user, update, deals, history, stores, loading, loadError, reload, sync, setSync, syncState, dealsFor, similarFor, ready, retrySync: push }),
    [user, update, deals, history, stores, loading, loadError, reload, sync, setSync, syncState, dealsFor, similarFor, ready, push])
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

export function useStore() {
  const c = useContext(StoreCtx)
  if (!c) throw new Error('useStore outside provider')
  return c
}
