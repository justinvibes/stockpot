import { useEffect, useRef } from 'react'
import { StoreProvider, useStore } from './lib/store.tsx'
import { useHashRoute } from './lib/util.ts'
import { Icon, type IconName } from './components/Icon.tsx'
import { ToastHost } from './components/ui.tsx'
import { Deals } from './screens/Deals.tsx'
import { ListScreen, PantryScreen } from './screens/ListPantry.tsx'
import { Cook } from './screens/Cook.tsx'
import { Stores } from './screens/Stores.tsx'
import { Settings } from './screens/Settings.tsx'
import { Onboarding } from './screens/Onboarding.tsx'

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'deals', label: 'Deals', icon: 'deals' },
  { id: 'list', label: 'List', icon: 'list' },
  { id: 'pantry', label: 'Pantry', icon: 'pantry' },
  { id: 'cook', label: 'Cook', icon: 'cook' },
  { id: 'stores', label: 'Stores', icon: 'stores' },
]
const TITLES: Record<string, string> = { deals: 'Deals', list: 'Shopping list', pantry: 'Pantry', cook: 'Cook', stores: 'Stores', settings: 'Settings' }
const ICON = `${import.meta.env.BASE_URL}icon.svg`

function Shell() {
  const { user, ready } = useStore()
  const [screen = 'deals', param] = useHashRoute()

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

  const page = screen === 'list' ? <ListScreen />
    : screen === 'pantry' ? <PantryScreen />
    : screen === 'cook' ? <Cook recipeId={param} />
    : screen === 'stores' ? <Stores />
    : screen === 'settings' ? <Settings />
    : <Deals itemId={param} />

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <header className="topbar">
        <a className="topbar-brand" href="#/deals"><img src={ICON} alt="" width="28" height="28" />Stockpot</a>
        <a className="icon-btn" href="#/settings" aria-label="Settings" aria-current={screen === 'settings' ? 'page' : undefined}><Icon name="settings" /></a>
      </header>
      <nav className="nav" aria-label="Main">
        <a className="nav-brand" href="#/deals"><img src={ICON} alt="" width="32" height="32" />Stockpot</a>
        {TABS.map(t => (
          <a key={t.id} href={`#/${t.id}`} aria-current={screen === t.id ? 'page' : undefined}>
            <Icon name={t.icon} />{t.label}
          </a>
        ))}
        <a className="nav-settings" href="#/settings" aria-current={screen === 'settings' ? 'page' : undefined}><Icon name="settings" />Settings</a>
      </nav>
      <main className="main" id="main" key={screen}>{page}</main>
      <ToastHost />
    </div>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
