// Settings that belong to this device only: your name for the greeting, and how the app looks.
// Kept out of the synced list, which lives in a public repo.
import { useSyncExternalStore } from 'react'

export interface DevicePrefs {
  name: string
  theme: 'system' | 'light' | 'dark'
  textSize: 'default' | 'large' | 'larger'
  motion: 'system' | 'reduce'
  contrast: 'default' | 'more'
}

const KEY = 'stockpot.prefs'
const DEFAULTS: DevicePrefs = { name: '', theme: 'system', textSize: 'default', motion: 'system', contrast: 'default' }

function load(): DevicePrefs {
  try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<DevicePrefs>) } }
  catch { return DEFAULTS }
}

let current = load()
const listeners = new Set<() => void>()

export function setPrefs(patch: Partial<DevicePrefs>) {
  current = { ...current, ...patch }
  localStorage.setItem(KEY, JSON.stringify(current))
  applyPrefs()
  listeners.forEach(l => l())
}

export const getPrefs = () => current

export function usePrefs(): DevicePrefs {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => current)
}

const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null

export const isDark = () => current.theme === 'dark' || (current.theme === 'system' && !!darkQuery?.matches)
export const reducedMotion = () =>
  current.motion === 'reduce' || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)

/** Reflect the prefs on <html> so CSS can follow them. */
export function applyPrefs() {
  const html = document.documentElement
  html.dataset.theme = isDark() ? 'dark' : 'light'
  html.dataset.text = current.textSize
  html.dataset.motion = current.motion
  html.dataset.contrast = current.contrast
  html.style.colorScheme = isDark() ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark() ? '#0f1713' : '#f4f6f4')
}

darkQuery?.addEventListener('change', () => { current = { ...current }; applyPrefs(); listeners.forEach(l => l()) })
