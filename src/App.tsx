import { useEffect, useRef } from 'react'
import { StoreProvider, useStore } from './lib/store.tsx'
import { usePrefs } from './lib/prefs.ts'
import { go, useHashRoute } from './lib/util.ts'
import { Icon, type IconName } from './components/Icon.tsx'
import { ToastHost } from './components/ui.tsx'
import { Deals } from './screens/Deals.tsx'
import { ListScreen } from './screens/List.tsx'
import { Search } from './screens/Search.tsx'
import { Cook } from './screens/Cook.tsx'
import { Me } from './screens/Me.tsx'
import { Onboarding } from './screens/Onboarding.tsx'

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'deals', label: 'Deals', icon: 'deals' },
  { id: 'list', label: 'List', icon: 'list' },
  { id: 'search', label: 'Search', icon: 'search' },
  { id: 'cook', label: 'Cook', icon: 'cook' },
]
const TITLES: Record<string, string> = { deals: 'Deals', list: 'My list', search: 'Search', cook: 'Cook', me: 'Me' }
// Old links keep working.
const REDIRECTS: Record<string, string> = { stores: 'deals/map', pantry: 'cook/pantry', settings: 'me' }
const ICON = `${import.meta.env.BASE_URL}icon.svg`

function Shell() {
  const { user, ready } = useStore()
  const prefs = usePrefs()
  const parts = useHashRoute()
  const [screen = 'deals', param, sub] = parts
  const redirect = REDIRECTS[screen]
  useEffect(() => { if (redirect) go(redirect) }, [redirect])

  useEffect(() => { document.title = `${TITLES[screen] ?? 'Deals'} – Stockpot` }, [screen])
  // Move focus to the page heading on navigation so screen readers announce the new screen.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const h = document.querySelector<HTMLElement>('main h1')
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }) }
    window.scrollTo(0, 0)
  }, [screen])

  if (!ready) return <div className="boot" aria-busy="true" />
  if (!user.postalCode) return <><Onboarding /><ToastHost /></>

  const page = screen === 'list' ? <ListScreen itemId={param} />
    : screen === 'search' ? <Search aisle={param === 'aisle' ? sub : undefined} />
    : screen === 'cook' ? <Cook param={param} />
    : screen === 'me' ? <Me />
    : <Deals param={param} />
  const initial = prefs.name.trim()[0]?.toUpperCase()

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <nav className="nav" aria-label="Main">
        <a className="nav-brand" href="#/deals"><img src={ICON} alt="" width="32" height="32" />Stockpot</a>
        {TABS.map(t => (
          <a key={t.id} href={`#/${t.id}`} aria-current={screen === t.id ? 'page' : undefined}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </a>
        ))}
        <a className="nav-me" href="#/me" aria-current={screen === 'me' ? 'page' : undefined}>
          <span className="avatar" aria-hidden="true">{initial ?? <Icon name="user" size={18} />}</span><span>Me</span>
        </a>
      </nav>
      <main className="main" id="main" key={screen}>{page}</main>
      <ToastHost />
    </div>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
